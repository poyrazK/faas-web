**Render includes 5 GB of outbound bandwidth a month on Hobby, 25 GB on Pro
and 1 TB on Scale, then charges $0.15 per GB. For a JSON API that means
compression decides the bill: our 50-order list response was 24,993 bytes as
sent by a framework without compression and 4,316 bytes gzipped. In a dated
model of 25 million responses a month, that was the difference between
$18.13 and $1.79 of bandwidth on Render Pro.**

| 25M responses a month, Render Pro | Bandwidth | Past the 25 GB included at $0.15 | Pro workspace | Month  |
| --------------------------------- | --------- | -------------------------------- | ------------- | ------ |
| Uncompressed JSON                 | 145.9 GB  | $18.13                           | $25           | $43.13 |
| gzip level 6                      | 36.9 GB   | $1.79                            | $25           | $26.79 |

Compute instances are billed separately and are left out of both rows.

```js
// Express: compress responses over 1 KB
import compression from 'compression';
app.use(compression({ threshold: 1024 }));
```

## What we saw

We generated order records with realistic fields (IDs, timestamps, nested
customer, line items and free-text notes) and measured them with Node's
zlib on 20 December 2026:

| Response               | Raw         | gzip level 6 | Brotli quality 4 | Ratio, gzip |
| ---------------------- | ----------- | ------------ | ---------------- | ----------- |
| One order              | 670 B       | 391 B        | 367 B            | 1.7×        |
| List of 50 orders      | 24,993 B    | 4,316 B      | 4,342 B          | 5.8×        |
| Export of 5,000 orders | 2,522,257 B | 361,499 B    | 380,226 B        | 7.0×        |

The model sends 5 million list responses and 20 million single orders, and
adds 300 bytes of headers to each response, which compression doesn't
shrink. Small responses barely compress: the headers and the 391-byte body
are most of what a detail endpoint sends.

## Why bandwidth grows faster than traffic

### Render bills what leaves for the internet

By Render's [bandwidth
documentation](https://render.com/docs/outbound-bandwidth), HTTP and
WebSocket responses, outbound calls your services make, and Render Postgres
or Key Value responses to clients outside Render all count. Traffic between
services in the same region on the private network, inbound requests, and
log streams don't.

### The allowance is per workspace

Every service in the workspace draws on the same 5, 25 or 1,000 GB. Unused
bandwidth doesn't roll over, and without a payment method Render spins the
workspace's services down until the next month.

### List endpoints dominate

One paginated list sent 37 times the bytes of a single record. Cap page
sizes, return IDs and summaries rather than whole nested objects, and let
clients fetch detail on demand.

## Where the plans cross over

Render Scale is $499 a month with 1 TB included, against $25 for Pro. Past
1 TB both pay $0.15 per GB, so Pro stays $327.75 a month less however much
you send: Scale's extra allowance is worth $146.25 of Pro overage. Choose
Scale for its other features, not for bandwidth.

| Monthly egress | Render Pro, plan + bandwidth | Render Scale, plan + bandwidth |
| -------------- | ---------------------------- | ------------------------------ |
| 100 GB         | $36.25                       | $499.00                        |
| 500 GB         | $96.25                       | $499.00                        |
| 2,000 GB       | $321.25                      | $649.00                        |

## The same traffic elsewhere

Checked 20 December 2026, against each provider's pricing page: the rate
after any included allowance.

| Provider                  | Included                         | After that                             |
| ------------------------- | -------------------------------- | -------------------------------------- |
| Render                    | 5 GB, 25 GB or 1 TB by workspace | $0.15 per GB                           |
| Railway                   | Paid from usage credit           | $0.05 per GB                           |
| Fly.io                    | None                             | $0.02 per GB, North America and Europe |
| DigitalOcean App Platform | 50 to 250 GiB per instance size  | $0.02 per GiB                          |
| Gregale                   | 100, 500 or 2,000 GiB by plan    | $0.03 per GiB with overage on          |

## Verify it

Open a service's Metrics page in the Render Dashboard: the Outbound
Bandwidth graph splits usage by traffic type. Check `Content-Encoding: gzip`
on your largest responses with `curl -sI -H 'Accept-Encoding: gzip' URL`.

## On Gregale

On Gregale (we run it), app egress is included by plan: 100 GiB on Hobby at
$10, 500 GiB on Pro at $30 and 2,000 GiB on Scale at $99. Past it, a plan
stops serving until the month ends unless you turn on egress overage with
`gregale billing egress-overage on`, which bills $0.03 per GiB up to your
spend cap. Object storage downloads and managed Postgres egress have their
own allowances.

Related: [Render alternatives](/articles/render-alternatives),
[what a six-person team pays for an API, a worker and Postgres](/articles/team-hosting-cost-api-worker-postgres) and
[Render vs Railway vs Fly.io](/articles/flyio-alternatives#render-railway-or-flyio).

Sources: Render's [pricing page](https://render.com/pricing) and bandwidth
documentation, Railway's [plans](https://docs.railway.com/reference/pricing/plans),
Fly.io's [resource pricing](https://fly.io/docs/about/pricing/) and
DigitalOcean's [App Platform pricing](https://www.digitalocean.com/pricing/app-platform),
checked 20 December 2026; the measurements and model described above.
