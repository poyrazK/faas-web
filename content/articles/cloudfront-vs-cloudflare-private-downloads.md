**Both CloudFront and Cloudflare can serve private downloads through
expiring signed links, and on both the deciding setting is the cache key:
keep the signature out of it, or every download goes back to your origin.
In our simulation of 200,000 signed downloads, a cache key that included the
signature hit the cache 0% of the time and pulled 2,877 GB from the origin;
excluding it hit 99% and pulled 41 GB. Cloudflare's token check needs a Pro
plan or higher; CloudFront signs with a key pair on any plan.**

| Private downloads, Dec 2026           | CloudFront                                                                              | Cloudflare                                                             |
| ------------------------------------- | --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| How links are signed                  | RSA key pair; canned policy (expiry) or custom policy (start time, IP range, wildcards) | HMAC-SHA256 token in a query parameter, checked by a WAF custom rule   |
| Plan needed                           | Any                                                                                     | Pro ($20 a month billed yearly) or higher for `is_timed_hmac_valid_v0` |
| Link length in our test               | 460 characters                                                                          | 118 characters                                                         |
| Signature in the cache key by default | Only if your cache policy includes query strings                                        | Yes: the default cache key includes the query string                   |
| Keep the origin private               | Origin access control on S3                                                             | Use R2 as the origin, or check a secret header at your origin          |
| Invalidation                          | First 1,000 paths a month free, then $0.005 per path                                    | Purge by URL, hostname, tag or prefix on every plan, rate-limited      |
| Delivery price                        | From $0.085 per GB, or flat-rate plans from $15                                         | Not metered per GB on plans; large files have their own terms          |

## What we tested

On 21 December 2026 we generated and verified both link types in Node: a
CloudFront canned-policy URL signed with a 2048-bit RSA key, and a
Cloudflare token built the way its [token authentication
guide](https://developers.cloudflare.com/waf/custom-rules/use-cases/configure-token-authentication/)
describes (`?verify=<timestamp>-<HMAC>`). Both verified; the Cloudflare
token failed once it was older than its 3-hour window and when reused on a
different path.

We then simulated one month of downloads: 400 files (300 PDFs of 2 MB and
100 installers of 80 MB) with Zipf popularity, 200,000 downloads, a 7-day
cache TTL and a fresh signed link for every download.

| Cache key              | Cache hit rate | From origin | Delivered |
| ---------------------- | -------------- | ----------- | --------- |
| Includes the signature | 0.0%           | 2,877 GB    | 2,877 GB  |
| Excludes the signature | 99.0%          | 41 GB       | 2,877 GB  |

With S3 as Cloudflare's origin, that difference is about $250 a month of S3
egress against none inside the free 100 GB. Behind CloudFront, S3 to
CloudFront transfer is free, but the origin still serves every request.

## Why the cache key is safe to trim

Both services check the signature on every request before looking in the
cache: CloudFront when the behavior requires signed URLs, and Cloudflare
because WAF custom rules run before the cache. So a cached file is only
returned to someone holding a valid link for that path. On CloudFront, a
[cache policy](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/controlling-the-cache-key.html)
that excludes query strings does it; on Cloudflare, a [cache
rule](https://developers.cloudflare.com/cache/how-to/cache-keys/) with the
query string set to exclude `verify` (or all of it).

Keep the path itself private-specific: `/invoices/8842.pdf` is fine, while
an origin that returns different content for the same path based on a
cookie would leak it once the cache key ignores everything but the path.

## Where they differ

- **Link control:** CloudFront's custom policies can limit a link to an IP
  range or start time; Cloudflare's token covers a path and a time window,
  and anything more is your own WAF expression or a Worker.
- **Origin privacy:** CloudFront's origin access control lets an S3 bucket
  refuse everything that didn't come through your distribution. With
  Cloudflare in front of S3 you need another check at the origin; with R2
  the bucket can be private to Cloudflare.
- **Large files:** Cloudflare caches files up to 512 MB below Enterprise,
  and its service terms ask that video and other large files go through R2,
  Images or Stream rather than the CDN alone.
- **Cost:** 2,877 GB a month is $244.55 at CloudFront's pay-as-you-go US
  rate, or inside the $15 flat-rate Pro plan's 50 TB if your requests fit
  its 10 million.

## Verify it

```bash
# Request the same file twice with two different valid links
curl -sI "$LINK_1" | grep -i -E 'x-cache|cf-cache-status'
curl -sI "$LINK_2" | grep -i -E 'x-cache|cf-cache-status'
```

If the second response says `Miss from cloudfront` or `MISS`, the signature
is part of your cache key.

## On Gregale

On Gregale (we run it), `gregale bucket sign` issues a download link for
one object that lasts five minutes by default and fifteen at most, and an
upload link bound to the exact size and content type that writes once.
Gregale signs the link itself, so your backend needs no S3 SDK. Downloads
aren't billed, up to the plan's monthly egress (500 GiB on Pro).

Related: [signed URLs on Gregale](/docs/object-storage-signed-urls),
[R2 or S3 for a download-heavy app](/articles/cloudflare-r2-vs-s3-downloads) and
[API gateway or load balancer](/articles/api-gateway-vs-load-balancer).

Sources: Amazon CloudFront signed URL, origin access control, cache key,
invalidation and pricing documentation; Cloudflare token authentication,
cache keys, purge, plans and service-specific terms, checked 21 December
2026; the signing test and cache simulation described above.
