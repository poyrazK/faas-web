**A native Node addon such as sharp can't run in a Cloudflare Worker, and
the build won't tell you. In our test the Worker bundled without an error and
then failed at startup in the Workers runtime. A WebAssembly image library
did run in the Worker, at about 4 times sharp's CPU time per resize and with
JPEGs twice the size. If you need sharp's formats and speed, run the code in
a Cloudflare Container: it bills memory for every second it's awake, which a
Worker never does.**

| Same 1600×1200 JPEG resized to 400 px  | Runs in a Worker     | CPU per resize | Output    |
| -------------------------------------- | -------------------- | -------------- | --------- |
| sharp 0.35.6, JPEG quality 80          | No: fails at startup | 8.3 ms         | 7,658 B   |
| sharp 0.35.6, WebP quality 80          | No                   | 17.2 ms        | 5,466 B   |
| @cf-wasm/photon 0.4.2, JPEG quality 80 | Yes                  | 33.9 ms        | 16,276 B  |
| @cf-wasm/photon 0.4.2, WebP            | Yes, lossless only   | 34.0 ms        | 139,946 B |

```text
✘ [ERROR] service core:user:resize-native: Uncaught Error: Could not load
the "sharp" module using the linuxnull-x64 runtime
```

## What we saw

Wrangler 4.176.0 and Node 26 on one laptop, 20 December 2026. CPU times
are medians of 30 runs in Node with sharp limited to one thread.

- **sharp in a Worker:** `wrangler deploy --dry-run` bundled it into 272.63
  KiB without a warning. `wrangler dev` then refused to start the Worker
  with the error above: sharp's JavaScript was bundled, its compiled libvips
  binary can't be.
- **photon in a Worker:** the bundle was 1,592.62 KiB (622.37 KiB
  gzipped), almost all of it WebAssembly. Locally in workerd a resize
  request took 53 ms at the median, and 279 ms on the first request while
  the module compiled.
- **Output:** photon wrote JPEGs at 16,276 bytes where sharp wrote 7,658 at
  the same quality setting, and its WebP encoder is lossless, so the WebP
  came out at 139,946 bytes.

## Why it fails late

### The bundler only sees JavaScript

sharp loads a platform-specific `.node` file at runtime. Wrangler's bundler
includes the JavaScript that tries to load it, so the build succeeds and the
error surfaces only when the Worker starts. Run `wrangler dev` and send a
real request before you deploy, not just a build.

### Workers run JavaScript and WebAssembly, not native code

The [`nodejs_compat`](https://developers.cloudflare.com/workers/runtime-apis/nodejs/)
flag brings Node APIs such as `Buffer` and `crypto`, not compiled addons. A
Worker also has 128 MB of memory, and a Free-plan Worker gets 10 ms of CPU
per request, which photon's 34 ms resize exceeds.

### A Container is a different billing shape

A Container runs your Linux image, so sharp works. It bills memory and disk
for every second the instance is awake, including the minutes before it
goes back to sleep, and cold starts are often 1 to 3 seconds by Cloudflare's
documentation.

## The bill for a million resizes a month

Checked 20 December 2026, against Cloudflare's [Workers
pricing](https://developers.cloudflare.com/workers/platform/pricing/) and
[Containers pricing](https://developers.cloudflare.com/containers/pricing/).
Both need the $5 Workers Paid plan. A 30-day month, US and Europe traffic.

| Option                                     | What you pay for                                                                     | Month  |
| ------------------------------------------ | ------------------------------------------------------------------------------------ | ------ |
| Worker with photon                         | 34M CPU ms, 30M included, then $0.02 per million; requests within the 10M included   | $5.08  |
| Container `basic` (1 GiB), awake all month | 695 GiB-hours of memory past the 25 included at $0.009; 2,680 disk GB-hours past 200 | $11.93 |
| Container `basic`, awake 4 hours a day     | Same rates for 120 hours                                                             | $5.93  |

CPU in the Container stays inside the included 375 vCPU-minutes: a million
sharp resizes at 8.3 ms is about 138 minutes. Container egress is free up to
1 TB a month in North America and Europe, then $0.025 per GB; Workers don't
bill egress.

## When each one fits

- **Worker:** JPEG or PNG resizing where photon's larger files are fine,
  traffic from many regions, and no native code anywhere in the dependency
  tree.
- **Container:** sharp, AVIF or lossy WebP, other native libraries, or more
  than 128 MB of memory, and traffic steady enough that awake time isn't
  wasted.
- **Check first:** `npm ls --all | grep -i -E 'sharp|canvas|bcrypt|sqlite'`
  lists the usual native packages before you plan a Worker.

## On Gregale

Gregale (we run it) runs your app or container image in a microVM, so sharp
and other native addons work unchanged. An app pauses about a second after
its last request and paused time isn't billed. Hobby is $10 a month for 5
apps with 512 MB each and 200 GB-RAM-hours included. Gregale serves from one
region in Canada; for resizing close to users in many regions, a Worker is
the better fit.

Related: [Cloudflare Workers alternatives](/articles/cloudflare-workers-alternatives),
[Railway vs Cloudflare Workers for a TypeScript API](/articles/railway-vs-cloudflare-workers-typescript-api) and
[what one container costs at three duty cycles](/articles/docker-container-hosting-cost-duty-cycle).

Sources: Cloudflare's Workers pricing, limits and Node.js compatibility
pages, and its Containers pricing, limits and FAQ, checked 20 December
2026; the test described above.
