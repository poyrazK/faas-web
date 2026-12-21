**ERR_CONNECTION_CLOSED means the server, or something in between, closed the
connection before the page arrived.** Unlike a reset, it was a normal close,
just at the wrong time: often during the HTTPS handshake, when a server or
proxy hangs up on a name or TLS setup it won't serve. A firewall or antivirus
cutting HTTPS traffic, a server that rejects the request by closing, and a
process that exits mid-request cause it too. Find out whether the close
happens before, during or after the TLS handshake; that tells you who closes.

Chrome's error list describes it as "A connection was closed (corresponding
to a TCP FIN)", error -100. When the TLS connection ends during the handshake,
Chrome reports that end as ERR_CONNECTION_CLOSED too.

## If the site isn't yours

Retry on another network and with VPN, proxy and antivirus web scanning
turned off. If only one network fails, its filtering is the likely cause. If
every network fails, the site's owner has to fix it.

## Common causes

### 1. The server closes TLS connections for names it doesn't serve

Some servers and load balancers close the connection when the browser asks
for a name (SNI) they have no site or certificate for, instead of sending an
error. That happens after DNS moves to a new host before the host knows the
name, or when a shared IP serves several sites and yours isn't configured.

```sh
openssl s_client -connect example.com:443 -servername example.com
```

If the output shows `CONNECTED`, then an unexpected EOF and "no peer
certificate available", the server closed during the handshake.

### 2. A firewall, proxy or antivirus closes it

HTTPS-inspecting antivirus software, corporate proxies and some network
filters end connections they decide to block. A close that happens on one
network only points here.

### 3. The server rejects the request by closing

Servers close the connection on requests they can't or won't handle: headers
that are too large, a malformed request, or a limit on connections per
client. Check the server's error log at the time of the failure.

### 4. The server process exits

A process that crashes or is restarted closes its connections. On a fresh
connection with nothing received, Chrome shows
[ERR_EMPTY_RESPONSE](/articles/err-empty-response) instead; on a reused one
it passes on ERR_CONNECTION_CLOSED.

A keep-alive connection that the server closed while idle is not usually the
cause: Chrome resends a request once when a reused connection closes before
any response.

## Find the cause

1. `curl -v https://example.com/` and note the last line before the error: a
   close before `SSL connection using` is a handshake problem; after the
   request was sent, it's the server or a proxy rejecting the request.
2. Run the `openssl s_client` command above with and without `-servername`.
3. Retry from a server on another network to rule out filtering.

## Running the app on Gregale

Gregale's edge doesn't close the connection to report an app problem. If your
app fails before it answers, the visitor gets a 502 or 503 with a code
(see the [503 guide](/articles/503-service-unavailable#how-gregale-reports-it)).
For a custom domain without a certificate yet, the edge ends the handshake
with an alert, which Chrome shows as
[ERR_SSL_PROTOCOL_ERROR](/articles/err-ssl-protocol-error), not as a closed
connection.

So ERR_CONNECTION_CLOSED on a Gregale domain usually means the visitor isn't
reaching Gregale (`dig +short` returns another address than
`gregale domain doctor` expects), or a network, VPN or antivirus in between
closes the connection.

Related: [ERR_CONNECTION_RESET](/articles/err-connection-reset),
[ERR_EMPTY_RESPONSE](/articles/err-empty-response), and the
[HTTP status codes reference](/articles/http-status-codes#errors-that-arent-status-codes).

Sources: Chromium's [network error list](https://github.com/chromium/chromium/blob/main/net/base/net_error_list.h),
[TLS socket adapter](https://github.com/chromium/chromium/blob/main/net/socket/socket_bio_adapter.cc)
and [HTTP transaction retry rule](https://github.com/chromium/chromium/blob/main/net/http/http_network_transaction.cc),
and the [OpenSSL s_client manual](https://docs.openssl.org/master/man1/openssl-s_client/),
checked on 8 December 2026.
