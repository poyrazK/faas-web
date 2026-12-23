**For an image-heavy app on Supabase, storing files is the small line item;
on-the-fly image transformations can be the large one. Supabase bills
transformations per distinct original image transformed in a month, $5 per
1,000 past the 100 included on Pro. In our dated model, a catalog of 480,000
photos stored for two years cost $42.52 a month to keep, or $7.59 with
originals deleted after 90 days. Transforming 40% of those photos on the fly
each month cost $960. Pre-generating the sizes the site uses at upload
removed that charge.**

| Month 24, Pro plan                   | Keep originals forever | Keep 12 months | Keep 90 days |
| ------------------------------------ | ---------------------- | -------------- | ------------ |
| Originals, 4 MB each (average GB)    | 1,880                  | 960            | 240          |
| Pre-generated web sizes (average GB) | 216                    | 216            | 216          |
| Storage past the 100 GB included     | $42.52                 | $22.92         | $7.59        |

| Transformations, month 24                | Origin images | Charge |
| ---------------------------------------- | ------------- | ------ |
| On the fly, 40% of the catalog requested | 192,000       | $960   |
| On the fly, 10% of the catalog requested | 48,000        | $240   |
| On the fly, only the month's new uploads | 20,000        | $100   |
| Sizes pre-generated at upload            | 0             | $0     |

## The upload stream

Held fixed for two years:

- **Uploads:** 20,000 photos a month, 4 MB each as uploaded, 80 GB a month.
- **Sizes the site shows:** a 400 KB page image and a 60 KB thumbnail,
  0.46 MB per photo, kept for as long as the listing exists.
- **Retention:** we varied only how long the 4 MB originals are kept.
- **Delivery:** 3 million page views a month showing 6 images of about 120
  KB, 2,160 GB, 95% from the CDN cache.

Rates checked 20 December 2026 on Supabase's usage pages for [storage
size](https://supabase.com/docs/guides/platform/manage-your-usage/storage-size)
and [image
transformations](https://supabase.com/docs/guides/platform/manage-your-usage/storage-image-transformations):
storage $0.0213 per GB-month past 100 GB on Pro and Team, measured in
GB-hours so the month's average counts; transformations $5 per 1,000 origin
images past 100, billed in whole packages of 1,000. We left out the plan fee,
compute, and egress except where noted.

## Why transformations outgrow storage

### Every distinct original counts each month

Supabase counts the number of distinct images transformed in the billing
period, however many sizes each one gets. The count resets every month. A
catalog page that requests thumbnails of 192,000 different photos makes 192
packages, $960, even though each photo was already transformed the month
before.

### Pre-generated sizes cost storage, not transformations

Writing the 400 KB and 60 KB versions at upload, in your app or a function,
adds 9.2 GB a month of storage, about $0.20 a month per month of uploads. It
removes the transformation charge entirely. Supabase's own usage guide lists
pre-generating common sizes first among its ways to reduce transformations.

### Retention changes storage slowly

Storage is billed on the month's average, so deleting originals lowers the
bill gradually rather than at once. Kept forever, the originals grow by 80
GB a month and dominate storage by month 24. Kept 90 days, they level off at
240 GB, and the pre-generated sizes become the larger share. Deleting
originals early only works if you never need to make a new size from them.

### Delivery is a separate line

The 2,052 GB served from cache bills as cached egress: $54.06 past the 250
GB included at $0.03 per GB. That depends on views, not on how long you keep
files; our [Supabase egress guide](/articles/supabase-egress-which-downloads-drive-bill)
covers it.

## Verify it

On the usage page, compare Storage Image Transformations with your monthly
uploads. If the origin image count is far above the number of new photos,
old photos are being transformed again every month. Then list your largest
objects and the share of storage that is originals no page shows.

## On Gregale

On Gregale (we run it), a bucket trigger calls your app each time a file
lands in a bucket, whether it came through a signed URL, an upload route or
an S3 client, so the app can write the page and thumbnail sizes at upload,
as in the pre-generated rows above, and sleep until the next file arrives.
There is no per-image transformation charge; the resize runs as your app's
compute. Triggers need a paid plan. See [private object
storage](/articles/private-object-storage-without-s3-iam), [signed
URLs](/docs/object-storage-signed-urls) and [direct browser
uploads](/articles/direct-browser-uploads-resumable-multipart-storage).

Related: [Supabase pricing with staging and previews](/articles/supabase-pricing-production-staging-previews),
[Supabase egress](/articles/supabase-egress-which-downloads-drive-bill) and
[find which endpoint drives your bill](/articles/find-which-app-endpoint-drives-cloud-bill).
Moving upload code: [is Supabase Storage S3 compatible](/articles/supabase-storage-s3-compatible-client-test).

Sources: Supabase's storage size and image transformation usage pages,
checked 20 December 2026; the model described above.

On your own app, you can also [serve images without running the app](/articles/serve-images-without-running-your-app).
