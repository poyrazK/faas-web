**Put the images in object storage and let them be served from there, under your
own domain, so a request for a picture never reaches your app.** Your app can
then sleep, restart or be busy, and the pictures still load. On Gregale (we make
it) a public bucket sits at a path on your app's address. In our test the app
was asleep, 20 picture requests were answered, and the app was still asleep
afterwards.

```sh
gregale add bucket pictures --app shop --public --serve-at /img
gregale bucket upload shop <bucket-id> logo.4f2a.png ./logo.png \
  --content-type image/png
curl -I https://shop.gregale.app/img/logo.4f2a.png
```

## What it costs to send pictures from the app

A product page has one HTML document and maybe thirty images. If the app sends
them, 30 of 31 requests do work that needs no code. They take connections and
memory, and they keep the app awake. On a platform that bills for running time,
you pay for the logo.

There is a second problem. Files written to the app's disk are often gone after
the next release, because a new release starts from a fresh image.

## Set it up

1. Create the bucket with a path. The path can't change later, so choose
   something general such as `/img` or `/assets`.
2. Upload the files with their type. A picture without a type is downloaded
   instead of shown.
3. Change the addresses in your pages from your app's route to the new path. If
   the path was free before, nothing else changes.

The address is the same host as your app. You need no second domain and no CORS
rules.

## Put the version in the file name

The files may be kept by browsers for five minutes. So a changed picture can
look old for that long. The usual trick of adding `?v=2` doesn't help here: a
request with a query is sent on to the address without it.

Give a changed picture a new name, such as `logo.4f2a.png`. Vite, webpack and
most build tools do that for you. Upload the new files first, then release the
page that uses them. And keep the old files for some days, because somebody
still has the old page open.

## Pictures from your users are different

Anyone can open a file in a public bucket if they know its address. So ask two
questions before you store an upload there.

**Is it private?** An invoice or a passport photo belongs in a private bucket.
Your app checks the user and gives out a link that ends after some minutes.

**Is it really a picture?** An SVG or HTML file can hold a script. On your own
domain that script would run as part of your site. Gregale sends SVG files with
a rule that stops scripts, and its upload routes refuse SVG and HTML for a
public bucket. If you build this yourself, serve uploads from a different
domain.

## Move the files you already have

1. Copy the folder into the bucket, with the same names.
2. Serve the bucket on a new path and leave the old route in place.
3. Change the addresses in your templates. For addresses that are saved in the
   database, such as product photos, build the address from a base path and the
   file name, so that you change one setting and not 20,000 rows.
4. Look at the logs for a week. When nobody asks for the old route any more,
   delete it.

Search engines know the old addresses of your pictures. Keep a permanent
redirect (`301`) for those that bring visitors.

## Large pictures stay large

Storage sends the file as it is. A photo of 6 MB from a phone is 6 MB for every
visitor. Make the smaller sizes once, when the picture is uploaded, and store
each size as its own file. See [how to run code when a file is uploaded](/articles/run-code-on-file-upload-bucket-trigger).

If you need any size on request, use an image service with a CDN.

## What we tested

We ran this on production on December 23, 2026, with a PNG and an SVG file in a
public bucket:

- With the app asleep, 20 requests for pictures got `200`. The median was 0.49
  seconds from Turkey, with a new connection for each. The app stayed asleep.
- The first request to the app itself then took 1.02 seconds, because it had to
  wake.
- The header was `cache-control: public, max-age=300, must-revalidate,
no-transform`.
- A second request with the `etag` got `304`, and a part of a file got `206`.
- `?v=2` was answered with `301` to the plain address. A missing file got `404`.

We didn't test many visitors at once. The documented limit is 100 reads a second
for each bucket and 10 a second for one visitor, with short bursts above that.

## How the options compare

| Option                     | App has to run | Good to know                                                      |
| -------------------------- | -------------- | ----------------------------------------------------------------- |
| Gregale public bucket      | No             | Same address as the app; doesn't resize pictures                  |
| Cloudflare R2              | No             | Use your own domain; the `r2.dev` address is for development only |
| Vercel Blob, public        | No             | Files up to 5 TB, behind Vercel's CDN                             |
| A static folder in the app | Yes            | Simplest; fine for a logo and a few icons                         |

Checked on December 23, 2026.

**Choose R2 when** you have a lot of traffic and your domain is on Cloudflare
already. **Keep the static folder when** you have ten small files that change
only with a release.

## Check it yourself

1. Open the network tab on your busiest page and count the requests for files.
2. Move one folder of pictures to a bucket.
3. Let the app go to sleep and load a picture.
4. Check with `gregale app instances` that the app is still asleep.
5. Replace a picture under the same name and see how long the old one stays.

## Sources

Gregale facts come from the run above and
[the public buckets guide](/docs/object-storage-public-buckets). Others, checked
December 23, 2026:
[Cloudflare R2 public buckets](https://developers.cloudflare.com/r2/buckets/public-buckets/),
[Vercel Blob](https://vercel.com/docs/vercel-blob).

## Related

- [Cache API answers while the app sleeps](/articles/cache-api-responses-while-app-sleeps)
- [Run code when a file is uploaded](/articles/run-code-on-file-upload-bucket-trigger)
- [What storage costs for an app with many images](/articles/supabase-storage-cost-image-heavy-app)
