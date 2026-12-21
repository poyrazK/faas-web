**ERR_HTTP2_PROTOCOL_ERROR means the HTTP/2 stream carrying the page was
reset or broke the protocol.** Most often the server, or a proxy in front of
it, gave up on a response partway through and reset the stream: the app
crashed or timed out after it started answering, or the proxy hit a limit.
Less often the response itself is malformed for HTTP/2, such as a header
that HTTP/2 forbids. Find the request that fails and read the server side at
that moment.

Chrome shows it whenever a server resets a stream with any error code other
than a few it handles separately (a clean `NO_ERROR`, `REFUSED_STREAM`, and
`HTTP_1_1_REQUIRED`). Its error list just says "There is an HTTP/2 protocol
error" (-337), so the code alone doesn't say whose fault it is.

## If the site isn't yours

Reload, then try a private window, another browser and another network.
Turn off antivirus HTTPS scanning and VPNs, which sit in the middle of HTTP/2
connections. If it fails everywhere for the same page, only the site's owner
can fix it.

## Common causes

### 1. The response was cut off after it started

The status and headers went out, then the body couldn't finish: the app
crashed, ran out of memory, or hit a timeout halfway through. A server or
proxy in that position can't send an error page any more, and a correct one
resets the stream so the client doesn't mistake half a page for a whole one.
Signs: the error comes from large downloads, streaming responses, or slow
pages, often after the same number of seconds.

### 2. A proxy limit

A reverse proxy that runs out of buffer space, temporary disk space or time
for a response resets the stream. Check the proxy's error log at the time of
the failure, and the disk it writes temporary files to.

### 3. A header HTTP/2 doesn't allow

HTTP/2 forbids connection-specific headers such as `Connection`,
`Keep-Alive`, `Transfer-Encoding` and `Upgrade`, and requires lowercase header
names. A response that carries them is malformed, and the client treats it as
a protocol error. Servers normally strip them, but a hand-written proxy or
middleware that copies upstream headers can pass them through.

### 4. Something in the middle

Antivirus HTTPS scanning, corporate TLS inspection and old proxies that
rewrite HTTP/2 traffic can break streams. A failure on one machine or network
only points here.

## Find the cause

1. Reproduce outside the browser:
   ```sh
   curl -v --http2 https://example.com/page -o /dev/null
   curl -v --http1.1 https://example.com/page -o /dev/null
   ```
   A stream error on HTTP/2 with a truncated download on HTTP/1.1 means the
   server is cutting the response off; HTTP/1.1 working fully points at
   headers or a proxy's HTTP/2 handling.
2. Note how long the request ran before it failed and compare it with every
   timeout on the path.
3. Read the app and proxy logs at that moment for a crash, a memory kill or a
   timeout.

## Running the app on Gregale

Gregale's edge serves HTTP/2 to browsers and puts your app's response on that
stream as it arrives. If the response can't finish, because the instance
stopped or the request budget ran out after the app started answering, the
edge resets the stream rather than end it as if it were complete. Chrome
shows that as ERR_HTTP2_PROTOCOL_ERROR. A failure before the app answers
gives a 502 or 503 with a code instead (see the
[503 guide](/articles/503-service-unavailable#how-gregale-reports-it)).

So if a page on Gregale fails this way:

- Check `gregale debug status APP` for a memory kill at that time; see
  [exit code 137](/articles/exit-code-137-oomkilled).
- Compare how long the request ran with the app's request budget (30 seconds
  unless you set one). Long downloads and reports belong in a background job
  that the page polls.

Related: [ERR_CONNECTION_RESET](/articles/err-connection-reset),
[ECONNRESET and socket hang up](/articles/econnreset-socket-hang-up), and the
[HTTP status codes reference](/articles/http-status-codes#errors-that-arent-status-codes).

Sources: Chromium's [network error list](https://github.com/chromium/chromium/blob/main/net/base/net_error_list.h)
and [HTTP/2 stream reset handling](https://github.com/chromium/chromium/blob/main/net/spdy/spdy_session.cc),
and [RFC 9113](https://www.rfc-editor.org/rfc/rfc9113.html) (HTTP/2:
RST_STREAM and connection-specific header fields), checked on 8 December 2026.
