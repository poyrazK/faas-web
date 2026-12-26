**On Gregale, a few lines in your project file give your app a private place for files.** The
bucket is created when you deploy, and the app gets its keys by itself. There is no AWS
account, no IAM user and no policy to write. It speaks the S3 protocol, so the AWS SDK and
the tools you know keep working.

On December 26, 2026 we used it for customer photos in a small Node.js shop:

| What we did                                      | Result                                     |
| ------------------------------------------------ | ------------------------------------------ |
| Uploaded a 2.4 MB photo with a link the app made | `200`. The file never went through the app |
| Opened the photo without a link                  | `403`                                      |
| Used the same link for another file name         | `403`                                      |
| Tried to download with an upload link            | `403`                                      |
| Waited for the app to hear about the new file    | It had checked the photo within 3 seconds  |

## Create the bucket with your app

Put it in `gregale.yaml`, next to the rest of your app's settings:

```yaml
buckets:
  - bucket: customer-photos
    permission: read_write
    prefix: GREGALE_S3_PHOTOS
    create: true
    triggers:
      - id: new-photo
        prefix: incoming/
```

`gregale deploy` creates the bucket and gives the app six environment variables that start
with `GREGALE_S3_PHOTOS_`: the address, region, bucket name, two keys and the address
style. They don't count toward your secret limit. The trigger tells Gregale to call your app after each
new file under `incoming/`.

If you prefer a command, this creates the bucket and connects it to an app that is already
running:

```bash
gregale add bucket customer-photos --app my-shop
```

## Let people upload without going through your app

A 20 MB file sent through your app keeps it busy for the whole upload. Hand out a link
instead. Your app decides who gets one, and storage takes the file:

```js
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const env = (name) => process.env['GREGALE_S3_PHOTOS_' + name];
const s3 = new S3Client({
  endpoint: env('ENDPOINT'), // https://s3.gregale.dev
  region: env('REGION'),
  forcePathStyle: true,
  credentials: { accessKeyId: env('ACCESS_KEY_ID'), secretAccessKey: env('SECRET_ACCESS_KEY') },
  requestChecksumCalculation: 'WHEN_REQUIRED', // or the link expects a checksum too
});

app.post('/photos/link', async (req, res) => {
  const key = 'incoming/' + crypto.randomUUID() + '.jpg';
  const file = new PutObjectCommand({ Bucket: env('BUCKET'), Key: key, ContentType: 'image/jpeg' });
  res.json({ key, url: await getSignedUrl(s3, file, { expiresIn: 300 }) });
});
```

Check that the user is signed in before you make the link. The link works for one file
name and stops after five minutes. Choose the file name yourself, as the example does, so
nobody can overwrite someone else's photo.

If you also want to fix the exact size and refuse a second upload to the same link, make
it with `gregale bucket sign --method PUT` or the matching API call.

**One limit to know first:** this works from mobile apps, desktop apps, servers and
scripts. A web page on your own domain can't send a file straight to the bucket yet,
because the browser asks for permission first (CORS), and the setting that gives it is in
preview. For now, let the page send the file to your app, and let the app save it.

## Do something when a file arrives

With the trigger above, Gregale calls your app with a normal `POST` after each upload. Ours
read the photo and wrote a small result file next to it:

```js
app.post('/', async (req, res) => {
  for (const record of req.body.Records ?? []) {
    const key = decodeURIComponent(record.s3.object.key.replace(/\+/g, ' '));
    await checkPhoto(key); // resize it, scan it, read a CSV
  }
  res.json({ ok: true });
});
```

Two rules keep this safe. Read the file from the bucket before you act on the call, because
anyone can send a `POST` to a public app. And make the work safe to repeat, because the same
file can be reported twice. A sleeping app wakes up for the call and goes back to sleep.
Triggers need a paid plan. [Object storage](/docs/object-storage) lists every setting.

## What is included

| Plan  | Included storage | Most you can store | Requests a month | Downloads a month |
| ----- | ---------------: | -----------------: | ---------------: | ----------------: |
| Free  |            1 GiB |              1 GiB |           50,000 |            10 GiB |
| Hobby |           10 GiB |             20 GiB |          500,000 |           100 GiB |
| Pro   |           50 GiB |            250 GiB |        2,500,000 |           500 GiB |
| Scale |          200 GiB |          1,000 GiB |       10,000,000 |         2,000 GiB |

On paid plans, storage above the included amount costs $0.03 per GiB a month. It counts
toward your [spend cap](/articles/hard-cloud-spend-caps). Downloads and requests are never
billed, but the bucket stops answering when a month's limit is used up. See [plans](/docs/plans) and [pricing](/pricing).

## Limits

- **One region.** There is no copy in a second one.
- **No old versions of a file yet.** If you overwrite or delete one, it is gone. Keep your
  own copy of files you can't create again.
- **64 MiB for one request.** Send bigger files in parts, as every S3 tool does by itself.
- **In preview, opened per account:** file versions, rules that delete old files, and
  browser access rules (CORS).

## How other platforms store files

| Platform    | What you get                                                                                                |
| ----------- | ----------------------------------------------------------------------------------------------------------- |
| **Gregale** | Private S3-compatible buckets on every plan, created by your deploy. One region                             |
| **Railway** | Private S3-compatible buckets with signed links. Public buckets are not supported                           |
| **Fly.io**  | One command creates a bucket at Tigris, a partner. Files are spread around the world                        |
| **Vercel**  | Vercel Blob, private or public. You choose when you create the store and can't change it later              |
| **Heroku**  | The guide uses your own Amazon S3 account and IAM user. An add-on, Bucketeer, works without an AWS account  |
| **Render**  | The documentation lists disks and no bucket product. A service with a disk can't run more than one instance |

Checked against each vendor's public documentation on December 25, 2026:
[Railway](https://docs.railway.com/storage-buckets), [Fly.io](https://docs.fly.io/tigris),
[Vercel](https://vercel.com/docs/vercel-blob), [Heroku](https://devcenter.heroku.com/articles/s3),
[Render](https://render.com/docs/disks).

If you need files in several regions or old versions of each file, choose one of the
S3 services that offer that. For everything the bucket can do, see
[object storage on Gregale](/features/object-storage) and
[where to keep each kind of data](/docs/storage).
