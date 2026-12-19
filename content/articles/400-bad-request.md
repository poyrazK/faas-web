**A 400 Bad Request means the server won't process the request because
something in it is wrong**: invalid JSON, a missing or malformed header, a
cookie that's too big, a URL with a bad encoding. Unlike a 5xx, the fault is
in the request, so sending the same request again fails the same way. To fix
it, find which layer sent the 400, read what it says is wrong, and change the
request.

RFC 9110, the HTTP standard, defines 400 as a request the server can't or
won't process because of what it sees as a client error, such as malformed
syntax, invalid message framing or deceptive request routing.

## 400 vs 413 vs 415 vs 422

| Status                         | Meaning                                                 |
| ------------------------------ | ------------------------------------------------------- |
| **400 Bad Request**            | The request is malformed or breaks a rule of the server |
| **413 Content Too Large**      | The body is bigger than a server on the way accepts     |
| **415 Unsupported Media Type** | The server doesn't accept this `Content-Type`           |
| **422 Unprocessable Content**  | The body parses, but its values fail validation         |

Many APIs send 400 for every bad request, including validation failures; some
keep 400 for a body they can't parse and send
[422](/articles/422-unprocessable-entity) for one that parses but is invalid.

## Common causes

### 1. Invalid JSON or the wrong Content-Type

A trailing comma, single quotes or an unescaped character makes the body
invalid JSON. In Express, `express.json()` answers such a body with 400 and
the error type `entity.parse.failed`. Check the body with a JSON validator and
send the header that matches it:

```sh
curl -i https://api.example.com/orders \
  -H 'Content-Type: application/json' \
  --data '{"item": "book", "quantity": 2}'
```

A shell can also break the body: in a double-quoted string, `$` and `!` are
expanded before curl sees them. Single quotes, or `--data @body.json`, send it
as written.

### 2. A header or cookie that's too large

nginx reads each request header into a buffer of 8 KB by default
(`large_client_header_buffers 4 8k`). A longer header gets ["400 Request Header
Or Cookie Too Large"](/articles/request-header-or-cookie-too-large). The usual culprit is a cookie that grew, or many cookies
on one domain. As a visitor, clear the site's cookies. As the site owner, keep
cookies small, or raise the buffer size:

```nginx
large_client_header_buffers 4 16k;
```

### 3. Plain HTTP sent to an HTTPS port

nginx answers "400 Bad Request: The plain HTTP request was sent to HTTPS
port" when a client speaks plain HTTP to a port that expects TLS, such as
`http://example.com:443`. Use `https://`, or check that a proxy in front
connects to the right port with the right scheme.

### 4. A Host header the app doesn't allow

Django checks the `Host` header against `ALLOWED_HOSTS`. A host that isn't in
the list raises `SuspiciousOperation`, which Django turns into a 400, shown as
"Bad Request (400)" when `DEBUG` is off. Add the domain, including any custom
domain, to `ALLOWED_HOSTS`. Other frameworks have similar host checks.

### 5. An OAuth token request that's refused

OAuth 2.0 token endpoints answer most failures with 400 and an `error` field,
as RFC 6749 defines: `invalid_grant` for an expired or reused authorization
code or refresh token, `invalid_request` for a missing parameter,
`unsupported_grant_type` for a wrong grant. The `error` value says which; for
`invalid_grant`, start the sign-in again.

### 6. A malformed URL

A space or another character that should be percent-encoded, a `%` not
followed by two hex digits, or a URL longer than the server accepts can get a
400 (nginx sends 414 for a request line that's too long). Encode query values
with your language's URL encoder rather than by hand.

## Find the cause

1. **Read the response body.** An API usually names the field or the rule
   that failed. A bare HTML page with a server name, such as nginx, means a
   server in front of the app refused it.
2. **Compare with a request that works.** Send it with `curl -v` and change one
   thing at a time: the body, the `Content-Type`, the cookies, the host.
3. **Check the server's logs.** Look up the request in the access log, then in
   the app's log for the validation error.

A client shouldn't retry a 400 unchanged. If a client library logs only "Bad
Request", log the response body too: the reason is usually there.

## 400s on Gregale

Gregale passes your app's 400 responses through unchanged. Responses Gregale
sends itself carry a stable code in the body and in the `X-Faas-Error-Code`
header, so a 400 without that header came from your app, and `gregale logs`
shows what your app logged for it.

To refuse bad JSON bodies before they reach your app, a
[`validate` edge rule](/docs/edge-rules#validate) checks the body, path,
query and headers against a JSON Schema. In `block` mode it answers 422
`request_validation_failed` with each error listed, and 415 for a
`Content-Type` it doesn't accept; `observe` and `warn` modes let you test a
schema on live traffic first. See
[validate API requests with JSON Schema at the edge](/articles/validate-api-requests-with-json-schema-at-the-edge).
Gregale's own API names the failing field in the body of its 400s, as listed
in [Gregale's error reference](/docs/errors).

For every status code and when to send it, see the
[HTTP status codes reference](/articles/http-status-codes).

Sources: [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110.html#name-400-bad-request),
[RFC 6749](https://www.rfc-editor.org/rfc/rfc6749.html#section-5.2),
[nginx's core module documentation](https://nginx.org/en/docs/http/ngx_http_core_module.html#large_client_header_buffers),
nginx's [special response pages](https://github.com/nginx/nginx/blob/master/src/http/ngx_http_special_response.c),
[body-parser's README](https://github.com/expressjs/body-parser#errors) and
[Django's exception reference](https://docs.djangoproject.com/en/stable/ref/exceptions/),
checked on 8 December 2026.
