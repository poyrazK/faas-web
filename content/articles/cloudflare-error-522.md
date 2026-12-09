**Cloudflare shows error 522, "connection timed out", when it couldn't
complete a connection to your origin server in time.** Either the origin
never answered Cloudflare's connection attempt within 19 seconds, or it
connected and then sent nothing for 90 seconds. The most common cause is a
firewall at the origin that silently drops Cloudflare's traffic; an
overloaded server or a DNS record pointing at the wrong IP address are the
others. Allow Cloudflare's IP ranges, check the origin IP, and check the
server's load.

A 522 is about the connection between Cloudflare and your server, so a
visitor can't fix it; only the site's owner or host can.

## The two timeouts behind a 522

| When                            | Limit                                                                                     |
| ------------------------------- | ----------------------------------------------------------------------------------------- |
| Before the TCP connection opens | No SYN+ACK within 19 seconds of the SYN (retries after 1, 1, 1, 1, 1, 2, 4 and 8 seconds) |
| After the connection opens      | No data above TCP, such as the TLS Server Hello, within 90 seconds                        |

A 522 is different from a [524](/articles/cloudflare-error-524), where the
connection worked but the response took longer than Cloudflare's 125 seconds,
and from a [521](/articles/cloudflare-error-521), where the origin refused the
connection outright. A firewall rule that drops packets gives a 522; one that
rejects them gives a 521.

## Common causes

Cloudflare's documentation lists these, the first being the most common:

1. **Cloudflare's IP addresses are blocked or rate limited** at the origin,
   in `iptables`, `.htaccess`, a cloud security group or another firewall.
   Allow every range on
   [Cloudflare's published IP list](https://developers.cloudflare.com/fundamentals/concepts/cloudflare-ip-addresses/).
   If you need to block countries, do it with a Cloudflare WAF rule rather
   than at the origin.
2. **The origin is overloaded or offline** and drops incoming connections.
3. **Keepalives are disabled** at the origin web server.
4. **The DNS record points at the wrong IP.** The address in Cloudflare's DNS
   no longer matches the server, for example after a migration or a new
   server got a new IP.
5. **Packets are dropped** somewhere at the origin's network.

Two Cloudflare-specific cases also give 522: a Worker on a Custom Domain that
fetches its own hostname, and a Cloudflare Pages project without a custom
domain set up for the hostname that points at it.

## Find the cause

1. **Check the origin IP.** Compare the A or AAAA record in Cloudflare's DNS
   with the server's actual public IP.
2. **Connect to the origin directly**, bypassing Cloudflare, with a short
   connect timeout:

   ```sh
   curl -sv --connect-timeout 10 --resolve example.com:443:203.0.113.10 https://example.com/
   ```

   A timeout from your own machine means the server or its network is down
   or overloaded. A normal response means the block is specific to
   Cloudflare's addresses: check the firewall.

3. **Check the server's load**: CPU, memory, and whether the web server has
   free workers or connections.
4. **Trace the route.** Cloudflare support asks for an MTR or traceroute
   from the origin to a Cloudflare IP address that connected to it before the
   problem started.

## Running the app on Gregale

On Gregale there's no server of yours to keep reachable and no firewall to
open to Cloudflare: Gregale serves your app's custom domain itself, and the
DNS record points at Gregale rather than at an IP you manage. Point the
domain's record straight at Gregale; on a domain whose DNS is on Cloudflare,
set it to DNS only, because with Cloudflare's proxy on (an orange-clouded
record) Gregale can't get a certificate for it. See
[custom domains](/docs/custom-domains).

When Gregale can't complete a connection to your app, it answers 503 with the
code `bad_gateway` in the body and the `X-Faas-Error-Code` header, and a
request ID. A request to an app that scaled to zero waits while the app wakes
instead of timing out. See the
[503 guide](/articles/503-service-unavailable#how-gregale-reports-it) for each
code.

Without Cloudflare in front, a browser shows the same failure as
[ERR_CONNECTION_TIMED_OUT](/articles/err-connection-timed-out).

For every status code and when to send it, see the
[HTTP status codes reference](/articles/http-status-codes).

Sources: Cloudflare's [error 522](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-5xx-errors/error-522/),
[error 521](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-5xx-errors/error-521/)
and [error 524](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-5xx-errors/error-524/)
pages and its [IP address list](https://developers.cloudflare.com/fundamentals/concepts/cloudflare-ip-addresses/),
checked on 8 December 2026.
