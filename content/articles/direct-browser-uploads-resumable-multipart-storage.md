**On Gregale, a mobile app, a desktop app or a script can send files straight to your
storage, and a broken upload continues where it stopped.** Your app only hands out links
that work for a few minutes. For a page in a browser, send the file to your own app and let
it pass the file on. Browsers can't use those links yet, and this guide shows both ways.

We tested this in production on December 26, 2026, with a small Node.js app and one private
bucket:

| What we tried                                        | What happened                                        |
| ---------------------------------------------------- | ---------------------------------------------------- |
| Sent a 2.4 MB photo with a signed link               | Stored. We read it back and it was the same file     |
| Used the link for a file one byte bigger             | `403`, nothing stored                                |
| Used the link for another file name                  | `403`, nothing stored                                |
| Lost the connection during part 3 of an 80 MB upload | Parts 1 and 2 were kept. The app listed 3 to 5       |
| Stopped a 40 MB upload after 2 of 3 parts            | Only part 3 was sent again. The checksum matched     |
| Sent 15 MB from a page through the app               | Stored. The app used 87 MB of memory                 |
| Sent 26.3 MB when our app allows 25 MB               | `413` from our own check, before anything was stored |
| Used a signed link from another website              | `403`: "The request origin is not allowed"           |

## Pick the way that fits the sender

| Who sends the file          | Use this                             | Does your app run?         |
| --------------------------- | ------------------------------------ | -------------------------- |
| Mobile app, desktop app     | Signed links, in parts for big files | Only to make the links     |
| A page in the browser       | Your app takes the file and streams  | Yes, while the file passes |
| Your own server or a script | An upload route, with an API key     | No                         |

## 1. Give the app a private bucket

Put the bucket in `gregale.yaml`. The deploy creates it and gives the app its own key:

```yaml
access: public
hosting:
  start: node server.js
  health: /healthz
buckets:
  - bucket: shop-files
    permission: read_write
    prefix: GREGALE_S3_FILES
    create: true
```

The app reads the bucket name, the address (`https://s3.gregale.dev`) and the key from
variables that start with `GREGALE_S3_FILES`. The normal AWS library works with it:

```js
const s3 = new S3Client({
  endpoint: process.env.GREGALE_S3_FILES_ENDPOINT,
  region: process.env.GREGALE_S3_FILES_REGION,
  forcePathStyle: true,
  credentials: {
    accessKeyId: process.env.GREGALE_S3_FILES_ACCESS_KEY_ID,
    secretAccessKey: process.env.GREGALE_S3_FILES_SECRET_ACCESS_KEY,
  },
  requestChecksumCalculation: 'WHEN_REQUIRED',
});
```

Keep the last line. Newer versions of the library otherwise sign a checksum of an empty
file, and the real upload is refused.

## 2. Hand out links for an upload in parts

The app starts the upload once. Then it answers one question, as often as it is asked:
which parts are still missing?

```js
const PART = 16 * 1024 * 1024;

// POST /uploads: start
const { UploadId } = await s3.send(
  new CreateMultipartUploadCommand({ Bucket, Key, ContentType: type })
);

// POST /uploads/missing: links for the parts that have not arrived
const listed = await s3.send(new ListPartsCommand({ Bucket, Key, UploadId }));
const have = new Set((listed.Parts ?? []).map((p) => p.PartNumber));
const missing = [];
for (let part = 1; part <= Math.ceil(size / PART); part++) {
  if (have.has(part)) continue;
  const cmd = new UploadPartCommand({ Bucket, Key, UploadId, PartNumber: part });
  missing.push({ part, url: await getSignedUrl(s3, cmd, { expiresIn: 900 }) });
}
```

The phone sends each part with a plain `PUT`. If the train enters a tunnel, it asks for the
missing parts again and gets fresh links. Nothing that arrived is sent twice. When the list
is empty, the app calls `CompleteMultipartUpload` and the file is there.

Check who is asking before you hand out links, and pick the file name yourself. We used a
random one, so nobody can overwrite another customer's file.

## 3. Take a file from a web page

Browsers only send files to another address if that address allows it (this is called CORS).
For Gregale buckets that setting is still in preview and not open to customers, so a page
can't use the links above. Send the file to your own app instead. It passes the bytes on
while they arrive and never holds the whole file:

```js
const size = Number(req.headers['content-length']);
if (!size || size > 25 * 1024 * 1024) return send(res, 413, { error: 'at most 25 MB' });
await s3.send(
  new PutObjectCommand({
    Bucket,
    Key: 'incoming/' + crypto.randomUUID(),
    Body: req,
    ContentLength: size,
    ContentType: req.headers['content-type'],
  })
);
```

