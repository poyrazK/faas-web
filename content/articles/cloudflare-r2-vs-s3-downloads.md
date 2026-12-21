**For a download-heavy app, Cloudflare R2 costs only its storage because
egress is free: $7.35 a month for 500 GB, whether users download 1 TB or
50 TB. S3 serving the same files directly costs $187 at 2 TB and $4,407 at
50 TB, almost all of it egress. The closest AWS option is CloudFront's
flat-rate Pro plan in front of S3, at $26.50 including storage, as long as
you stay within its 10 million requests and 50 TB a month.**

| 500 GB stored, 25 MB average file | S3 direct | S3 + CloudFront, pay as you go | S3 + CloudFront flat-rate | R2    |
| --------------------------------- | --------- | ------------------------------ | ------------------------- | ----- |
| 0.5 TB downloaded a month         | $48.59    | $55.04                         | $26.50 (Pro)              | $7.35 |
| 2 TB                              | $186.85   | $185.67                        | $26.50 (Pro)              | $7.35 |
| 5 TB                              | $463.38   | $446.92                        | $26.51 (Pro)              | $7.35 |
| 20 TB                             | $1,795.34 | $1,701.97                      | $26.53 (Pro)              | $7.35 |
| 50 TB                             | $4,407.04 | $4,160.88                      | $26.58 (Pro)              | $7.35 |

## What we modeled

On 21 December 2026 we priced one bucket of 500 GB of files averaging
25 MB, downloaded 0.5 to 50 TB a month, with a CDN cache hit rate of 90%
where a CDN sits in front. Prices are list prices that day:

- **S3 Standard:** $0.023 per GB-month, $0.0004 per 1,000 GETs, internet
  egress from $0.09 per GB after 100 GB free.
- **CloudFront:** US delivery from $0.085 per GB and $0.01 per 10,000 HTTPS
  requests; S3 to CloudFront transfer is free. The [flat-rate
  plans](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/flat-rate-pricing-plan.html)
  are $15 (Pro, 10 million requests and 50 TB) and $200 (Business, 125
  million and 50 TB) with no overage charges.
- **R2:** $0.015 per GB-month after 10 GB free, $0.36 per million reads
  after 10 million, and [no egress
  charge](https://developers.cloudflare.com/r2/pricing/). R2 Standard
  storage moves to $0.0185 per GB-month for subscriptions started on or
  after 1 January 2027 ($9.07 for this bucket), and for existing ones on
  15 March 2027.

## Small files change the answer

At a 200 KB average, the same 2 TB is 10.5 million downloads. That passes
CloudFront Pro's 10 million requests, so the flat-rate column jumps to the
$200 Business plan ($211.92 with storage). R2 stays at $7.35: reads that
reach the bucket past 10 million cost $0.36 per million, and 5 TB of small
files without any cache costs $13.19.

## What the price table hides

### Flat-rate allowances aren't hard limits

CloudFront says usage above the allowance [won't be billed as
overage](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/flat-rate-pricing-plan.html),
and a first spike up to 3 times the allowance is accepted. Sustained use
above it over two to three months can lead to delivery adjustments and a
request to upgrade. The plans need an AWS WAF web ACL and don't support
some features, such as continuous deployment and real-time logs.

### Cloudflare's CDN in front of S3 isn't the same as R2

Cloudflare's service terms ask customers below Enterprise to serve video
and other large files through its paid services (R2, Images or Stream)
rather than the CDN alone. Large downloads from an S3 origin behind
Cloudflare's CDN can fall foul of that; the same files in R2 don't. The CDN
also only caches files up to 512 MB on Free, Pro and Business plans.

### Migration and writes

R2 speaks the S3 API, so most SDK code changes only the endpoint and
credentials. Writes cost $4.50 per million on R2 against $5 per million on
S3; Sippy can copy objects from S3 on first request, paying only R2's write
operations. Moving a bucket out of S3 pays S3's egress once.

## Which to pick

- **R2:** downloads dominate the bill, files are large, or growth is
  unpredictable.
- **S3 + CloudFront flat-rate:** you're staying on AWS, your monthly
  requests fit an allowance, and you want one bill.
- **S3 direct:** internal or low-volume downloads under about 100 GB a
  month, where egress stays in the free tier.

## Verify it

```bash
# Last month's S3 egress per bucket, from your Cost and Usage Report
# filter usage type "DataTransfer-Out-Bytes" and group by resource
aws ce get-cost-and-usage --time-period Start=2026-11-01,End=2026-12-01 \
  --granularity MONTHLY --metrics UnblendedCost \
  --filter '{"Dimensions":{"Key":"USAGE_TYPE","Values":["DataTransfer-Out-Bytes"]}}'
```

If that line is larger than your storage line, the table above applies to
you.

## On Gregale

On Gregale (we run it), object storage doesn't bill downloads or requests
either, but each plan caps them: up to 10 times the included storage each
month, 500 GiB on Pro and 2,000 GiB on Scale. Public objects served from
the CDN's cache don't count toward that. It fits an app's own uploads,
reports and assets; a 20 TB download service belongs on R2 or a CDN plan.

Related: [S3-compatible API on Gregale](/docs/object-storage-s3-api),
[CloudFront or Cloudflare for private downloads](/articles/cloudfront-vs-cloudflare-private-downloads) and
[Lambda or Fargate for batch jobs](/articles/lambda-vs-fargate-batch-jobs-cost).

Sources: Cloudflare R2 pricing; Cloudflare plans, cache and service-specific
terms; Amazon S3 and CloudFront pricing and CloudFront flat-rate plan
documentation; the AWS price list for us-east-1, checked 21 December 2026;
the cost model described above.
