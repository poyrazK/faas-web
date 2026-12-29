**Start validating API requests at the edge in observe mode, then warn, then block.** Gregale lets you try a JSON Schema on a single route before it starts rejecting existing clients. A schema-valid request still goes to the application; an invalid one in block mode gets a 422 with validation details. One thing is enforced in every mode: a request whose content type isn't on the rule's list gets an HTTP 415, even in observe mode.

| Mode      | What a client sending an invalid JSON body sees                                 | When to use it                                                         |
| --------- | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `observe` | The request still goes to the app. Gregale counts the validation failure.       | Check how current clients behave before enforcing a contract.          |
| `warn`    | The request still goes to the app, and the response has `X-Validation-Warning`. | Give clients a way to spot calls that will fail after rollout.         |
| `block`   | The gateway answers HTTP 422 `request_validation_failed`.                       | Enforce the contract after reviewing and correcting incoming requests. |

## Put one schema on one route

Our synthetic `POST /api/quotes` accepts a JSON object containing a positive integer quantity. It does not create records, make a real quote, or charge anyone.

```json
{
  "type": "object",
  "properties": { "quantity": { "type": "integer", "minimum": 1 } },
  "required": ["quantity"],
  "additionalProperties": false
}
```

Save it as `quote.schema.json` and create a [validate rule](/docs/edge-rules#validate) for that path and method:

```bash
gregale edge rule create --app my-api --kind validate \
  --match-host @app --match-path /api/quotes --match-method POST \
  --validate-schema @quote.schema.json --validate-content-type application/json \
  --validate-mode observe
```

Start with one narrow route instead of applying one schema across an entire API.

## Nineteen request bodies, three modes

On December 29, 2026 we put the same schema on three routes of one app, one for each mode, and sent every body to all three. The schema also had an optional `note` of at most 20 characters.

| Body or content type                                 | `observe` | `warn`             | `block` |
| ---------------------------------------------------- | --------- | ------------------ | ------- |
| `{"quantity":2}`                                     | 200       | 200                | 200     |
| `{"quantity":2.0}`                                   | 200       | 200                | 200     |
| `application/json; charset=utf-8`                    | 200       | 200                | 200     |
| `"two"`, `"2"`, `0` or `null` as the quantity        | 200       | 200 with a warning | 422     |
| Quantity missing, or a field the schema doesn't list | 200       | 200 with a warning | 422     |
| The same field twice, `{"quantity":2,"quantity":-5}` | 200       | 200 with a warning | 422     |
| An array, an empty body or broken JSON               | 200       | 200 with a warning | 422     |
| Correct JSON that starts with a byte order mark      | 200       | 200 with a warning | 422     |
| `text/plain`, a form post or no content type         | **415**   | **415**            | 415     |
| `application/vnd.api+json`                           | **415**   | **415**            | 415     |

What to take from it:

- **Observe mode still refuses content types.** Small scripts often post JSON without a type, or as `text/plain`, and they would get a 415 from the first minute. To change nothing at all, create the rule with `--mode log`. Ours let the same `text/plain` request through and only counted it. Then list every type you accept, one `--validate-content-type` for each.
- **`2.0` counts as an integer** in JSON Schema, and the app receives it exactly as it was sent.
- **A file saved by some Windows editors fails.** They add an invisible byte order mark in front of the JSON.
- **The answer names one problem at a time.** A body with two wrong fields listed only the first one. A client that fixes it may get a second 422.

A refused body gets an answer like this one. `field` is where the problem is, and `got` says what was wrong with it:

```json
{
  "title": "Invalid request",
  "status": 422,
  "code": "request_validation_failed",
  "errors": [{ "field": "/quantity", "expected": "type", "got": "got string, want integer" }]
}
```

Count what a rule would have refused before you switch it on:

```bash
gregale edge rule summary --app my-api --range 24h
```

Ours answered `12 block, 12 observe, 12 warn` for the first 57 requests: the twelve bad bodies, once for each mode. The 415 answers aren't part of that count.

**A refused request doesn't wake the app.** We sent 20 bad or oversized requests to an app that was asleep. It stayed asleep and was billed for 0 seconds. Ten good requests to the same app came to 17 billed seconds. So on an app that scales to zero, block mode also keeps junk traffic off the bill.

## See what changes before you enforce it

[Download the stateless Python starter](/examples/edge-json-validation.zip). Use Bash, curl, jq, OpenSSL, Python 3, and the [Gregale CLI](/docs/install). In a disposable workspace, export a `GREGALE_TOKEN` with permission to create, deploy and delete the test app and manage its edge rules, then run this from the extracted directory:

```bash
bash run-demo.sh
```

The starter deploys one public synthetic echo app, creates an observe rule, and sends `{"quantity":"two"}`. It then changes the same rule to warn and to block, keeping the same route and schema. In observe and warn, the response identifies the app and echoes what reached it. In block, the gateway should return `request_validation_failed` and an error for the failed field instead of the app's response. The final `{"quantity":2}` request must still get an app-owned 200. Cleanup attempts to remove only the disposable app whose ID the script verified.

The [rule-write API](/docs/edge-rules#changing-rules) waits for serving gateways to adopt a change before it returns success. On a real API, review actual requests in observe mode, notify clients if you control them, and confirm valid clients still work before switching to block. If you need to stop rejecting a legitimate body, change that rule back to warn while you fix the schema or client.

## How other platforms compare

| Platform                 | Checking a request body against a schema at the gateway                                                                                                                                                                                                                                                                                |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Gregale**              | A `validate` edge rule checks one route's JSON body against a JSON Schema in `observe`, `warn` or `block` mode; `block` answers `422 request_validation_failed`                                                                                                                                                                        |
| **Cloudflare**           | Schema Validation checks requests against an uploaded OpenAPI schema as a detection that doesn't block until you enforce it with a custom rule; it needs the API Security entitlement, or an invitation to the closed beta for Enterprise customers without it, and inspects bodies up to a plan-specific size (128 KiB on Enterprise) |
| **AWS API Gateway**      | REST APIs can validate a body against the method's JSON schema model, answer `400` on failure and log the result to CloudWatch; a content type with no model isn't validated, and HTTP APIs don't validate requests                                                                                                                    |
| **Azure API Management** | The `validate-content` policy, in every tier, checks JSON, XML or SOAP content against a schema and can block (`prevent`), only log (`detect`) or ignore failures                                                                                                                                                                      |
| **Kong**                 | The Request Validator plugin, Enterprise only, checks bodies against Kong's own schema format or JSON Schema Draft 4 and answers `400` by default; from version 3.16 it can run in log-only mode                                                                                                                                       |

Checked against each vendor's public documentation on December 4, 2026:
[Cloudflare Schema Validation](https://developers.cloudflare.com/api-shield/security/schema-validation/),
[API Gateway request validation](https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-method-request-validation.html),
[API Gateway HTTP and REST APIs compared](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-vs-rest.html),
[Azure API Management validate-content](https://learn.microsoft.com/en-us/azure/api-management/validate-content-policy),
[Kong Request Validator plugin](https://developer.konghq.com/plugins/request-validator/).
Gregale: [Validate rules](/docs/edge-rules#validate).

## Keep business validation in the app

JSON Schema checks the shape of the request, not whether the caller can access an order, whether stock is available, or whether a price is up to date. Keep those checks and any non-edge entry points protected in the application. This guide is about runtime request validation, not checking whether a new OpenAPI document breaks existing clients; see [Gregale's OpenAPI deploy gate](/articles/openapi-breaking-change-deploy-gate) for that.

See also [edge rules and trace testing](/articles/edge-rules-rate-limiting-trace-testing) and the [edge rules API](/docs/api/edge-rules).
