**A 413 means the request body is bigger than a server on the way will
accept.** The upload, form or JSON body went past a size limit at one of the
hops: the CDN, the reverse proxy, the platform or the app's framework. Each
has its own limit, and the smallest one wins. To fix it, find which hop sent
the 413 and raise its limit, or send large files straight to object storage
instead of through your app.

RFC 9110 now calls 413 **Content Too Large**. Older names for the same status
are "Payload Too Large" and "Request Entity Too Large", which is the text
nginx and Express still show.

## Common limits

| Where                                                  | Default limit                                                        | Setting                                                                                |
| ------------------------------------------------------ | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| **nginx**                                              | 1 MB                                                                 | `client_max_body_size`                                                                 |
| **Apache**                                             | 1 GiB (since 2.4.54)                                                 | `LimitRequestBody`                                                                     |
| **Express** (`express.json()`, `express.urlencoded()`) | 100 KB                                                               | `limit` option                                                                         |
| **Cloudflare**                                         | 100 MB on Free and Pro, 200 MB on Business, up to 5 GB on Enterprise | Plan-dependent                                                                         |
| **Vercel Functions**                                   | 4.5 MB                                                               | Fixed; see [Vercel payload too large](/articles/fix-vercel-function-payload-too-large) |
| **AWS Lambda** (synchronous)                           | 6 MB                                                                 | Fixed                                                                                  |

Some frameworks refuse large bodies without a 413. Django raises
`RequestDataTooBig` past `DATA_UPLOAD_MAX_MEMORY_SIZE` (2.5 MB) and answers 400. PHP leaves `$_POST` and `$_FILES` empty past `post_max_size` (8 MB by
default), and a file over `upload_max_filesize` (2 MB) arrives with an error
code instead of its content.

## Fix it on each hop

### nginx

nginx logs `client intended to send too large body` and returns 413. Raise
the limit in the `http`, `server` or `location` block that handles uploads,
then reload:

```nginx
location /upload {
    client_max_body_size 50m;
    proxy_pass http://app;
}
```

### Express

```js
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ limit: '5mb', extended: true }));
```

Express throws `PayloadTooLargeError: request entity too large` past the
limit. For file uploads, use a streaming multipart parser such as `multer` or
`busboy` with its own file size limit, rather than raising the JSON limit.

### Apache

```apache
LimitRequestBody 52428800
```

## Don't route big files through your app

Raising every limit along the path makes each request hold a worker for the
whole upload. For files over a few megabytes, let the client upload straight
to object storage:

1. The client asks your API for an upload URL.
2. Your API returns a short-lived signed URL for one object key.
3. The client `PUT`s the file to that URL; your app only receives the key.

This works with S3, R2, Google Cloud Storage and other S3-compatible storage,
and keeps your request bodies small. For very large files, use multipart
uploads, which send the file in parts and can resume.

## Limit uploads on purpose

A body limit is also a protection: without one, a single client can send
gigabytes and tie up memory or disk. Set a low default and raise it only on
routes that take uploads. Check `Content-Length` early and refuse before
reading the body, so a too-large request costs you almost nothing.

## 413s on Gregale

A `limit` edge rule caps the request body on a route, and the gateway answers
413 `request_too_large` past the cap. A request whose `Content-Length` is over
the cap is refused before any of its body is read, so it never reaches your
app:

```sh
gregale edge rule create --app my-api --kind limit --match-host @app \
  --match-path /avatar --match-method POST --limit-max-body-bytes 65536
```

`max_body_bytes` can be 1 byte to 25 MiB, and an app with streaming turned on
can allow up to 100 MiB. A `validate` rule also sends 413 for a body past its
size limit. [Per-route upload size limits](/articles/per-route-upload-size-limits)
shows one limit per endpoint; for large files, Gregale's
[object storage](/docs/object-storage) has signed upload URLs and multipart
uploads.

For every status code and when to send it, see the
[HTTP status codes reference](/articles/http-status-codes).

Sources: [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110.html#name-413-content-too-large),
[nginx's client_max_body_size](https://nginx.org/en/docs/http/ngx_http_core_module.html#client_max_body_size),
[Apache's LimitRequestBody](https://httpd.apache.org/docs/2.4/mod/core.html#limitrequestbody),
[Express's body parsers](https://expressjs.com/en/api.html#express.json),
[Cloudflare's upload limits](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/4xx-client-error/error-413/),
[Vercel's function limits](https://vercel.com/docs/functions/limitations),
[AWS Lambda quotas](https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html) and
[Django's settings](https://docs.djangoproject.com/en/stable/ref/settings/#data-upload-max-memory-size),
checked on 8 December 2026.
