**ERR_EMPTY_RESPONSE means the server accepted the connection, then closed it
without sending a single byte back.** The request got through, and no status
line or error page came back. The usual causes are a server process that
crashed or was killed while handling the request, a plain-HTTP request sent
to a port that expects HTTPS (or the reverse), and a proxy or firewall that
drops the request. Find out whether the server even saw the request.

Chrome's error list: "The server closed the connection without sending any
data", error -324. Chrome reports it for a new connection that closes with
nothing received. On a reused keep-alive connection it retries the request
instead, so a one-off close while idle doesn't show this error.

## If the site isn't yours

Reload once, then try another network and turn off any VPN, proxy or
antivirus web scanning. If it keeps failing everywhere, the server is the
problem and only its owner can fix it.

## Common causes

### 1. The app crashed or was killed mid-request

A request that triggers a crash, or uses enough memory to get the process
killed, ends the connection before any response is written. It usually
happens on the same page or request every time. Look at the app's logs and
the process manager or orchestrator for a restart at that moment; for a memory
kill see [exit code 137](/articles/exit-code-137-oomkilled) and
[JavaScript heap out of memory](/articles/javascript-heap-out-of-memory).

### 2. HTTP and HTTPS mixed up

Plain `http://` to a port that serves TLS: some TLS servers read the request
as a broken handshake and close the connection without a word. A development
proxy that forwards to the wrong scheme upstream does the same. Make the
scheme match the port.

### 3. The request is too large, or malformed

Some servers and proxies close the connection instead of answering 413 or 431
when the headers or body exceed a limit. Huge cookies are a common trigger:
the page fails in one browser profile and works in a private window. Clear the
site's cookies and retry.

### 4. A proxy or firewall swallows the request

A reverse proxy whose upstream closes on it may pass the close on to the
browser. Security software that blocks a request mid-flight can do the same.

## Find the cause

1. `curl -v http://...` or `https://...`. curl reports
   `Empty reply from server` when nothing came back.
2. Check whether the request reached the app: its access log, or a log line
   at the top of the handler.
3. Check for restarts: `docker ps` (STATUS shows a recent start),
   `kubectl get pods` (RESTARTS), or `journalctl -u your-service`.
4. Retry in a private window to rule out oversized cookies.

## Running the app on Gregale

On Gregale the browser talks to Gregale's edge, which answers even when your
app doesn't. If the app crashes, runs out of memory, or closes the connection
before it responds, the visitor gets a 502 or 503 with a code that names the
failure (see the [503 guide](/articles/503-service-unavailable#how-gregale-reports-it)
and the [502 guide](/articles/502-bad-gateway)), not an empty response.
`gregale debug status APP` lists recent memory kills with their peak and the
plan's RAM.

So ERR_EMPTY_RESPONSE on a Gregale domain points at something between the
browser and Gregale, or at a name that doesn't point at Gregale at all:
compare `dig +short` with the records `gregale domain doctor` expects.

Related: [ERR_CONNECTION_CLOSED](/articles/err-connection-closed),
[ERR_CONNECTION_RESET](/articles/err-connection-reset), and the
[HTTP status codes reference](/articles/http-status-codes#errors-that-arent-status-codes).

Sources: Chromium's [network error list](https://github.com/chromium/chromium/blob/main/net/base/net_error_list.h),
[HTTP response parser](https://github.com/chromium/chromium/blob/main/net/http/http_stream_parser.cc)
and [HTTP transaction retry rule](https://github.com/chromium/chromium/blob/main/net/http/http_network_transaction.cc),
checked on 8 December 2026.
