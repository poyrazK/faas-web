**For a small HTTP container, Render Free gives you 512 MB and Gregale Free
gives you 256 MB.** Both can cost $0 a month. Render spins down after 15
idle minutes and takes about a minute to wake. Gregale parks after one
minute. In our six tests with a small Go image, Gregale sent the first byte
162 to 249 ms after the request reached it.

**Will your Docker app stay free?** On Gregale Free, 50 running hours at
256 MB use 12.89 of the monthly 20 GB-RAM-hours, including 8 MB of overhead.
At 100 hours, the same container would exceed that limit. For a public
Dockerfile, [check compatibility with Gregale](/will-it-run) before comparing
[free plans by memory and sleep limits](#free-docker-hosts-compared).

## What cheap Docker hosting costs after the free tier

Suppose one small API uses **100 billable instance hours** in a month.
Assume each account has its full allowance available. These are compute
and subscription costs in USD, before tax, builds, storage and data transfer.
Each host counts time differently, so the same traffic can produce different
billable hours.

| Host                             | What 100 hours uses                                                      | Monthly bill                                                               |
| -------------------------------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| Cloud Run, request-based billing | 1 vCPU and 512 MiB in `us-central1`, under 2 million requests            | **$4.32**                                                                  |
| Gregale Free                     | 256 MB plus 8 MB of overhead would use 25.78 GB-RAM-hours                | **$0**, but the app stops after about 78 hours at the 20 GB-RAM-hour limit |
| Gregale Hobby                    | 512 MB plus 8 MB of overhead uses 50.78 of the included 200 GB-RAM-hours | **$10** for the plan                                                       |

On [Cloud Run](https://cloud.google.com/run/pricing), 100 hours is 360,000
vCPU-seconds. Subtract the first 180,000 free and multiply the rest by
$0.000024. The 180,000 GiB-seconds of memory fit within the free allowance.
On [Gregale](/pricing), multiply hours by the billed memory in MB and
divide by 1,024. Hobby covers up to five apps sharing the allowance.

[Railway Free](https://docs.railway.com/pricing/free-plan) stops at $5 of
monthly usage. Hours alone won’t tell you the cost because CPU and memory
usage vary. [Railway Hobby](https://docs.railway.com/pricing/plans) costs
$5 a month and includes $5 of usage. If your resources cost $8, the total
is $8. For a comparison based on request frequency, see
[three monthly bills for the same API](/articles/which-hosting-platforms-scale-to-zero#three-monthly-bills-worked-out).

If your container runs all month instead, the lowest paid prices we found on
December 23, 2026 for 512 MB were $3.69 on Fly.io, $4 for a small DigitalOcean
server and $5 on Railway or DigitalOcean App Platform. [Docker hosting
compared](/articles/deploy-docker-container-scale-to-zero-no-rewrite) has nine
hosts, with what each one does with your files.

## Free Docker hosts compared

| Free plan                | How a container gets there                                | What you get                                                                                     | While the container is idle                                                            | The catch                                                                                                   |
| ------------------------ | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| **Gregale Free**         | An image from a registry or your machine, or a Dockerfile | 1 app with 256 MB and 20 GB-RAM-hours a month, requests up to 30 seconds                         | Parks after 1 minute; our parked image sent its first byte in 162 to 249 ms            | Images up to 256 MB, HTTP only                                                                              |
| Render Free              | A Dockerfile, or a prebuilt image from a registry         | 512 MB, and 750 instance hours a month per workspace                                             | Spins down after 15 minutes without inbound traffic; about a minute to wake            | Local files are lost at every spin-down                                                                     |
| Koyeb Free Instance      | An image from a public or private registry                | 1 web service with 512 MB and 0.1 vCPU, in Frankfurt or Washington, D.C.                         | Scales to zero after 1 hour without traffic; Koyeb’s default wake takes 1 to 5 seconds | One per organization, meant for testing; no volumes; new accounts must subscribe to Pro ($29 a month) first |
| Google Cloud Run         | A container image                                         | 180,000 vCPU-seconds, 360,000 GiB-seconds and 2 million requests a month                         | Scales to zero; the next request starts a container                                    | Sign-up needs a card, and usage past the free tier is billed                                                |
| Azure Container Apps     | A container image                                         | 180,000 vCPU-seconds, 360,000 GiB-seconds and 2 million requests a month per subscription        | Can scale to zero on the Consumption plan                                              | Usage past the free grant is billed per second                                                              |
| Vercel Hobby             | A root Dockerfile, on the Container runtime in beta       | 4 hours of Active CPU, 360 GB-hours of memory and 1 million invocations; every instance has 2 GB | A production instance stops after 5 minutes without traffic                            | Beta; the image must serve HTTP on port 80 unless you set `PORT`                                            |
| Railway Free             | A Dockerfile, or a public Docker image                    | $5 of usage a month, up to 3 services with 0.5 GB and 1 vCPU each                                | Sleeps 5 to 10 minutes after its last outbound traffic                                 | Services stop until the next billing cycle when the $5 runs out                                             |
| Fly.io Free plan         | A Dockerfile, deployed with `fly launch`                  | $5 of usage a month with a card ($1 once, for 7 days, without one)                               | Runs all the time ($2.19 a month for 256 MB), or stops when idle                       | Past $5 the whole month is billed                                                                           |
| Oracle Cloud Always Free | Docker on VMs of your own                                 | 2 AMD micro VMs with 1 GB each, and Arm VMs with up to 12 GB                                     | Always on                                                                              | You install Docker, a reverse proxy, TLS and updates; Oracle may reclaim an idle VM                         |

Two hosts people expect on this list aren’t free for Docker. Hugging Face’s
CPU Basic hardware (2 vCPU, 16 GB) still has no hourly cost, but creating a
Docker Space now needs a paid plan: PRO, at $9 a month, for a personal
account. Heroku has had no free plan since November 2022, and its cheapest
dyno, Eco, costs $5 a month and sleeps after 30 minutes.

## Which one fits your container

- **A large image or a memory-hungry app.** Render and Koyeb give 512 MB,
  Vercel’s instances have 2 GB, and Cloud Run and Azure let you choose the
  size and bill it against the free tier. Gregale Free takes images up to
  256 MB and runs them in 256 MB.
- **An API that is idle most of the day but must answer quickly.** Pick a
  host that wakes in seconds or less: Gregale, Cloud Run, Azure, Vercel or
  Koyeb. On a host that starts a fresh container, the wake includes your
  app’s own startup; Render’s minute-long wake is the one callers notice.
- **A container that must run all the time,** such as a worker or a bot
  holding a connection. Fly.io and Oracle run one all month for free, and
  Railway Free runs one while it keeps sending traffic.
- **Several containers from a `docker-compose.yml`.** Most free plans run
  one service. Our [Docker Compose deploy guide](/articles/deploy-docker-compose-app-to-production)
  covers moving a Compose app to production.

## What happens when the free part runs out

- **Some bill you.** Cloud Run, Azure Container Apps and AWS Lambda give an allowance and
  charge the card past it. Fly.io bills the whole month from the first cent once you pass $5.
- **Some stop.** Railway Free, Cloudflare Workers Free and Gregale Free stop the app until the
  next period. Render without a card on file suspends the free services.
- **Free databases are separate.** Neon Free has 1 GB per project and sleeps after five idle
  minutes. Render's free Postgres is deleted 14 days after it expires on day 30. Gregale has no
  managed Postgres on Free.

## Will my API stay within Gregale Free?

**A 256 MB API fits at 1,000 requests a day and exceeds Free at 5,400.** The plan limits running
time and memory, not requests. Take evenly spaced requests at 1.75 billed seconds each, as in our
[FastAPI test](/research/intermittent-fastapi-cost-2026-11-24), with 8 MB of overhead:

- **1,000 a day** use 3.76 of the 20 GB-RAM-hours in 30 days.
- **5,400 a day** run for 78.75 hours. That times 264 and divided by 1,024 is 20.30, just over.
- **6,000 a day** use 22.56.

The most that fits is 5,319 a day. Requests that arrive together share the same running time, so
bursts cost less. Leave room for slow requests and background work. The
[pricing page](/pricing#free-api-compute) shows the same sums.

## Where Gregale fits

Gregale runs stateless Linux/amd64 HTTP containers. Deploy an image from a
registry (`gregale deploy --image`), upload a local image (`--local-image`)
or let Gregale build your Dockerfile.
The Free plan gives you 1 app with 256 MB and 20 GB-RAM-hours a month, takes
images up to 256 MB, and allows requests up to 30 seconds. An app parks after
1 minute idle and holds no memory while parked. With
[scale-to-zero API hosting](/solutions/scale-to-zero-apis), only time spent
running counts toward the 20 GB-RAM-hours.

If you already have an image, run `gregale deploy check --image IMAGE`
with your image reference in place of `IMAGE`. The [container compatibility guide](/docs/container-compatibility)
covers the port, architecture and filesystem checks.

On December 4, 2026 we deployed the public `traefik/whoami` image from
Docker Hub, pinned by digest, with `gregale deploy --image`.
Gregale picked up the image’s port 80, and the deploy finished in 35 seconds.
It ran at 256 MB, the Free plan’s size, and we parked it before each of 6
requests:

- **Inside Gregale:** the snapshot restored in 55 to 75 ms, and the first
  byte of the response left 162 to 249 ms after the request reached Gregale,
  by the app’s wake timeline.
- **From a laptop in Istanbul:** a parked app answered in 0.63 to 0.72
  seconds end to end, against 0.47 to 0.49 seconds once it was running.
- **Cold boot without a snapshot, 3 runs:** 0.31 to 0.33 seconds to the
  first passing readiness check. That is a small Go binary; a heavier image
  takes longer, as our [Spring Boot test](/articles/cold-start-times-by-language)
  shows, which is why a parked app wakes from its snapshot instead.

Our [container compatibility](/docs/container-compatibility) docs cover
private registries, local images and checking an image boots before you
deploy it, and our [Docker hosting guide](/articles/deploy-docker-container-scale-to-zero-no-rewrite)
walks through a deploy.

Hobby, at $10 a month, adds 5 apps with 512 MB each and images up to
512 MB, with crons, WebSockets, a managed Postgres database and requests up
to 1 minute.

## What we verified

We calculated the 100-hour examples from Cloud Run and Gregale prices and
checked Railway’s subscription terms on December 13, 2026. We tested wake
times on Gregale only and deleted the test app afterward.

_Gregale publishes this page. The hosts’ Docker support and free plans were
checked on their own pages on December 4, 2026:
[Render Docker](https://render.com/docs/docker),
[Render prebuilt images](https://render.com/docs/deploying-an-image),
[Render free instances](https://render.com/docs/free),
[Koyeb prebuilt images](https://www.koyeb.com/docs/build-and-deploy/prebuilt-docker-images),
[Koyeb Instances](https://www.koyeb.com/docs/reference/instances),
[Koyeb Scale-to-Zero](https://www.koyeb.com/docs/run-and-scale/scale-to-zero),
[Cloud Run pricing](https://cloud.google.com/run/pricing),
[Azure Container Apps pricing](https://azure.microsoft.com/en-us/pricing/details/container-apps/),
[Railway services](https://docs.railway.com/guides/services),
[Railway’s Free plan](https://docs.railway.com/pricing/free-plan),
[Fly.io Dockerfile deploys](https://fly.io/docs/languages-and-frameworks/dockerfile/),
[Fly.io pricing](https://fly.io/docs/about/pricing/),
[Hugging Face Spaces](https://huggingface.co/docs/hub/spaces-overview) and
[Docker Spaces](https://huggingface.co/docs/hub/spaces-sdks-docker).
Vercel’s Container runtime comes from our
[Vercel page](/articles/can-vercel-run-python-go-docker) (December 3), and
Hugging Face’s PRO price from our page on
[Gradio hosting](/articles/host-gradio-demo-scale-to-zero). Oracle’s Always
Free VMs were checked on Oracle’s own pages on November 28. Gregale’s come
from its [plans page](/docs/plans), and its numbers from a test we ran on
December 4._
