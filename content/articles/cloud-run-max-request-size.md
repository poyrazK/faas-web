**Cloud Run accepts HTTP/1 requests up to 32 MiB. Anything larger is refused
before your code runs, usually with a 413. With HTTP/2 all the way to your
container there is no such limit. For uploads from browsers, send the file straight
to Cloud Storage with a signed URL instead of through your service.**

| Path of the request               | Limit                            |
| --------------------------------- | -------------------------------- |
| Cloud Run, HTTP/1                 | 32 MiB per request               |
| Cloud Run, HTTP/2 end to end      | No limit from Cloud Run          |
| Cloud Run reply, not streamed     | 32 MiB                           |
| API Gateway in front              | 32 MB, whatever Cloud Run allows |
| Cloudflare in front, Free and Pro | 100 MB                           |
| Cloudflare in front, Business     | 200 MB                           |
| Signed URL to Cloud Storage       | Doesn't pass through Cloud Run   |

## What we compared

We read Google's and Cloudflare's current limits on 22 December 2026 and did the
size calculations ourselves. We didn't send requests to a live Cloud Run service.
Google's quota page gives the limit but no status code. The 413 comes from
developers who ran into it.

## Your file can be smaller than the limit and still fail

The limit counts the whole request, not the file.

| How you send it           | Largest file that fits in 32 MiB |
| ------------------------- | -------------------------------- |
| Raw body                  | 32 MiB                           |
| Form upload (`multipart`) | A little less than 32 MiB        |
| Base64 inside JSON        | Just under 24 MiB                |

Base64 turns three bytes into four, so a 24 MiB file grows to 32 MiB before the
JSON around it is counted. If uploads fail from about 24 MB, look for base64 in
your client.

## Find out who refused it

A 413 can come from four places. They look alike in the browser:

- **Cloud Run.** Your app's own log has no line for the request. The refusal comes
  at about 32 MiB, whatever your code allows.
- **Your framework.** The app did receive the request. Express's JSON parser stops
  at 100 KB by default, and many others have a similar setting.
- **Cloudflare.** The reply has a `cf-ray` header and a Cloudflare error page, and
  Cloud Run shows no request at all.
- **API Gateway.** It has its own 32 MB limit. HTTP/2 on Cloud Run doesn't change
  that.

Test with two files, one on each side of the limit, against the `run.app` address
and then against your own domain:

```bash
head -c 33000000 /dev/zero > ok.bin
head -c 34000000 /dev/zero > big.bin
curl -s -o /dev/null -w '%{http_code}\n' --http1.1 --data-binary @ok.bin  $URL/upload
curl -s -o /dev/null -w '%{http_code}\n' --http1.1 --data-binary @big.bin $URL/upload
```

32 MiB is 33,554,432 bytes, so the first file is below the limit and the second
above it. If only the second one fails, and only without a line in your app's log,
it is Cloud Run's limit. If both fail, look at your framework first.

## Fix it

### Best for most apps: upload to Cloud Storage

1. The browser asks your service for permission to upload.
2. Your service checks the user, the type and the size, and returns a signed URL.
3. The browser sends the file to that URL.
4. Your service checks the stored object and saves its name.

```js
const [url] = await storage
  .bucket('uploads')
  .file(key)
  .getSignedUrl({
    version: 'v4',
    action: 'write',
    expires: Date.now() + 10 * 60 * 1000,
    contentType: 'video/mp4',
  });
```

Your service handles two short requests instead of holding a large file, so it
needs less memory and running time too. Use a resumable upload for files over
about 100 MB or for people on mobile networks. It continues after a break.

Allow your site in the bucket's CORS settings, or the browser blocks the upload.

### HTTP/2 end to end

Turn it on with `gcloud run services update SERVICE --use-http2`. Your container
must then speak HTTP/2 without TLS, called h2c. A normal Node, Flask or Express
server doesn't, and every request fails, not only the large ones. Test it locally
first:

```bash
curl -i --http2-prior-knowledge http://localhost:8080/
```

This fits gRPC services and calls between your own servers. For browser uploads the
file still passes through your instance's memory and counts against the request
timeout.

### Split the file

Send parts of 8 MiB and join them in storage. You then have to track missing and
repeated parts. Resumable uploads already do this for you, so write your own only
if you can't use them.

## Which to pick

| Your case                            | Pick                            |
| ------------------------------------ | ------------------------------- |
| Photos and documents under 10 MB     | Leave it as a normal upload     |
| Base64 in JSON                       | Send the raw file first         |
| Videos, exports, anything over 25 MB | Signed URL                      |
| gRPC or service to service           | HTTP/2 end to end               |
| Large downloads                      | Signed URL, or a streamed reply |

## Verify it

Upload a file of 40 MB through the real domain and compare its size and checksum
in storage with the original. Then try one with the wrong type and one after the
URL has expired. Both must fail.

## On Gregale

Gregale (we run it) has the same answer for large files: your app signs a URL, and
the browser uploads straight to object storage. Upload URLs last five minutes by
default and can be tied to a size and a type. If you run on Google Cloud and Cloud
Storage already works for you, stay there. This limit alone is no reason to move.

Related: [Cloud Run timeouts](/articles/cloud-run-timeout-limit), [Cloud Run
concurrency](/articles/cloud-run-concurrency-setting) and [where to host a gRPC
API](/articles/where-to-host-grpc-api).

Sources: Google on [Cloud Run quotas](https://cloud.google.com/run/quotas),
[HTTP/2](https://cloud.google.com/run/docs/configuring/http2), [API Gateway
quotas](https://cloud.google.com/api-gateway/docs/quotas), [signed
URLs](https://cloud.google.com/storage/docs/access-control/signed-urls) and
[resumable uploads](https://cloud.google.com/storage/docs/resumable-uploads);
[Cloudflare 413
errors](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/4xx-client-error/error-413/);
a [developer's report of the
413](https://dev.to/stack-labs/how-to-overcome-cloud-runs-32mb-request-limit-190j).
Checked 22 December 2026.
