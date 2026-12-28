**On Supabase, egress is billed in two pools: uncached egress, $0.09 per GB
past the Pro plan's 250 GB, and cached egress from the CDN, $0.03 per GB past
its own 250 GB. So the downloads that drive the bill are the ones that miss
the cache: API responses, files streamed through functions, and backups over
the pooler. In our dated model of one month's download trace, those cost
$38.88 of a $61.98 egress bill. Trimming API responses, raising the CDN hit
rate and serving images from Storage instead of a function cut it to
$31.79, all of it cached egress.**

| Step, applied in order                     | Uncached GB | Cached GB | Egress charges |
| ------------------------------------------ | ----------- | --------- | -------------- |
| Baseline                                   | 682         | 1,020     | $61.98         |
| API list responses 60 KB → 15 KB           | 502         | 1,020     | $45.78         |
| Image CDN hit rate 85% → 97%               | 358         | 1,164     | $37.14         |
| Images served from Storage, not a function | 212.5       | 1,309.5   | $31.79         |
| Nightly backup over the pooler made weekly | 134.5       | 1,309.5   | $31.79         |

## The download trace

One month for a storefront on the Pro plan, held fixed:

- **API:** 4 million list calls through the REST API at 60 KB each, 240 GB.
- **Images through the Storage CDN:** 1,200 GB delivered, 85% from cache.
- **Images resized in an Edge Function:** 150 GB streamed by the function.
- **Backups:** a 3 GB `pg_dump` every night through the shared pooler, 90 GB.
- **Realtime and Auth:** 20 GB and 2 GB.

Rates checked 20 December 2026 on Supabase's [egress usage
page](https://supabase.com/docs/guides/platform/manage-your-usage/egress):
uncached egress $0.09 per GB and cached egress $0.03 per GB, each with a 250
GB quota on Pro and Team, counted across the organization. Supabase counts
egress from the database API, Auth, Storage, Edge Functions, Realtime, the
shared pooler and log drains; cached egress is what its CDN serves on cache
hits. We left out the plan fee, compute and file storage, which other line
items cover.

## Why misses cost three times as much

### Only CDN hits count as cached

Supabase describes cached egress as egress served from its CDN through
cache hits, mostly Storage through its Smart CDN. Everything else is
uncached: every byte the REST API returns, every byte a function streams,
and every byte a client pulls through the pooler. A gigabyte that misses
costs $0.09; the same gigabyte served from cache costs $0.03.

### Response size is the biggest API lever

`select=*` on a list returns every column of every row. Asking for the six
columns a list view shows took our responses from 60 KB to 15 KB and the API
from 240 GB to 60 GB, $16.20 a month. Supabase's own guidance is the same:
select fewer fields and entries, and don't return whole rows from inserts
and updates you don't read.

### Files through a function skip the cache

An Edge Function that fetches an image and streams it back bills that
response as function egress, uncached. Serving the same images from a
public bucket lets the CDN answer repeat requests: Supabase notes that
public buckets cache better than private ones, because Storage checks each
user's access on private objects.

### Under the quota, more cuts save nothing

Once uncached egress fell under 250 GB, moving the backup from nightly to
weekly saved nothing. The quota is per organization, so the savings return
when traffic grows: at twice the traffic, the baseline came to $153.96 and
the optimized setup to $72.78.

## Verify it

On the organization's usage page, hover a day in Total Egress for the split
by service, and read cached egress separately. For the API, log response
sizes by route for a day; the largest routes times their request counts
usually explain the database line.

## On Gregale

On Gregale (we run it), app egress past the plan bills at $0.03 per GiB, and
each [managed Postgres database](/articles/managed-postgres-pricing-compared)
includes 500 GB of egress a month before $0.105 per GB. Gregale's private
[object storage](/docs/object-storage-signed-urls) serves files through
signed URLs. Whichever platform you use, the same three moves apply:
smaller API responses, files from storage instead of through your code, and
a [per-endpoint view of the bill](/articles/find-which-app-endpoint-drives-cloud-bill)
before you optimize.

Related: [Supabase pricing with staging and previews](/articles/supabase-pricing-production-staging-previews),
[Supabase Storage cost for an image-heavy app](/articles/supabase-storage-cost-image-heavy-app) and
[private object storage without S3 IAM](/articles/direct-browser-uploads-resumable-multipart-storage).
Comparing plans: [Appwrite vs Supabase pricing](/articles/appwrite-vs-supabase-pricing) and
[Supabase Realtime pricing](/articles/supabase-realtime-pricing-chat-room).

Sources: Supabase's egress and Storage CDN documentation, checked 20
December 2026; the model and trace described above.
