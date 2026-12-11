**ERR_CONNECTION_RESET means the connection was opened and then cut off with
a reset.** Something on the path, the server or a device in between, sent a
TCP reset instead of a reply or a normal close. A server process that crashed
or closed the socket abruptly, a firewall, antivirus or VPN that kills the
connection, and a proxy giving up on a request all cause it. Find which hop
sends the reset: if it happens on every network, look at the server; if only
on one, look at that network.

Chrome's error list describes it as "A connection was reset (corresponding to
a TCP RST)", error -101. It differs from a refusal, which happens before the
connection exists, and from [ERR_CONNECTION_CLOSED](/articles/err-connection-closed),
which is a normal close (FIN) at the wrong moment.

## If the site isn't yours

Retry on another network and with any VPN, proxy or antivirus "web
protection" turned off. Resets that happen only on one network usually come
from that network's firewall or filtering. If it fails everywhere, the site
has a problem only its owner can fix.

## Common causes

### 1. The server process crashed or closed the socket

An app that crashes mid-request, or closes a connection while unread request
data is still waiting, makes the operating system send a reset. Check the
server's logs and its process manager for restarts at the time of the error,
including memory kills: see [exit code 137](/articles/exit-code-137-oomkilled).

### 2. A firewall, IDS or antivirus

Security devices and HTTPS-scanning antivirus software stop a connection by
sending resets to both ends. Corporate networks, school networks and some
countries reset connections to names or content they block.

### 3. A proxy or load balancer timing out

A reverse proxy whose timeout expires may reset the client connection instead
of sending an error page. Resets that arrive after the same delay every time
(30 s, 60 s) point at a timeout setting.

### 4. Request too large or malformed

Some servers reset the connection when the request headers or body are bigger
than they accept, or when the request can't be parsed, instead of answering
with an error status.

## Find the cause

1. **Reproduce with curl:** `curl -v https://example.com/path`. curl prints
   "Connection reset by peer" and how far it got: before TLS, during it, or
   after the request was sent.
2. **Compare networks:** the same command from a server elsewhere. A reset on
   one network only is that network's doing.
3. **Read the server side** at the exact time: app logs, proxy error logs, and
   for a crash, the process manager or `journalctl`.
4. **Capture packets** if it's still unclear:
   `sudo tcpdump -ni any 'tcp[tcpflags] & tcp-rst != 0' and port 443` shows
   which address sends the reset.

## Running the app on Gregale

On Gregale the browser's connection ends at Gregale's edge, not at your app,
so an app crash doesn't reset the visitor's connection. If the app fails
before it starts answering, Gregale sends a 502 or 503 with a code that says
why (see the [503 guide](/articles/503-service-unavailable#how-gregale-reports-it)).
If it fails partway through a response, Gregale cuts that response off so it
can't pass for a complete one; over HTTP/2 the browser shows that as
[ERR_HTTP2_PROTOCOL_ERROR](/articles/err-http2-protocol-error), not a reset.

So ERR_CONNECTION_RESET on a Gregale domain usually comes from something
between the visitor and Gregale: a VPN, antivirus, or network filter. Check
that `dig +short` for the domain returns the addresses
`gregale domain doctor` expects, so the visitor is reaching Gregale at all.

For the same error seen by server code (Node.js `ECONNRESET`, "socket hang
up"), see [ECONNRESET and socket hang up](/articles/econnreset-socket-hang-up).
For other browser errors, see the
[HTTP status codes reference](/articles/http-status-codes#errors-that-arent-status-codes).

Sources: Chromium's [network error list](https://github.com/chromium/chromium/blob/main/net/base/net_error_list.h)
and the [pcap-filter manual page](https://www.tcpdump.org/manpages/pcap-filter.7.html)
(the `tcp-rst` filter),
checked on 8 December 2026.
