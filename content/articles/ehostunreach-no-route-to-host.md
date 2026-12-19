**`EHOSTUNREACH`, "No route to host", means the operating system decided
your connection can't reach the destination host at all, before any port
was involved.** It happens in three ways: a router or firewall on the way
sent back an ICMP "host unreachable" or "administratively prohibited"
message, the target on your local network didn't answer ARP (or IPv6
neighbour discovery), or the routing table marks the address unreachable. That last case
is the surprise: a firewall rule, not a broken network, is often the
cause.

In Node.js it looks like this:

```text
Error: connect EHOSTUNREACH 10.0.4.12:5432
```

Python raises `OSError: [Errno 113] No route to host` on Linux and
`[Errno 65]` on macOS; Go reports `connect: no route to host`.

Start by asking the machine that fails how it would route the packet, then
test the port:

```sh
ip route get 10.0.4.12           # Linux: which interface and gateway?
route -n get 10.0.4.12           # macOS
nc -vz 10.0.4.12 5432            # does the TCP connection open?
```

An error from `ip route get`, or macOS's `route` answering `not in table`,
means there is no route. A route that exists, combined with an immediate
`No route to host` from `nc`, points to a firewall rejecting the connection
or a host that is down on the local network.

## How errors map to what the network said

On Linux, the kernel turns ICMP replies into socket errors with a fixed
table in `net/ipv4/icmp.c`. Checked 19 December 2026:

| What came back                                           | Error your code sees                  |
| -------------------------------------------------------- | ------------------------------------- |
| ICMP host unreachable (type 3, code 1)                   | `EHOSTUNREACH`                        |
| ICMP host administratively prohibited (code 10)          | `EHOSTUNREACH`                        |
| ICMP communication administratively prohibited (code 13) | `EHOSTUNREACH`                        |
| ICMP network unreachable (code 0)                        | `ENETUNREACH`                         |
| ICMP port unreachable (code 3), or a TCP reset           | `ECONNREFUSED`                        |
| Nothing at all                                           | `ETIMEDOUT` after the connect timeout |

The firewall rule decides which of these you get. iptables' `REJECT`
target answers with `icmp-port-unreachable` by default (your code sees
`ECONNREFUSED`), but `--reject-with icmp-host-prohibited` or
`icmp-admin-prohibited` produces `EHOSTUNREACH`. A `DROP` rule sends nothing
and produces a timeout.

## What we saw

We connected to four addresses with Node.js 26.5 on macOS:

| Destination                                                            | Result                                                                 |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `2001:db8::1:5432`, an IPv6 documentation address with no route        | `EHOSTUNREACH` after 6 ms                                              |
| `192.168.1.253:5432`, an unused address on the local network           | No answer for 8 s; a second attempt failed with `EHOSTDOWN` after 2 ms |
| `10.255.255.1:5432`, an address only reachable via the default gateway | No answer; our 8-second socket timeout fired                           |
| `127.0.0.1:59999`, a closed local port                                 | `ECONNREFUSED` after 3 ms                                              |

macOS reports a failed ARP lookup as `EHOSTDOWN` ("Host is down") once the
neighbour entry is marked failed, where Linux reports `EHOSTUNREACH`. Treat
both as "the host on my network didn't answer".

## Common causes

### 1. A host firewall rejects the connection

A database or service host with a firewall that rejects instead of dropping
returns `No route to host` even though routing is fine. This is the most
common cause when `ping` works but the port doesn't. On the server, list the
rules and look for a `REJECT` with `icmp-host-prohibited` or
`icmp-admin-prohibited`:

```sh
sudo iptables -S | grep -i reject
sudo nft list ruleset | grep -i reject
```

Open the port for your client's address, or connect from a host the rules
allow.

### 2. The address is wrong or the host is gone

A container or VM that got a new IP after a restart, a DHCP lease that
moved, or a stopped machine leaves an address nobody answers for. On the
same subnet that ends as `EHOSTUNREACH` (or `EHOSTDOWN` on macOS). Connect by
name, such as a Docker Compose service name or an internal DNS record, rather
than by a copied IP.

### 3. No route to that network

A VPN that disconnected, a peering connection or route table entry missing
between two private networks, or a hostname that resolves to an IPv6
address on a machine without IPv6 connectivity all leave the kernel with no
route. `ip route get` shows it immediately. The error name depends on the
system: macOS reported our missing IPv6 route as `EHOSTUNREACH`, while on
Linux a destination with no matching route fails with `ENETUNREACH` and only
a route of type `unreachable` gives `EHOSTUNREACH`.

### 4. Private addresses from a platform that can't reach them

An app on a hosting platform usually can't reach `10.x`, `172.16.x` or
`192.168.x` addresses in your office or in another cloud's VPC. Those ranges
are private: they only route inside the network that owns them. Connect to
a public endpoint with TLS and authentication, or set up the platform's
private networking or a VPN to that network.

### 5. Docker container to host

A container calling the host's IP can be rejected by the host firewall,
which treats traffic from the Docker bridge as coming from another machine.
`host.docker.internal` (Docker Desktop, or `--add-host
host.docker.internal:host-gateway` on Linux) plus a firewall rule for the
bridge network fixes it.

## Outbound connections from Gregale

Gregale [refuses outbound connections](/docs/networking) to private ranges
(`10.0.0.0/8`, `100.64.0.0/10`, `172.16.0.0/12`, `192.168.0.0/16`),
link-local and cloud metadata addresses (`169.254.0.0/16`), port 25, and
anything but TCP apart from DNS. So an app on Gregale can't reach a database
on `10.0.4.12` in your VPC or on your office network, whatever error the
client reports. Use the database's public, TLS-protected endpoint instead,
and pin the app to it with an egress allowlist (Hobby plan and up) if you
want only that destination reachable:

```sh
gregale app my-api egress-allowlist add 203.0.113.10/32
```

To see whether Gregale refused a connection, list what the app tried to
reach:

```sh
gregale app my-api network blocked --since 7d
```

Each entry shows the destination, why it was refused and the setting that
would allow it. Gregale records the destination, not the rule, and works the
reason out from the app's current settings; repeats from one instance within
10 minutes count once, and ICMP isn't recorded.

Apps in the same Gregale account don't need private IPs to talk to each
other: they [call one another by name](/docs/internal-services) over a
private network, on every plan, with no VPC, subnet or security group to
set up.

Related: [ECONNREFUSED](/articles/econnrefused),
[ETIMEDOUT](/articles/etimedout),
[getaddrinfo ENOTFOUND](/articles/getaddrinfo-enotfound) and
[private microservice networking without a VPC](/articles/private-microservice-networking-no-vpc).

Sources: the Linux kernel's [`icmp_err_convert` table](https://github.com/torvalds/linux/blob/master/net/ipv4/icmp.c)
and ARP failure path ([`arp.c`](https://github.com/torvalds/linux/blob/master/net/ipv4/arp.c), [`route.c`](https://github.com/torvalds/linux/blob/master/net/ipv4/route.c)),
the [iptables-extensions](https://man7.org/linux/man-pages/man8/iptables-extensions.8.html)
`REJECT` target, the [ip-route](https://man7.org/linux/man-pages/man8/ip-route.8.html)
route types, Linux [`connect(2)`](https://man7.org/linux/man-pages/man2/connect.2.html)
and Node.js [errors](https://nodejs.org/api/errors.html) documentation,
checked 19 December 2026. Connection results reproduced locally with Node.js
26.5.0 on macOS.
