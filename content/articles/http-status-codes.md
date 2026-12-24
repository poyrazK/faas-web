**An HTTP status code is the three-digit number a server puts at the start of
every HTTP response to say how the request went.** The first digit gives the
class: 1xx means wait, 2xx means it worked, 3xx means look elsewhere, 4xx
means the request has a problem, and 5xx means the server failed. This page
lists all 61 codes in the official registry, plus the unofficial ones you meet
from nginx, Cloudflare and AWS, with a fix guide for the common errors.

## The codes you will meet most

| Code                                       | Name                  | In one line                                 |
| ------------------------------------------ | --------------------- | ------------------------------------------- |
| 200                                        | OK                    | It worked                                   |
| 301                                        | Moved Permanently     | The page has a new address for good         |
| 302                                        | Found                 | The page is somewhere else for now          |
| 304                                        | Not Modified          | Your cached copy is still right             |
| [400](/articles/400-bad-request)           | Bad Request           | The server can't read the request           |
| [401](/articles/401-vs-403)                | Unauthorized          | Sign in first                               |
| [403](/articles/403-forbidden)             | Forbidden             | Not allowed, and signing in won't change it |
| [404](/articles/404-not-found)             | Not Found             | Nothing at this address                     |
| [429](/articles/429-too-many-requests)     | Too Many Requests     | Slow down                                   |
| [500](/articles/500-internal-server-error) | Internal Server Error | The app broke while handling the request    |
| [502](/articles/502-bad-gateway)           | Bad Gateway           | A proxy got no usable answer from the app   |
| [503](/articles/503-service-unavailable)   | Service Unavailable   | The server can't take requests right now    |
| [504](/articles/504-gateway-timeout)       | Gateway Timeout       | A proxy gave up waiting for the app         |

## The five classes

| Class   | Meaning       | What to do about it                                                  |
| ------- | ------------- | -------------------------------------------------------------------- |
| **1xx** | Informational | Nothing. The final response comes after it                           |
| **2xx** | Success       | Nothing. The request worked                                          |
| **3xx** | Redirection   | Follow the `Location` header, or use your cached copy for a 304      |
| **4xx** | Client error  | Change the request: the URL, the credentials, the body or the rate   |
| **5xx** | Server error  | Look at the server. The same request may work later without a change |

A client that meets a code it doesn't know should treat it as the first code
of its class, so an unknown 4xx counts as a 400. That rule is in RFC 9110, the
standard that defines HTTP.

## 1xx informational

| Code | Name                | When it's used                                                                                        |
| ---- | ------------------- | ----------------------------------------------------------------------------------------------------- |
| 100  | Continue            | The headers are fine; send the body. Answers a request with `Expect: 100-continue`                    |
| 101  | Switching Protocols | The connection changes protocol, most often to a [WebSocket](/articles/websocket-connection-failed)   |
| 102  | Processing          | An old WebDAV code for "still working"; later WebDAV standards dropped it                             |
| 103  | Early Hints         | Sends `Link` headers early, so the browser can start loading files while the server prepares the page |

The registry also has a temporary 104, Upload Resumption Supported, for a
draft standard on resumable uploads. Its registration runs until November 2027.

## 2xx success

| Code | Name                          | When it's used                                                                           |
| ---- | ----------------------------- | ---------------------------------------------------------------------------------------- |
| 200  | OK                            | The request worked and the body has the result                                           |
| 201  | Created                       | A new resource was created; `Location` points to it                                      |
| 202  | Accepted                      | The request was accepted and will be processed later                                     |
| 203  | Non-Authoritative Information | It worked, but a proxy changed the response on the way                                   |
| 204  | No Content                    | It worked and there's no body, common for `DELETE`                                       |
| 205  | Reset Content                 | It worked; clear the form that sent it                                                   |
| 206  | Partial Content               | Part of a file, for a request with a `Range` header, such as video or a resumed download |
| 207  | Multi-Status                  | WebDAV: the body has one status for each of several resources                            |
| 208  | Already Reported              | WebDAV: this item was listed earlier in the same response                                |
| 226  | IM Used                       | The response is a set of changes to a copy the client has; almost never seen             |

## 3xx redirection

