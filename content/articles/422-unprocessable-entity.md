**A 422 Unprocessable Entity means the server could read the request but
the data in it fails validation**: a required field is missing, a value has
the wrong type, a number is out of range, an email isn't an email. The body
almost always says which field and why. Fix the request to match what the API
expects; sending it again unchanged fails the same way.

RFC 9110 now calls it **422 Unprocessable Content**: the server understands
the content type and the syntax is correct, but it can't process the
instructions in it. The older name, Unprocessable Entity, comes from WebDAV's
RFC 4918, and most frameworks still use it.

## 422 vs 400 vs 415

| Status                         | Meaning                                                 | Example                                        |
| ------------------------------ | ------------------------------------------------------- | ---------------------------------------------- |
| **400 Bad Request**            | The request is malformed or can't be parsed             | Invalid JSON, a header that's too long         |
| **415 Unsupported Media Type** | The server doesn't accept this `Content-Type`           | Form data sent to a JSON-only API              |
| **422 Unprocessable Content**  | The body parses, but its values fail the server's rules | `"quantity": "two"` where a number is required |

APIs differ here: many send [400](/articles/400-bad-request) for validation
failures too. Whichever an API uses, its body should name the field.

## Who sends 422

- **FastAPI** answers every request that fails its Pydantic validation with 422. The body has a `detail` list; in each item, `loc` names where the bad
  value is, such as `["body", "quantity"]` or `["query", "page"]`, and `msg`
  says what's wrong.
- **Laravel** answers a failed validation with 422 when the request expects
  JSON, with a `message` and an `errors` object keyed by field.

## Common causes in FastAPI

1. **A field is missing or misnamed.** `loc` is `["body", "user_id"]` and the
   client sent `userId`. Match the model's field names, or set an alias on
   the field.
2. **A value has the wrong type.** `"two"` for an `int`, a date in the wrong
   format, `null` for a field that isn't `Optional`.
3. **The body went to the wrong place.** A parameter typed as a Pydantic model
   is read from the JSON body; a plain `int` or `str` parameter is read from
   the query string. Sending `{"page": 2}` as JSON to a function that takes
   `page: int` fails with `loc` `["query", "page"]`.
4. **Form data sent where JSON is expected**, or JSON sent with another
   `Content-Type`, such as `text/plain`.

To see every failing request in your logs, add a handler for
`RequestValidationError` that logs `exc.errors()` and returns FastAPI's
default response:

```python
from fastapi import FastAPI, Request
from fastapi.exception_handlers import request_validation_exception_handler
from fastapi.exceptions import RequestValidationError

app = FastAPI()

@app.exception_handler(RequestValidationError)
async def log_validation_error(request: Request, exc: RequestValidationError):
    print(f"422 on {request.method} {request.url.path}: {exc.errors()}")
    return await request_validation_exception_handler(request, exc)
```

## Find the cause

1. **Read the body.** It names the field. A client library that logs only
   "422 Unprocessable Entity" hides the useful part: log the body.
2. **Compare the request with the API's schema.** FastAPI serves it at
   `/openapi.json`, with interactive docs at `/docs`.
3. **Don't retry.** A 422 needs a different request, not a later one.

## 422s on Gregale

Gregale passes your app's 422 responses through unchanged. A
[`validate` edge rule](/docs/edge-rules#validate) can also refuse invalid
requests before they reach your app: it checks the body, path, query and
headers against a JSON Schema and, in `block` mode, answers 422
`request_validation_failed` with each error listed. Start in `observe` mode to
count what would fail on live traffic, then `warn`, then `block`; see
[validate API requests with JSON Schema at the edge](/articles/validate-api-requests-with-json-schema-at-the-edge).

Gregale's own API uses 422 for requests it understands but can't apply, such
as `idempotency_key_reused`, when an `Idempotency-Key` was already used for a
different request in the last 24 hours. Each code is in
[Gregale's error reference](/docs/errors).

For every status code and when to send it, see the
[HTTP status codes reference](/articles/http-status-codes).

Sources: [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110.html#name-422-unprocessable-content),
[RFC 4918](https://www.rfc-editor.org/rfc/rfc4918.html#section-11.2),
[FastAPI's error handling guide](https://fastapi.tiangolo.com/tutorial/handling-errors/)
and [Laravel's validation documentation](https://laravel.com/docs/12.x/validation#validation-error-response-format),
checked on 8 December 2026.
