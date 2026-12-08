**Cloudflare shows error 520, "web server returns an unknown error", when
your origin server answered with something Cloudflare couldn't use**: an
empty response, a connection closed before the headers, a response with no
status line, or headers larger than Cloudflare accepts. The cause is at the
origin, not at Cloudflare. Look in the origin's logs at the time of the error
for a crash, then check the response itself by requesting the origin directly.

Cloudflare's 52x codes all describe the connection between Cloudflare and your
server, which the visitor can't fix. Only the site's owner or host can.

## Cloudflare's 52x errors

| Code    | Cloudflare's name                   | What happened between Cloudflare and the origin             |
| ------- | ----------------------------------- | ----------------------------------------------------------- |
| **520** | Web server returns an unknown error | The origin sent an empty, malformed or unexpected response  |
| **521** | Web server is down                  | The origin refused the connection                           |
| **522** | Connection timed out                | The origin didn't complete the connection in time           |
| **523** | Origin is unreachable               | Cloudflare couldn't reach the origin's address              |
| **524** | A timeout occurred                  | Connected, but no response within the timeout               |
| **525** | SSL handshake failed                | The TLS handshake with the origin failed                    |
| **526** | Invalid SSL certificate             | The origin's certificate isn't valid for Full (strict) mode |

See the [521](/articles/cloudflare-error-521), [522](/articles/cloudflare-error-522)
and [504 and 524](/articles/504-gateway-timeout) guides for those codes.

## Common causes

Cloudflare's documentation lists these for 520:

1. **The origin crashed or misbehaved.** The web server or app process died
   mid-request and closed the connection without a response. Cloudflare notes
   that 520s are common with PHP applications that crash the web server.
2. **Headers over 128 KB**, most often because of too many or too-large
   cookies.
3. **An empty or malformed response**: no status code, no body, or missing
   response headers.
4. **A firewall or security plugin** at the origin interfering with
   connections from Cloudflare's IP addresses.
5. **A broken HTTP/2 setup at the origin.** Cloudflare uses HTTP/2 when the
   origin offers it; an origin that accepts HTTP/2 and then doesn't speak it
   correctly gets a 520.
6. **Authenticated Origin Pulls** turned on in Cloudflare without the origin
   being set up for them.

## Find the cause

1. **Note the time and the Ray ID** from the error page, then read the origin
   web server's and app's error logs for that moment. A crash, an
   out-of-memory kill or a worker restart there is the usual answer.
2. **Request the origin directly**, bypassing Cloudflare, with the origin's IP
   address:

   ```sh
   curl -sv --resolve example.com:443:203.0.113.10 https://example.com/
   ```

   `Empty reply from server` or a reset connection confirms the origin is
   the problem. If the response is fine here, compare its headers with what
   Cloudflare expects.

3. **Measure the response headers** from the same direct request:

   ```sh
   curl -s -o /dev/null -D - --resolve example.com:443:203.0.113.10 https://example.com/ | wc -c
   ```

4. **Compare origin and edge status** in Cloudflare's Origin Analytics: an
   origin 200 served as a 520 at the edge means the response was malformed,
   such as oversized headers or a connection closed early.

As a temporary workaround, Cloudflare suggests setting the DNS record to DNS
only, or pausing Cloudflare, while you fix the origin. If you contact
Cloudflare support, they ask for the URL, the Ray ID, the output of
`/cdn-cgi/trace` and two HAR files, one with Cloudflare on and one with it
off.

## Running the app on Gregale

On Gregale there's no web server of yours to keep running: Gregale serves your
app's custom domain itself. Point the domain's record straight at Gregale; on
a domain whose DNS is on Cloudflare, set it to DNS only, because with
Cloudflare's proxy on (an orange-clouded record) Gregale can't get a
certificate for it. See [custom domains](/docs/custom-domains).

When Gregale can't get a response from your app, it answers 503 with a stable
code in the body and the `X-Faas-Error-Code` header, such as `bad_gateway`
or `app_unavailable`, and a request ID, rather than a page with no detail.
`gregale logs` shows your app's output around the failure. See the [503 guide](/articles/503-service-unavailable#how-gregale-reports-it)
for each code.

For every status code and when to send it, see the
[HTTP status codes reference](/articles/http-status-codes).

Sources: Cloudflare's [error 520](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-5xx-errors/error-520/)
page and [5xx error reference](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-5xx-errors/),
checked on 8 December 2026.