| Code | Name               | When it's used                                                                |
| ---- | ------------------ | ----------------------------------------------------------------------------- |
| 300  | Multiple Choices   | Several versions exist and the client should pick one; rare                   |
| 301  | Moved Permanently  | The URL moved for good; clients may change `POST` to `GET`                    |
| 302  | Found              | A temporary redirect; clients may change `POST` to `GET`                      |
| 303  | See Other          | Fetch another URL with `GET`, for example a result page after a form was sent |
| 304  | Not Modified       | The cached copy is still current; no body is sent                             |
| 305  | Use Proxy          | Deprecated; don't use it                                                      |
| 307  | Temporary Redirect | Like 302, but the method and body must stay the same                          |
| 308  | Permanent Redirect | Like 301, but the method and body must stay the same                          |

306 is reserved and no longer used.

The difference between the pairs shows up when you redirect a `POST`. We sent
one with a 5-byte body through each code, with `curl -L` and with `fetch` in
Node.js 26, on 24 December 2026:

| Redirect      | What arrived at the new URL    |
| ------------- | ------------------------------ |
| 301, 302, 303 | A `GET` with no body           |
| 307, 308      | The same `POST`, with its body |

So redirect a form or an API endpoint with 307 or 308. With 301 or 302 the
data is gone and nothing reports an error.

## 4xx client errors

| Code | Name                            | What it means                                                                   | Fix guide                                                                  |
| ---- | ------------------------------- | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| 400  | Bad Request                     | The request is malformed: invalid JSON, a missing field, a bad header           | [400 Bad Request](/articles/400-bad-request)                               |
| 401  | Unauthorized                    | No valid credentials; sign in or refresh the token                              | [401 vs 403](/articles/401-vs-403)                                         |
| 402  | Payment Required                | Reserved by the standard; some APIs send it when a payment or credit is missing |                                                                            |
| 403  | Forbidden                       | Refused: no permission, or blocked by a rule                                    | [403 Forbidden](/articles/403-forbidden)                                   |
| 404  | Not Found                       | Nothing at this URL, or the server hides it                                     | [404 Not Found](/articles/404-not-found)                                   |
| 405  | Method Not Allowed              | The URL exists but not for this method; `Allow` lists the valid ones            | [405 Method Not Allowed](/articles/405-method-not-allowed)                 |
| 406  | Not Acceptable                  | The server has no version that matches the `Accept` headers                     |                                                                            |
| 407  | Proxy Authentication Required   | Like 401, but it's a proxy on the way that wants the credentials                |                                                                            |
| 408  | Request Timeout                 | The client took too long to send the request                                    |                                                                            |
| 409  | Conflict                        | The request conflicts with the current state, such as a duplicate               |                                                                            |
| 410  | Gone                            | It existed and was removed for good                                             |                                                                            |
| 411  | Length Required                 | The server wants a `Content-Length` header                                      |                                                                            |
| 412  | Precondition Failed             | An `If-Match` or similar condition was false: someone else changed it first     |                                                                            |
| 413  | Content Too Large               | The body is bigger than a server on the way accepts                             | [413 Request Entity Too Large](/articles/413-request-entity-too-large)     |
| 414  | URI Too Long                    | The URL is too long, often a form sent with `GET`                               |                                                                            |
| 415  | Unsupported Media Type          | The server doesn't accept this `Content-Type`                                   | [415 Unsupported Media Type](/articles/415-unsupported-media-type)         |
| 416  | Range Not Satisfiable           | The `Range` header asks for a part of the file that doesn't exist               |                                                                            |
| 417  | Expectation Failed              | The server can't do what the `Expect` header asks                               |                                                                            |
| 421  | Misdirected Request             | The connection reached a server that won't answer for this host                 | [421 Misdirected Request](/articles/421-misdirected-request)               |
| 422  | Unprocessable Content           | Well-formed, but fails validation                                               | [422 Unprocessable Entity](/articles/422-unprocessable-entity)             |
| 423  | Locked                          | WebDAV: the resource is locked                                                  |                                                                            |
| 424  | Failed Dependency               | WebDAV: it failed because an earlier step failed                                |                                                                            |
| 425  | Too Early                       | The server won't risk running a request that could be a replay (TLS early data) |                                                                            |
| 426  | Upgrade Required                | Use another protocol; the `Upgrade` header says which                           |                                                                            |
| 428  | Precondition Required           | Send an `If-Match` header, so two people can't overwrite each other             |                                                                            |
| 429  | Too Many Requests               | Rate limited; wait for `Retry-After`                                            | [429 Too Many Requests](/articles/429-too-many-requests)                   |
| 431  | Request Header Fields Too Large | The headers are too big, usually because of cookies                             | [Header or cookie too large](/articles/request-header-or-cookie-too-large) |
| 451  | Unavailable For Legal Reasons   | Removed because of a legal demand                                               |                                                                            |

