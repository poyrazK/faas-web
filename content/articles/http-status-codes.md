**An HTTP status code is the three-digit number at the start of every HTTP
response that says how the request went.** The first digit gives the class:
2xx means it worked, 3xx means look elsewhere, 4xx means the request has a
problem the client must fix, and 5xx means the server failed. This page lists
the codes you will meet in web apps and APIs, what each one means, and links
to a fix guide for the common errors.

The codes are defined in RFC 9110, the HTTP semantics standard, with a few
added by other RFCs, such as 429 in RFC 6585.

## The five classes

| Class   | Meaning                                   | Example                                                                                   |
| ------- | ----------------------------------------- | ----------------------------------------------------------------------------------------- |
| **1xx** | Informational: the request continues      | 101 Switching Protocols, which opens a [WebSocket](/articles/websocket-connection-failed) |
| **2xx** | Success                                   | 200 OK                                                                                    |
| **3xx** | Redirection: the client must go elsewhere | 301 Moved Permanently                                                                     |
| **4xx** | Client error: fix the request             | 404 Not Found                                                                             |
| **5xx** | Server error: the server failed           | 500 Internal Server Error                                                                 |

## 2xx success

| Code | Name       | When it's used                                       |
| ---- | ---------- | ---------------------------------------------------- |
| 200  | OK         | The request worked and the body has the result       |
| 201  | Created    | A new resource was created; `Location` points to it  |
| 202  | Accepted   | The request was accepted and will be processed later |
| 204  | No Content | It worked and there's no body, common for `DELETE`   |

## 3xx redirection

| Code | Name               | When it's used                                              |
| ---- | ------------------ | ----------------------------------------------------------- |
| 301  | Moved Permanently  | The URL moved for good; browsers may change `POST` to `GET` |
| 302  | Found              | A temporary redirect; browsers may change `POST` to `GET`   |
| 304  | Not Modified       | The cached copy is still current; no body is sent           |
| 307  | Temporary Redirect | Like 302, but the method and body must stay the same        |
| 308  | Permanent Redirect | Like 301, but the method and body must stay the same        |

## 4xx client errors

| Code | Name                   | What it means                                                         | Fix guide                                                              |
| ---- | ---------------------- | --------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| 400  | Bad Request            | The request is malformed: invalid JSON, a missing field, a bad header | [400 Bad Request](/articles/400-bad-request)                           |
| 401  | Unauthorized           | No valid credentials; sign in or refresh the token                    | [401 vs 403](/articles/401-vs-403)                                     |
| 403  | Forbidden              | Refused: no permission, or blocked by a rule                          | [403 Forbidden](/articles/403-forbidden)                               |
| 404  | Not Found              | Nothing at this URL, or the server hides it                           | [404 Not Found](/articles/404-not-found)                               |
| 405  | Method Not Allowed     | The URL exists but not for this method; `Allow` lists the valid ones  | [405 Method Not Allowed](/articles/405-method-not-allowed)             |
| 408  | Request Timeout        | The client took too long to send the request                          |                                                                        |
| 409  | Conflict               | The request conflicts with the current state, such as a duplicate     |                                                                        |
| 410  | Gone                   | It existed and was removed for good                                   |                                                                        |
| 413  | Content Too Large      | The body is bigger than a server on the way accepts                   | [413 Request Entity Too Large](/articles/413-request-entity-too-large) |
| 415  | Unsupported Media Type | The server doesn't accept this `Content-Type`                         | [415 Unsupported Media Type](/articles/415-unsupported-media-type)     |
| 421  | Misdirected Request    | The connection reached a server that won't answer for this host       | [421 Misdirected Request](/articles/421-misdirected-request)           |
| 422  | Unprocessable Content  | Well-formed, but fails validation                                     | [422 Unprocessable Entity](/articles/422-unprocessable-entity)         |
| 429  | Too Many Requests      | Rate limited; wait for `Retry-After`                                  | [429 Too Many Requests](/articles/429-too-many-requests)               |

## 5xx server errors

| Code | Name                  | What it means                                | Fix guide                                                        |
| ---- | --------------------- | -------------------------------------------- | ---------------------------------------------------------------- |
| 500  | Internal Server Error | The app hit an error it didn't handle        | [500 Internal Server Error](/articles/500-internal-server-error) |
| 501  | Not Implemented       | The server doesn't support the method at all |                                                                  |
| 502  | Bad Gateway           | A proxy got no valid response from the app   | [502 Bad Gateway](/articles/502-bad-gateway)                     |
| 503  | Service Unavailable   | The server can't take requests right now     | [503 Service Unavailable](/articles/503-service-unavailable)     |
| 504  | Gateway Timeout       | A proxy gave up waiting for the app          | [504 Gateway Timeout](/articles/504-gateway-timeout)             |

## Codes that aren't in the standard

Some services add their own codes. Cloudflare uses 520 to 526 for problems
between Cloudflare and your server, such as 521 when your server refused the
connection, 522 when the connection timed out and 524 when your server took
too long to answer. nginx logs 499 when the client closed the connection
before nginx answered, and never sends it to the client.

| Code | Name                  | Sent by    | Fix guide                                                        |
| ---- | --------------------- | ---------- | ---------------------------------------------------------------- |
| 499  | Client Closed Request | nginx logs | [499 Client Closed Request](/articles/499-client-closed-request) |
| 520  | Unknown error         | Cloudflare | [Cloudflare error 520](/articles/cloudflare-error-520)           |
| 521  | Web server is down    | Cloudflare | [Cloudflare error 521](/articles/cloudflare-error-521)           |
| 522  | Connection timed out  | Cloudflare | [Cloudflare error 522](/articles/cloudflare-error-522)           |
| 524  | A timeout occurred    | Cloudflare | [504 and 524](/articles/504-gateway-timeout)                     |

See the [n8n 524 guide](/articles/fix-n8n-cloud-webhook-timeout-524) for long
requests behind Cloudflare.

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
on the message.

## Which errors can a client retry?

Retry with exponential backoff only when the request is safe to repeat: a
`GET`, or a write with an idempotency key.

- **Usually worth retrying:** 408, 429 (after `Retry-After`), 502, 503 and 504. A 500 too, for an idempotent request, a few times at most.
- **Don't retry without changing something:** 400, 401 (refresh the token
  first), 403, 404, 409, 413 and 422. The same request will fail the same
  way.

gRPC has its own status codes and its own retry rules; see
[gRPC status codes mapped to HTTP](/articles/grpc-status-codes-http-mapping).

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

Gregale passes your app's status codes through unchanged. Responses that
Gregale sends itself, for an edge rule or a failure to reach your app, carry a
stable code in the body and in the `X-Faas-Error-Code` header, such as 429
`rate_limited` or 403 `ip_denied`. Gregale reports its own timeouts and failed
connections as 503 rather than 502 or 504, so the body and request ID survive
Cloudflare. The [error reference](/docs/errors) and [edge rules](/docs/edge-rules#responses-from-the-edge)
list every code.

Sources: [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110.html#name-status-codes),
[RFC 6585](https://www.rfc-editor.org/rfc/rfc6585.html),
[Cloudflare's 5xx error reference](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-5xx-errors/),
nginx's [source](https://github.com/nginx/nginx/blob/master/src/http/ngx_http_request.h)
and the [IANA status code registry](https://www.iana.org/assignments/http-status-codes/http-status-codes.xhtml),
checked on 8 December 2026.
