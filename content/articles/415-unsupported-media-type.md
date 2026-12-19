**A 415 Unsupported Media Type means the server refused the request body
because of its format: the `Content-Type` header names a type the endpoint
doesn't accept, or the `Content-Encoding` or character set is one it can't
decode.** The most common case is a JSON API receiving a request without
`Content-Type: application/json`, often because `curl -d` or a form sent
`application/x-www-form-urlencoded` instead. Send the header the endpoint
expects and the same body usually works.

```bash
curl -X POST https://api.example.com/users \
  -H "Content-Type: application/json" \
  -d '{"name":"ada"}'
```

RFC 9110 defines 415 for content in a format the target resource doesn't
support. It says the problem might be the media type, the content encoding,
or the data itself, and that a server can name what it does accept with an
`Accept` or `Accept-Encoding` header on the response.

## What we saw

We sent `POST /users` with the body `{"name":"ada"}` to Flask 3.1.3
(Werkzeug 3.1.9), FastAPI 0.168.3 and Express 5.3.0 with `express.json()`
(body-parser 2.4.0), each reading the body as JSON, on 19 December 2026:

| Request                                                            | Flask   | FastAPI | Express                         |
| ------------------------------------------------------------------ | ------- | ------- | ------------------------------- |
| `Content-Type: application/json`                                   | 200     | 200     | 200                             |
| `Content-Type: text/plain`                                         | **415** | 422     | 200, handler got no body        |
| `curl -d` with no `-H` (sends `application/x-www-form-urlencoded`) | **415** | 422     | 200, handler got no body        |
| `application/json; charset=latin1`                                 | 200     | 200     | **415**, `charset.unsupported`  |
| `Content-Encoding: compress`                                       | —       | —       | **415**, `encoding.unsupported` |
| `Content-Encoding: br` on an uncompressed body                     | 200     | 200     | 400, `Decompression failed`     |
| A real gzip body with `Content-Encoding: gzip`                     | 400     | —       | 200                             |

Three frameworks, three answers to the same mistake:

- **Flask** returns 415 with the message "Did not attempt to load JSON data
  because the request Content-Type was not 'application/json'." The body is
  an HTML page, so a client that parses every response as JSON fails with
  [Unexpected token in JSON at position 0](/articles/unexpected-token-in-json-at-position-0)
  instead. Werkzeug raised 400 here before version 2.3.
- **FastAPI** returns 422 with `model_attributes_type`, "Input should be a
  valid dictionary or object to extract fields from". The response describes
  the body as invalid, not the header as wrong.
- **Express** doesn't reject it at all. `express.json()` only parses bodies
  whose type matches, so the handler runs with no data. It sends 415 only for
  a charset or content encoding it can't decode.

## Common causes

### 1. The client didn't send Content-Type: application/json

`curl -d` defaults to `application/x-www-form-urlencoded`. `fetch()` with a
string body sends `text/plain;charset=UTF-8`. HTTP libraries that take a
`data` argument usually form-encode it; use their JSON option instead, such
as `json=` in Python's `requests` or `--json` in curl 7.82 and later.

### 2. Multipart without a boundary

A `multipart/form-data` body needs a `boundary` parameter in the header so
the server can split the parts. Code that sets the header by hand while
sending `FormData` replaces the header the client would have generated,
boundary included. In our Flask test, `curl -F` uploaded the file, while the
same request with a hand-set `Content-Type: multipart/form-data` and no
boundary returned 200 with no files at all. Some servers answer that with 400
or 415; Flask passed it through empty. Let the client set the header for
`FormData`.

### 3. The charset or encoding isn't supported

body-parser, behind `express.json()`, accepts JSON only in a Unicode
encoding such as UTF-8, so `charset=latin1` got 415 `charset.unsupported`. It decompresses
`gzip`, `deflate` and `br` bodies and answers 415 `encoding.unsupported` for
other content encodings. Frameworks that don't decompress, like Flask in our
test, try to parse compressed bytes as JSON and answer 400 instead.

### 4. The endpoint expects a different format

An upload endpoint that accepts images refuses a PDF; an XML API refuses
JSON. Read the endpoint's documentation or its `Accept` response header.
Endpoints sometimes refuse a type deliberately, as with file types a browser
would run as a page.

## 415 vs 400 vs 422

| Status                                                          | Use it when                                           | Example                                |
| --------------------------------------------------------------- | ----------------------------------------------------- | -------------------------------------- |
| [400 Bad Request](/articles/400-bad-request)                    | The body is in an accepted format but malformed       | Invalid JSON                           |
| **415 Unsupported Media Type**                                  | The body's format, charset or encoding isn't accepted | Form data sent to a JSON-only endpoint |
| [422 Unprocessable Content](/articles/422-unprocessable-entity) | The body parses but its values fail validation        | `"quantity": "two"`                    |

If you write the API, answer wrong formats with 415, as Flask does, and say
which types you accept. A client that gets 422 for a missing header goes
looking for a field error that isn't there.

## On Gregale

A `validate` [edge rule](/docs/edge-request-validation) checks request
bodies against JSON Schema before they reach your app, on every plan. It
also lists the content types the route accepts:

```sh
gregale edge rule create --app my-api --kind validate \
  --match-host @app --match-path /users --match-method POST \
  --validate-schema @user.schema.json --validate-content-type application/json
```

A request whose `Content-Type` isn't in the list gets 415 with the code
`unsupported_media_type`, and a body that fails the schema gets 422
`request_validation_failed`, so clients get the 415-or-422 split above
whatever framework the app uses. Start the rule in `--validate-mode observe`
and review failures with `gregale edge rule summary --app my-api --range 24h`
before switching to `block`.

[Upload routes](/docs/object-storage-upload-routes) refuse HTML, SVG, XML,
XSL and JavaScript files unless the route lists their exact type, and a
route that writes to a public bucket can't list them; such uploads answer 415. A file in those formats would otherwise be served as a page on your
app's hostname.

Related: [400 Bad Request](/articles/400-bad-request),
[422 Unprocessable Entity](/articles/422-unprocessable-entity),
[validate API requests with JSON Schema at the edge](/articles/validate-api-requests-with-json-schema-at-the-edge) and
[HTTP status codes](/articles/http-status-codes).

Sources: [RFC 9110 §15.5.16](https://www.rfc-editor.org/rfc/rfc9110#section-15.5.16),
Werkzeug's [request wrappers](https://werkzeug.palletsprojects.com/en/stable/wrappers/)
and body-parser's [README](https://github.com/expressjs/body-parser),
checked 19 December 2026. Responses reproduced locally with Flask 3.1.3,
FastAPI 0.168.3, Express 5.3.0 and curl 8.7.1.