418 is reserved and unused. You will still see it as "I'm a teapot", from a
1998 April Fools' standard for coffee pots that many libraries include.

## 5xx server errors

| Code | Name                            | What it means                                                      | Fix guide                                                        |
| ---- | ------------------------------- | ------------------------------------------------------------------ | ---------------------------------------------------------------- |
| 500  | Internal Server Error           | The app hit an error it didn't handle                              | [500 Internal Server Error](/articles/500-internal-server-error) |
| 501  | Not Implemented                 | The server doesn't support the method at all                       |                                                                  |
| 502  | Bad Gateway                     | A proxy got no valid response from the app                         | [502 Bad Gateway](/articles/502-bad-gateway)                     |
| 503  | Service Unavailable             | The server can't take requests right now                           | [503 Service Unavailable](/articles/503-service-unavailable)     |
| 504  | Gateway Timeout                 | A proxy gave up waiting for the app                                | [504 Gateway Timeout](/articles/504-gateway-timeout)             |
| 505  | HTTP Version Not Supported      | The server doesn't speak this version of HTTP                      |                                                                  |
| 506  | Variant Also Negotiates         | The server's content negotiation points at itself; a setup mistake |                                                                  |
| 507  | Insufficient Storage            | WebDAV: no space left to store the result                          |                                                                  |
| 508  | Loop Detected                   | WebDAV: the request ran into an endless loop                       |                                                                  |
| 510  | Not Extended                    | Obsolete                                                           |                                                                  |
| 511  | Network Authentication Required | You must sign in to the network first, as on hotel Wi-Fi           |                                                                  |

## Codes that aren't in the standard

These come from one product, so the number tells you where to look.

