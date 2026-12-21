**ERR_CONNECTION_TIMED_OUT means the browser sent a connection request and
nothing answered.** No refusal and no reply: the packets went unanswered until
Chrome gave up. A firewall that silently drops traffic, a DNS record pointing
at an address where no server runs, a server that's down or unreachable, or a
network that blocks the port all look like this. Find where the packets stop,
then open that firewall or fix that address.

Chrome's error list calls it "a connection attempt timed out" (error -118).
The difference from a refusal matters: a refusal proves a machine answered,
while a timeout means you can't tell yet whether anything is there.

## If the site isn't yours

Try another network, such as mobile data, and turn off a VPN or proxy. Work,
school and public Wi-Fi networks often block ports other than 80 and 443. If
the site times out everywhere, it's down or misconfigured, and only its owner
can fix it.

## Common causes

### 1. A firewall drops the traffic

Firewalls can reject a connection (the client gets a refusal at once) or drop
it (the client hears nothing and times out). Cloud security groups and most
default-deny rules drop. On a new server, the usual cause is port 80 or 443
missing from the cloud provider's security group or from `ufw`:

```sh
sudo ufw status verbose     # on the server
sudo iptables -L -n -v      # look for DROP rules and their packet counters
```

### 2. DNS points at the wrong address

The name still points at an old server that was shut down, or at an address
with a typo. Compare `dig +short example.com` with the address of the server
you expect, and check AAAA (IPv6) records too: an IPv6 address that doesn't
route can make some clients wait before falling back to IPv4.

### 3. The server is down or unreachable

The machine is off, rebooting, or lost its network. Your provider's console
shows whether it's running; `ping` and `traceroute` show how far packets get,
though many servers drop ping on purpose.

### 4. The network in between blocks the port

Corporate networks, some ISPs and some countries block ports or addresses. A
connection that works from one network and times out on another points here.

### 5. The server is overwhelmed

A server whose listen queue is full stops answering new connections. That
appears under heavy load or an attack, along with slow responses for the
connections that do get through.

## Find the cause

1. **From outside:** `nc -vz -w 5 example.com 443`. A timeout confirms
   packets aren't answered; "refused" means a machine answered.
2. **From the server itself:** `curl -v http://127.0.0.1/`. If that works,
   the app is fine and the firewall or network is the problem.
3. **Check the address:** `dig +short example.com` must match the server.

## Running the app on Gregale

Gregale's edge always answers on ports 80 and 443, so a timeout on an app's
domain almost always means the name doesn't point at Gregale: an old A record,
a stale cache, or a network blocking the visitor. Compare `dig +short` with the
records `gregale domain doctor` expects. An IP rule in
[edge rules](/docs/edge-rules) doesn't cause a timeout either: blocked
visitors get a 403 `ip_denied`.

A slow app doesn't make the browser time out. When the app doesn't answer
within the request budget (30 seconds unless you set one), Gregale answers 503
`request_budget_exceeded`; see the [503 guide](/articles/503-service-unavailable#how-gregale-reports-it).

The other direction does time out on purpose. Calls from your app to blocked
destinations, such as private address ranges or port 25, are dropped, so the
app's client reports a timeout, not a refusal. `gregale app APP_ID network
blocked --since 7d` lists those attempts.

Related: [ERR_CONNECTION_REFUSED](/articles/err-connection-refused),
[Cloudflare error 522](/articles/cloudflare-error-522) (the same timeout seen
through Cloudflare), [connect ETIMEDOUT](/articles/etimedout) (the same failure
in Node.js), and the
[HTTP status codes reference](/articles/http-status-codes#errors-that-arent-status-codes).

Sources: Chromium's [network error list](https://github.com/chromium/chromium/blob/main/net/base/net_error_list.h)
and the [iptables-extensions manual page](https://man7.org/linux/man-pages/man8/iptables-extensions.8.html)
(the REJECT target), checked on 8 December 2026.
