**Cloudflare error 522, "connection timed out", means Cloudflare tried to
connect to the website's server and got no answer in time.** The most common
cause is a firewall on the server that silently drops Cloudflare's traffic. The
others are a server that is down or overloaded, and a DNS record that points at
an old IP address. To fix it, check that the server is up, that the address in
Cloudflare's DNS is right, and that the firewall lets Cloudflare's IP ranges in.

## If you're visiting the site

It isn't your connection: your browser reached Cloudflare, and Cloudflare
couldn't reach the site. Wait a few minutes and try again. A 522 isn't
permanent, and one caused by a busy server goes away when the load drops. If
other sites work and this one still fails after an hour, tell its owner, and
include the Ray ID from the bottom of the error page.

## Find the cause in two commands

Run both from your own computer. Replace the IP with your server's real
address and `example.com` with your domain.

**1. Does the server answer when you go around Cloudflare?**

```sh
curl -sv --connect-timeout 10 --resolve example.com:443:203.0.113.10 \
  -o /dev/null https://example.com/
```

**2. Does Cloudflare have the right address?** Compare the A and AAAA records on
the DNS page of your Cloudflare dashboard with what the server says about
itself:

```sh
curl -4 https://ifconfig.me    # run this one on the server
```

| What curl says                                          | What it means                                                                               | Go to                                                            |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| A normal page or any HTTP status                        | The server works for you but not for Cloudflare                                             | [Firewall](#1-the-firewall-blocks-cloudflare)                    |
| `curl: (28) … Timeout was reached`                      | The server is off, unreachable, or drops everybody's traffic                                | [Server down or overloaded](#2-the-server-is-down-or-overloaded) |
| `curl: (7) … Couldn't connect to server`, at once       | Nothing listens on that port. Cloudflare would show a [521](/articles/cloudflare-error-521) | Start the web server                                             |
| It works, but the IP differs from the one in Cloudflare | The DNS record is out of date                                                               | [Wrong IP](#3-the-dns-record-has-the-wrong-ip)                   |

We checked the two failing messages on 24 December 2026: an address that drops
packets gave error 28 after the full waiting time, and a closed port on a running
machine gave error 7 within a millisecond.

## Common causes and fixes

### 1. The firewall blocks Cloudflare

With Cloudflare in front, all your visitors arrive from Cloudflare's addresses.
A firewall or a tool such as fail2ban sees many requests from a few IPs, takes
it for an attack, and drops them. Because the packets are dropped rather than
refused, Cloudflare waits and then shows a 522.

Allow every range Cloudflare publishes. On 24 December 2026 there were 15 for
IPv4 and 7 for IPv6. On Ubuntu with `ufw`:

```sh
for ip in $(curl -s https://www.cloudflare.com/ips-v4; echo; curl -s https://www.cloudflare.com/ips-v6); do
  sudo ufw allow proto tcp from "$ip" to any port 80,443
done
```

Then look in the other places that can block them:

- **the cloud provider's firewall** (an AWS security group, a DigitalOcean or
  Hetzner Cloud firewall), which is separate from the one on the server;
- **fail2ban, CSF or ModSecurity**: `sudo fail2ban-client status` lists the
  bans;
- **rate limits** in nginx or Apache that count requests per IP. Make them read
  the visitor's address from the `CF-Connecting-IP` header;
- **a country block** at the server. Move it to a Cloudflare WAF rule, where the
  visitor's country is known;
- **a security plugin** in WordPress that bans IPs.

### 2. The server is down or overloaded

A server that is short of memory or connections stops answering new ones. Check
on the server itself:

```sh
uptime                        # load compared with the number of CPUs
free -m                       # memory left
sudo ss -lntp | grep -E ':(80|443) '   # is the web server listening?
sudo ss -s                    # how many connections are open
```

If the web server isn't listening on `0.0.0.0` or `[::]`, only programs on the
same machine can reach it. If all its workers are busy, raise their number, or
find the slow requests that hold them. A 522 that comes back at the same hour
usually means a backup, a cron job or a crawler.

### 3. The DNS record has the wrong IP

This follows a move to a new server, or a cloud server that got a new address
after a restart. Put the current IP in Cloudflare's DNS and check the AAAA
record as well: an old IPv6 address breaks the site even when the IPv4 one is
right. Use a fixed IP so it doesn't happen again.

### 4. Keep-alive is off at the server

Cloudflare reuses connections. When the web server closes every connection after
one request, each visitor needs a new one, and a busy server runs out. Turn it
on: `KeepAlive On` in Apache, or `keepalive_timeout 75s;` in nginx.

### 5. Packets get lost on the way

If the first four are fine, run `mtr` from the server to one of the Cloudflare
addresses in its access log, and send the result to your host. Cloudflare's
support asks for the same trace.

### 6. The hostname runs on Cloudflare itself

- **A Worker that fetches its own hostname** on a Custom Domain ends in a 522.
  Use a Route, fetch another hostname, or turn on the compatibility flag
  `global_fetch_strictly_public`.
- **A Pages project** needs the hostname added under its Custom domains. A CNAME
  on its own isn't enough.
- **An Origin Rule that points at a placeholder address**, such as `192.0.2.0` or
  `100::`, sends traffic to a place where nothing exists.

## Is it always the server's fault?

Nearly always it's the server, its firewall or its network, even when "the
server looks fine": you test from your own address, and only Cloudflare's are
blocked. To rule Cloudflare out, pause it for a minute (Overview, Advanced
Actions, "Pause Cloudflare on Site"), or set the record to "DNS only". If the site then works for
everybody, the block is on Cloudflare's addresses. While it's paused, the
server's address is public and unprotected, so turn it back on.

## The timeouts behind a 522

| When                            | Limit                                                                                     |
| ------------------------------- | ----------------------------------------------------------------------------------------- |
| Before the TCP connection opens | No SYN+ACK within 19 seconds of the SYN (retries after 1, 1, 1, 1, 1, 2, 4 and 8 seconds) |
| After the connection opens      | No data above TCP, such as the TLS Server Hello, within 90 seconds                        |

So a server that accepts connections but is too busy to start HTTPS also gives a
522, not a [525](/articles/cloudflare-error-525-526). You can't change either
limit.

## 522 compared with nearby errors

| Error                                             | What went wrong                                                                               |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| [521](/articles/cloudflare-error-521)             | The server refused the connection at once: nothing runs on that port, or the firewall rejects |
| **522**                                           | No answer to the connection: packets are dropped, or the server is too busy                   |
| [524](/articles/cloudflare-error-524)             | It connected, but the page took more than 125 seconds                                         |
| [525 and 526](/articles/cloudflare-error-525-526) | It connected, but HTTPS failed                                                                |

Without Cloudflare in front, a browser shows the same failure as
[ERR_CONNECTION_TIMED_OUT](/articles/err-connection-timed-out).

## Running the app on Gregale

On Gregale (we make it) there's no server of yours to keep reachable and no
firewall to open to Cloudflare: Gregale serves your app's custom domain itself,
and the DNS record points at Gregale rather than at an IP you manage. Point the
domain's record straight at Gregale; on a domain whose DNS is on Cloudflare,
set it to DNS only, because with Cloudflare's proxy on (an orange-clouded
record) Gregale can't get a certificate for it. See
[custom domains](/docs/custom-domains).

When Gregale can't complete a connection to your app, it answers 503 with the
code `bad_gateway` in the body and the `X-Faas-Error-Code` header, and a
request ID. A request to an app that scaled to zero waits while the app wakes
instead of timing out. See the
[503 guide](/articles/503-service-unavailable#how-gregale-reports-it) for each
code, and the [list of HTTP status codes](/articles/http-status-codes) for all
the others.

Sources: Cloudflare's [error 522](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-5xx-errors/error-522/),
[error 521](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-5xx-errors/error-521/)
and [error 524](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-5xx-errors/error-524/)
pages, its [connection limits](https://developers.cloudflare.com/fundamentals/reference/connection-limits/)
and its [IP address list](https://developers.cloudflare.com/fundamentals/concepts/cloudflare-ip-addresses/),
checked on 24 December 2026.