| Code | Name                  | Sent by                       | What it means                                                                                                                  |
| ---- | --------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| 419  | Page Expired          | Laravel                       | The form's CSRF token is missing or too old; reload the page and send it again                                                 |
| 444  | No Response           | nginx, only in its logs       | nginx was told to close the connection without an answer; the browser shows [ERR_EMPTY_RESPONSE](/articles/err-empty-response) |
| 460  |                       | AWS Application Load Balancer | The client closed the connection before the load balancer's idle timeout                                                       |
| 463  |                       | AWS Application Load Balancer | An `X-Forwarded-For` header with more than 30 addresses                                                                        |
| 494  |                       | nginx, only in its logs       | The request headers or cookies are too large; the client gets [a 400 page](/articles/request-header-or-cookie-too-large)       |
| 499  | Client Closed Request | nginx, only in its logs       | [The client closed the connection first](/articles/499-client-closed-request)                                                  |
| 520  | Unknown error         | Cloudflare                    | [The server's answer made no sense](/articles/cloudflare-error-520)                                                            |
| 521  | Web server is down    | Cloudflare                    | [The server refused the connection](/articles/cloudflare-error-521)                                                            |
| 522  | Connection timed out  | Cloudflare                    | [The server didn't answer the connection](/articles/cloudflare-error-522)                                                      |
| 524  | A timeout occurred    | Cloudflare                    | [The server took more than 125 seconds](/articles/cloudflare-error-524)                                                        |
| 525  | SSL handshake failed  | Cloudflare                    | [HTTPS between Cloudflare and the server broke](/articles/cloudflare-error-525-526)                                            |
| 526  | Invalid certificate   | Cloudflare                    | [The server's certificate isn't valid](/articles/cloudflare-error-525-526)                                                     |
| 529  | Overloaded            | Anthropic's API               | The API has too much traffic across all users; retry with a growing wait                                                       |

## Codes people mix up

**400 or 404?** 400 means the server couldn't read the request. 404 means it
read the request fine and has nothing at that address.

**400 or 401?** 400 is about the shape of the request. 401 is about who sends
it: the credentials are missing, wrong or expired.

**401 or 403?** 401 means signing in could help. 403 means it won't. More in
[401 vs 403](/articles/401-vs-403).

**400 or 422?** Send 400 when the body can't be parsed, such as broken JSON.
Send 422 when it parses but a value is wrong, such as an end date before the
start date. Many APIs use 400 for both, which is fine if they do it everywhere.

**404 or 410?** Both say the page isn't there. 410 adds that it was removed on
purpose and won't come back.

**500, 502, 503 or 504?** 500 comes from the app itself. The other three
usually come from a proxy or load balancer in front of it: 502 when the app's
answer was broken or missing, 503 when nothing can take the request, 504 when
the app was too slow.

## Which status should my API send?

| Situation                        | Send                         |
| -------------------------------- | ---------------------------- |
| Read worked                      | 200                          |
| Created something                | 201, with `Location`         |
| Accepted for background work     | 202                          |
| Deleted, nothing to return       | 204                          |
| Invalid JSON or missing field    | 400                          |
| Valid JSON that fails validation | 422 (or 400)                 |
| Missing or expired token         | 401, with `WWW-Authenticate` |
| Valid token without permission   | 403                          |
| Unknown ID                       | 404                          |
| Duplicate or version conflict    | 409                          |
| Client over its rate limit       | 429, with `Retry-After`      |
| Unexpected error in your code    | 500                          |
| Temporarily down or overloaded   | 503, with `Retry-After`      |

Send the same status for the same situation everywhere in your API, and put a
stable error code in the body, so clients can branch on the code rather than
on the message. Don't answer 200 with an error inside the body: caches,
monitors and retry logic all read the status and will count it as a success.

## Which errors can a client retry?

Retry with exponential backoff only when the request is safe to repeat: a
`GET`, or a write with an idempotency key.

- **Usually worth retrying:** 408, 429 (after `Retry-After`), 502, 503 and 504. A 500 too, for an idempotent request, a few times at most.
- **Don't retry without changing something:** 400, 401 (refresh the token
  first), 403, 404, 409, 413 and 422. The same request will fail the same
  way.

gRPC has its own status codes and its own retry rules; see
[gRPC status codes mapped to HTTP](/articles/grpc-status-codes-http-mapping).

## What status codes do to your Google results

Google documents how its crawlers read each class:

| Your page returns | What Google does                                                                                          |
| ----------------- | --------------------------------------------------------------------------------------------------------- |
| 200               | Considers the content for indexing. If it looks like an error page, Search Console reports a soft 404     |
| 301 or 308        | Follows it, and takes it as a strong sign that the new URL should replace the old one                     |
| 302 or 307        | Follows it, but as a weak sign                                                                            |
| 404, 410, 403     | Removes the page from the index. All 4xx codes except 429 are treated the same                            |
| 429 or 5xx        | Crawls the site more slowly and keeps pages it knows for now. Pages that keep returning a 5xx are removed |

For planned maintenance that means 503, not 404 and not a 200 with a "back
soon" page.

## How to see a page's status code

In a browser, open the developer tools, choose the Network tab and reload. The
first row is the page itself, with its status next to it.

From a terminal, this prints only the number:

```sh
curl -s -o /dev/null -w '%{http_code}\n' https://example.com/
```

Add `-L` to follow redirects and see the last code. `curl -I` is shorter, but
it sends a `HEAD` request, and some apps answer that differently from the `GET`
a browser sends. If curl prints `000`, there was no HTTP response at all: see
the next section.

## Errors that aren't status codes

Some failures happen before any HTTP status exists: the connection is
refused, the TLS handshake fails, or the process dies. Browsers and runtimes
report those with their own codes.

| Error                              | Where you see it                  | Guide                                                                              |
| ---------------------------------- | --------------------------------- | ---------------------------------------------------------------------------------- |
| ERR_CONNECTION_REFUSED             | Chrome                            | [Nothing accepted the connection](/articles/err-connection-refused)                |
| ERR_CONNECTION_TIMED_OUT           | Chrome                            | [Nothing answered the connection](/articles/err-connection-timed-out)              |
| ERR_CONNECTION_RESET               | Chrome                            | [The connection was reset](/articles/err-connection-reset)                         |
| ERR_CONNECTION_CLOSED              | Chrome                            | [The connection was closed early](/articles/err-connection-closed)                 |
| ERR_EMPTY_RESPONSE                 | Chrome                            | [The server sent nothing back](/articles/err-empty-response)                       |
| ERR_NAME_NOT_RESOLVED              | Chrome                            | [The name didn't resolve](/articles/err-name-not-resolved)                         |
| DNS_PROBE_FINISHED_NXDOMAIN        | Chrome                            | [DNS says the name doesn't exist](/articles/dns-probe-finished-nxdomain)           |
| ERR_SSL_PROTOCOL_ERROR             | Chrome                            | [The HTTPS handshake broke](/articles/err-ssl-protocol-error)                      |
| ERR_SSL_VERSION_OR_CIPHER_MISMATCH | Chrome                            | [No TLS version or cipher in common](/articles/err-ssl-version-or-cipher-mismatch) |
| ERR_HTTP2_PROTOCOL_ERROR           | Chrome                            | [An HTTP/2 stream was reset](/articles/err-http2-protocol-error)                   |
| NET::ERR_CERT_COMMON_NAME_INVALID  | Chrome                            | [The certificate names another host](/articles/err-cert-common-name-invalid)       |
| NET::ERR_CERT_AUTHORITY_INVALID    | Chrome                            | [The certificate's signer isn't trusted](/articles/err-cert-authority-invalid)     |
| NET::ERR_CERT_DATE_INVALID         | Chrome                            | [Expired certificate, or a wrong clock](/articles/err-cert-date-invalid)           |
| Cloudflare error 1016              | Cloudflare error page             | [Cloudflare can't resolve the origin](/articles/cloudflare-error-1016)             |
| Cloudflare error 524               | Cloudflare error page             | [The origin took over 125 seconds](/articles/cloudflare-error-524)                 |
| ERR_TOO_MANY_REDIRECTS             | Chrome                            | [A redirect loop](/articles/err-too-many-redirects)                                |
| ECONNREFUSED                       | Node.js, Python, database clients | [Nothing listening at that address](/articles/econnrefused)                        |
| ECONNRESET, socket hang up         | Node.js, Python                   | [The connection closed mid-request](/articles/econnreset-socket-hang-up)           |
| ETIMEDOUT                          | Node.js                           | [Nothing answered the connection](/articles/etimedout)                             |
| getaddrinfo ENOTFOUND              | Node.js                           | [The hostname didn't resolve](/articles/getaddrinfo-enotfound)                     |
| context deadline exceeded          | Go programs and tools             | [A Go deadline ran out](/articles/context-deadline-exceeded)                       |
| ModuleNotFoundError                | Python                            | [The module isn't installed](/articles/modulenotfounderror-no-module-named)        |
| Exit code 137, OOMKilled           | Docker, Kubernetes, shells        | [Killed for using too much memory](/articles/exit-code-137-oomkilled)              |
| JavaScript heap out of memory      | Node.js                           | [V8 hit its heap limit](/articles/javascript-heap-out-of-memory)                   |
| No space left on device (ENOSPC)   | Any process writing files         | [A full disk, or no inodes left](/articles/no-space-left-on-device)                |

## Status codes on Gregale

Gregale (we make it) runs apps and APIs, and passes your app's status codes
through unchanged. Responses that Gregale sends itself, for an edge rule or a
failure to reach your app, carry a stable code in the body and in the
`X-Faas-Error-Code` header, such as 429 `rate_limited` or 403 `ip_denied`.
Gregale reports its own timeouts and failed connections as 503 rather than 502
or 504, so the body and request ID survive Cloudflare. The
[error reference](/docs/errors) and
[edge rules](/docs/edge-rules#responses-from-the-edge) list every code. To find
the logs behind one bad response, see
[find why one request failed](/articles/find-logs-for-one-failed-request).

Sources: the [IANA status code registry](https://www.iana.org/assignments/http-status-codes/http-status-codes.xhtml),
[RFC 9110](https://www.rfc-editor.org/rfc/rfc9110.html#name-status-codes),
[RFC 6585](https://www.rfc-editor.org/rfc/rfc6585.html),
[Google's crawler documentation](https://developers.google.com/search/docs/crawling-indexing/http-network-errors),
[Cloudflare's 5xx error reference](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-5xx-errors/),
[AWS's load balancer troubleshooting](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/load-balancer-troubleshooting.html),
[Anthropic's API errors](https://docs.claude.com/en/api/errors),
nginx's [source](https://github.com/nginx/nginx/blob/master/src/http/ngx_http_request.h)
and Laravel's [exception handler](https://github.com/laravel/framework/blob/12.x/src/Illuminate/Foundation/Exceptions/Handler.php),
checked on 24 December 2026.
