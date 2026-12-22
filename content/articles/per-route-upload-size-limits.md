Put the upload limit on the route, not across the whole API. On Gregale,
a `limit` edge rule can allow a 256 KiB batch import while rejecting an
avatar request over 64 KiB. A request over the active cap gets
[HTTP 413](/articles/413-request-entity-too-large) `request_too_large`. You can change the rule without a new deployment.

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

The example uses fixed-length binary bodies. The same 128 KiB file must get
413 on `/avatar` and 200 on `/import`. The receiving app returns the byte
count and SHA-256 so an empty response handler or a truncated body won't look
like a successful upload.

| Request body | Route     | Expected with the rules |
| ------------ | --------- | ----------------------- |
| 64 KiB       | `/avatar` | 200, exact bytes        |
| 128 KiB      | `/avatar` | 413                     |
| 128 KiB      | `/import` | 200, exact bytes        |
| 256 KiB + 1  | `/import` | 413                     |

To inspect a rejection yourself, use a synthetic file and curl:

```sh
curl -sS -i -H 'Content-Type: application/octet-stream' \
  --data-binary @synthetic.bin https://YOUR-APP.gregale.app/avatar
```

Inspect the response body as well as the status. The drill checks Gregale's
`request_too_large` problem and the app's own receipt separately. It also sends
oversized bodies before the rules are set, then checks that the same original
deployment is still at 100% afterward.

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
