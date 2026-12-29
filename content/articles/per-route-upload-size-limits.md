**Put the upload limit on the route, not across the whole API.** On Gregale, a `limit` edge rule
can allow a 256 KiB batch import while rejecting an avatar request over 64 KiB. A request over the
active cap gets [HTTP 413](/articles/413-request-entity-too-large) `request_too_large` and never
reaches your code. You can change the rule without a new deployment. The limit is exact to the byte,
but it has four gaps that surprise people: other methods, compressed bodies, multipart forms and
overlapping rules. [We tested each one](#where-a-size-limit-leaks).

[Download the runnable example](/examples/route-upload-limits.zip).
It uses two routes on the same disposable app. It doesn't store the uploads.

## 1. Give each endpoint its own limit

These rules apply only to POST requests. Use exact paths so another API route
doesn't inherit a limit you didn't intend.

```sh
gregale edge rule create --app my-api --kind limit --match-host @app \
  --match-path /avatar --match-method POST --limit-max-body-bytes 65536

gregale edge rule create --app my-api --kind limit --match-host @app \
  --match-path /import --match-method POST --limit-max-body-bytes 262144
```

The values are in bytes, and the cap applies to the **whole request body**.
A 64 KiB file inside multipart form data can exceed a 64 KiB body limit because
the form adds bytes. If you use multipart, leave overhead in the edge limit and
keep a separate file size check in the app.

These commands set the buffered-body cap. If the app uses streaming, check
the [streaming body setting and platform limits](/docs/edge-rules#limit) as
well. A reverse proxy or framework with a lower limit can still reject the
request earlier. A Gregale rule doesn't raise those limits.

## 2. Test the same bytes on both routes

Send the same file to both routes. It has to pass on one and fail on the other. This is what a live
app answered on December 29, 2026:

| Request body            | Route     | Answer                 |
| ----------------------- | --------- | ---------------------- |
| 65,536 bytes (64 KiB)   | `/avatar` | 200, every byte intact |
| 65,537 bytes            | `/avatar` | 413                    |
| 131,072 bytes (128 KiB) | `/avatar` | 413                    |
| 131,072 bytes           | `/import` | 200, every byte intact |
| 262,144 bytes (256 KiB) | `/import` | 200, every byte intact |
| 262,145 bytes           | `/import` | 413                    |

The app returned the byte count and a SHA-256 of what it got, so an empty handler or a cut-off body
couldn't look like a success. To try it yourself, use a file you made up:

```sh
head -c 131072 /dev/urandom > synthetic.bin
curl -sS -i -H 'Content-Type: application/octet-stream' \
  --data-binary @synthetic.bin https://YOUR-APP.gregale.app/avatar
```

Read the body too, not only the status. It names the limit and the size it saw:

```json
{
  "title": "Request body too large",
  "status": 413,
  "code": "request_too_large",
  "limit": 65536,
  "observed": 65537
}
```

## Where a size limit leaks

We then tried to get past the 64 KiB rule on `/avatar`, or to trip over it by accident:

| What we sent                                        | Answer                       |
| --------------------------------------------------- | ---------------------------- |
| A file of exactly 64 KiB in a multipart form        | 413: the form made it 65,746 |
| 128 KiB with `PUT` instead of `POST`                | **200**                      |
| 1 MiB of zeros, compressed with gzip to 1,051 bytes | **200**                      |
| 128 KiB in chunks, without a `Content-Length`       | 413                          |
| 128 KiB to `/avatar/`, with a slash at the end      | 413                          |

- **List every method.** A rule for `POST` says nothing about `PUT` or `PATCH`. Repeat
  `--match-method`, or leave it out to cover all of them.
- **The limit counts bytes on the wire.** Our app received 1,051 bytes, and unpacking them would give
  1 MiB. If your framework unpacks request bodies, set a limit on the unpacked size there.
- **Leave room for the form.** Ours added 210 bytes for one file with a short name. Allow a few
  kilobytes more than the largest file, and check the file's own size in the app.

### When two rules match the same path

We put 64 KiB on `/wide/**` and 256 KiB on `/wide/import`, both with the default priority. A 128 KiB
request to `/wide/import` got a 413: the wide rule decided. With priorities it worked. The lower
number wins:

```sh
gregale edge rule create --app my-api --kind limit --match-host @app \
  --match-path '/api/**' --match-method POST --limit-max-body-bytes 65536 --priority 200

gregale edge rule create --app my-api --kind limit --match-host @app \
  --match-path /api/import --match-method POST --limit-max-body-bytes 262144 --priority 10
```

### A refused upload doesn't wake the app

We sent 20 requests that were too large, or that broke a schema rule, to an app that was asleep. The
edge refused all 20, the app stayed asleep, and it was billed for 0 seconds. Ten normal requests to
the same app came to 17 billed seconds. A script that posts huge files at your API can't run up the
app's compute time that way.

### A 413 doesn't save the sender any time

We posted 25 MiB to the 256 KiB route. The refusal came after 22 seconds, when our connection had
sent the whole file. So check the size in the browser as well, before the upload starts. That check
is for the user's comfort. The rule is the one that protects the app.

## 3. Run the drill on a disposable app

Install the [Gregale CLI](/docs/install), Bash, curl, jq and OpenSSL. Export a
test workspace key as `GREGALE_TOKEN`, extract the download and run
`bash run-demo.sh`. It reserves one new public app with synthetic responses
and verifies its removal on exit. It doesn't change a custom domain or
register an external service.

## How other platforms compare

| Platform                          | Request body size limits                                                                                                                                                                                                                    |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Gregale**                       | A `limit` edge rule sets a body cap for each route; a larger request gets `413 request_too_large`, and the rule can change without a new deployment                                                                                         |
| **Cloudflare**                    | The request body limit for a Worker on your domain follows the domain's plan: 100 MB on Free and Pro, 200 MB on Business, and up to 5 GB on Enterprise; a larger request gets `413`                                                         |
| **Vercel**                        | Function request bodies are limited to 4.5 MB; a 20 MiB limit is in public beta for Node.js, Python and Bun functions with fluid compute and Performance memory (Pro and Enterprise), turned on with an environment variable and a redeploy |
| **AWS API Gateway**               | Payloads are capped at 10 MB for REST and HTTP APIs, and the quota can't be raised                                                                                                                                                          |
| **AWS Application Load Balancer** | A request body sent to a Lambda function target is limited to 1 MB                                                                                                                                                                          |
| **Netlify**                       | Buffered function requests and responses are capped at 6 MB, about 4.5 MB for binary data because it is Base64-encoded, and the limit can't be configured                                                                                   |

Checked against each vendor's public documentation on December 4, 2026:
[Cloudflare Workers limits](https://developers.cloudflare.com/workers/platform/limits/),
[Vercel Functions limits](https://vercel.com/docs/functions/limitations),
[API Gateway REST API quotas](https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-execution-service-limits-table.html),
[API Gateway HTTP API quotas](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-quotas.html),
[Lambda functions as load balancer targets](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/lambda-functions.html),
[Netlify Functions configuration](https://docs.netlify.com/build/functions/configuration/).
Gregale: [Limit rules](/docs/edge-rules#limit).

If your intended uploads exceed the request limits of your full path, use
[direct uploads to private storage](/articles/direct-browser-uploads-resumable-multipart-storage)
rather than trying to make an application endpoint accept an arbitrarily
large body. Keep content and authorization checks in the app or upload flow;
a size limit doesn't validate a file.

On Google Cloud, [Cloud Run's own limit is 32 MiB a
request](/articles/cloud-run-max-request-size).