Your app runs while the file passes through, and a lost connection starts over. That is fine
for photos and documents. For video from a web page, see the last section.

## 4. Let your own scripts upload without your app

A script that already has a key doesn't need your app at all. Create a route once with
`POST /v1/apps/{app}/upload-routes`, with the size and the types you allow:

```json
{
  "name": "reports",
  "bucket_id": "bkt_...",
  "key_prefix": "reports",
  "max_bytes": 5242880,
  "allowed_content_types": ["application/pdf"]
}
```

The script then sends files to `/uploads/reports` on your app's address with an API key that
may write to storage. Gregale checks the size and the type and stores the file, and your app
stays asleep. Never put such a key in a web page or a phone app. We didn't test this route
today. It comes from [the storage documentation](/docs/object-storage).

## 5. Do something when a file arrives

Add a trigger to the bucket, and Gregale calls your app after each new file. A sleeping app wakes up for
the call and goes back to sleep:

```yaml
buckets:
  - bucket: shop-files
    permission: read_write
    prefix: GREGALE_S3_FILES
    create: true
    triggers:
      - id: new-photo
        prefix: incoming/
```

```js
app.post('/', async (req, res) => {
  for (const record of req.body.Records ?? []) {
    const key = decodeURIComponent(record.s3.object.key.replace(/\+/g, ' '));
    await checkPhoto(key); // resize it, scan it, read a CSV
  }
  res.json({ ok: true });
});
```

In our test on December 26, 2026, a photo was checked within 3 seconds of its upload. Read the file from
the bucket before you act on the call, because anyone can send a `POST` to a public app. And make the
work safe to repeat, because one file can be reported twice. Triggers need a paid plan.

## Limits

- **One request or one part:** 64 MiB. An upload can have up to 10,000 parts.
- **Unfinished uploads** can be continued for 24 hours.
- **Links** last 15 minutes at most.
- **Space:**

| Plan  | Included | Most you can store |
| ----- | -------: | -----------------: |
| Free  |    1 GiB |              1 GiB |
| Hobby |   10 GiB |             20 GiB |
| Pro   |   50 GiB |            250 GiB |
| Scale |  200 GiB |          1,000 GiB |

On paid plans, more space costs $0.03 per GiB a month and counts toward your [spend
cap](/articles/hard-cloud-spend-caps). Downloads and requests are never billed, but the bucket stops
answering when the month's limit is used up: 10 GiB of downloads on Free, 100 GiB on Hobby, 500 GiB on Pro
and 2,000 GiB on Scale.

There is one region and no copy in a second one. Old versions of a file aren't kept yet, so keep your own copy
of anything you can't create again.

## Do other hosts give you storage without an AWS account?

| Platform    | What you get                                                                                               |
| ----------- | ---------------------------------------------------------------------------------------------------------- |
| **Gregale** | Private S3-compatible buckets on every plan, created by your deploy. One region                            |
| **Railway** | Private S3-compatible buckets with signed links. Public buckets are not supported                          |
| **Fly.io**  | One command creates a bucket at Tigris, a partner. Files are spread around the world                       |
| **Vercel**  | Vercel Blob, private or public. You choose when you create the store and can't change it later             |
| **Heroku**  | The guide uses your own Amazon S3 account and IAM user. An add-on, Bucketeer, works without an AWS account |
| **Render**  | The documentation lists disks and no bucket product                                                        |

Checked in each vendor's documentation on December 25, 2026:
[Railway](https://docs.railway.com/storage-buckets), [Fly.io](https://docs.fly.io/tigris),
[Vercel](https://vercel.com/docs/vercel-blob), [Heroku](https://devcenter.heroku.com/articles/s3),
[Render](https://render.com/docs/disks).

## When S3 or R2 fits better

If visitors must upload very large files from a web page, straight to storage, use Amazon S3
or Cloudflare R2 for that bucket today. Both let you write a CORS rule for signed links. You
then look after a second provider: its keys, its rules and its bill. Your app on Gregale can
use such a bucket like any other service.

Checked on December 26, 2026:
[S3 signed uploads](https://docs.aws.amazon.com/AmazonS3/latest/userguide/PresignedUrlUploadObject.html),
[S3 CORS](https://docs.aws.amazon.com/AmazonS3/latest/userguide/cors.html),
[R2 CORS](https://developers.cloudflare.com/r2/buckets/cors/).

## Next steps

- [Run code when a file arrives](/articles/run-code-on-file-upload-bucket-trigger), for
  example to make a small version of a photo.
- See [object storage on Gregale](/features/object-storage) and [what each plan
  includes](/pricing).
