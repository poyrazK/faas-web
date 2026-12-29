**On Gregale, a few lines in `gregale.yaml` make your app run every time a file arrives.** A
customer uploads a list of orders, and your code reads it a moment later. There is no Lambda, no
queue and no access policy to set up. Between two files, your app sleeps and costs no running
time.

We tried it on December 26, 2026. Our app adds up a list of orders and writes the result next to
it:

| What we uploaded                            | Our code started after | Result was ready after |
| ------------------------------------------- | ---------------------: | ---------------------: |
| One file, while the app was asleep          |                  2.4 s |                  3.1 s |
| 5,000 orders, while the app was awake       |                  0.3 s |                  0.7 s |
| Ten files at once                           |                        |  All ten: 0.5 to 1.4 s |
| A `.txt` file, and a file in another folder |             Not called |                        |
| A broken file                               |  Tried again by itself |   After we repaired it |

The times count from the moment when the file was stored.

## Set it up

```yaml
# gregale.yaml
buckets:
  - bucket: orders
    create: true # makes the bucket with the first deploy
    permission: read_write
    triggers:
      - id: new-orders
        prefix: incoming/ # only this folder
        suffix: .csv # only these files
```

```bash
gregale deploy
```

That's all. The deploy makes the bucket and the rule, and gives your app its own access to the
bucket as sealed secrets (`GREGALE_S3_ORDERS_ENDPOINT`, `_ACCESS_KEY_ID`, `_SECRET_ACCESS_KEY` and
the rest). A deploy never changes or deletes an existing bucket.

## What your code gets

One `POST /` for each file, in the same form as an event from Amazon S3:

```js
import http from 'node:http';

http
  .createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const id = req.headers['x-gregale-event-id']; // the same when it's tried again

    try {
      for (const record of JSON.parse(Buffer.concat(chunks)).Records) {
        const key = decodeURIComponent(record.s3.object.key.replaceAll('+', ' '));
        await addUpOrders(key); // your code
      }
      res.writeHead(200).end();
    } catch (error) {
      console.error(id, error.message);
      res.writeHead(500).end(); // Gregale tries again
    }
  })
  .listen(process.env.PORT);
```

Decode the name before you use it. `incoming/monday.csv` arrives as `incoming%2Fmonday.csv`.

## When a file is broken

One of our files had a word where a price should be. Our code answered `500`. Gregale tried again
by itself, and waited a little longer each time:

| Try   | 1   | 2   | 3    | 4    | 5    | 6     | 7     |
| ----- | --- | --- | ---- | ---- | ---- | ----- | ----- |
| After | 0 s | 6 s | 15 s | 36 s | 85 s | 166 s | 306 s |

The event ID was the same each time. Then we uploaded the repaired file under the same name. It
was read at once, with all 200 orders.

Gregale tries up to 3 times in all on Hobby, 10 times on Pro and 25 times on Scale, where we ran
this. After that the event waits in a list, and you can send it once more when your code is fixed.
If your code answers with a `4xx` instead, such as `400`, Gregale doesn't try again.

```bash
gregale dlq list my-api
```

An event can also arrive twice. Save the event ID together with your result, and skip an ID that
you already have.

## Things to know

- **Every kind of upload counts:** the S3 tools, a signed address in a browser, and big files in
  parts. The browser doesn't have to say that it's done.
- **Your code has 30 seconds unless you raise it** with
  `gregale app my-api --request-timeout 60`: up to 1 minute on Hobby, 5 minutes on Pro and
  15 minutes on Scale. Move longer work into a [job](/docs/jobs).
- **Triggers don't fire on deletes.** For deletes, for a queue, or to call a different app, set
  the bucket's own rules:

  ```bash
  gregale bucket notifications set my-api BUCKET_ID notifications.json
  ```

- **Write results to another folder.** We read from `incoming/` and wrote to `done/`. If your app
  writes into the folder that starts it, it starts itself again and again.

## How other platforms compare

| Platform             | Run code when a file arrives                                                                              |
| -------------------- | --------------------------------------------------------------------------------------------------------- |
| **Gregale**          | A few lines next to your code. Your normal app is called, and sleeps again                                |
| **AWS**              | A bucket event that goes to a Lambda function, a queue, a topic or EventBridge, with permissions for each |
| **Google Cloud Run** | An Eventarc trigger, with a service account that has the needed roles                                     |
| **Cloudflare R2**    | A bucket event goes to a queue, and a Worker reads the queue                                              |
| **Tigris (Fly.io)**  | The bucket calls a public address of yours, and stops waiting after 10 seconds                            |
| **Railway**          | Not available for its buckets. There is an open request from users                                        |

Checked on December 26, 2026:
[Amazon S3 events](https://docs.aws.amazon.com/AmazonS3/latest/userguide/EventNotifications.html),
[Cloud Run storage triggers](https://docs.cloud.google.com/run/docs/triggering/storage-triggers),
[Cloudflare R2 events](https://developers.cloudflare.com/r2/buckets/event-notifications/),
[Tigris notifications](https://www.tigrisdata.com/docs/buckets/object-notifications/),
[Railway request](https://station.railway.com/feedback/storage-buckets-object-event-notificati-b9928469).

## What it costs

There is no price per file or per event. You pay for the time that your app works on a file, and
for storage past your plan: $0.03 per GiB a month. Triggers need a paid plan (Free answers `402`).

| Plan  | Monthly | Included storage | Storage ceiling |
| ----- | ------: | ---------------: | --------------: |
| Hobby |     $10 |           10 GiB |          20 GiB |
| Pro   |     $30 |           50 GiB |         250 GiB |
| Scale |     $99 |          200 GiB |       1,000 GiB |

See [pricing](/pricing).

## Related

- [Private file storage without access policies](/articles/direct-browser-uploads-resumable-multipart-storage)
- [Send images without running your app](/articles/serve-images-without-running-your-app)
- [Docs: run code on upload](/docs/object-storage#run-code-on-upload)
