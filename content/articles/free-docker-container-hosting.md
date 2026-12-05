**You can run a Docker container for free on Render, Google Cloud Run, Azure Container Apps, Vercel, Railway, Fly.io, Oracle Cloud or Gregale.
They differ in how much memory a free container gets and what happens while
it sits idle. Render stops it after 15 minutes and takes about a minute to
start it again. Koyeb still has a Free Instance, but new Koyeb accounts must
subscribe to Pro ($29 a month) first. Cloud Run and Azure scale to zero and start a container on the
next request. Gregale parks it after a minute, and in our test a parked
Docker Hub image sent its first byte about 0.2 seconds after a request
reached it. Hugging Face and Heroku no longer run a Docker container for
free.**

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
Oracle’s Always Free VMs and Hugging Face’s PRO price from our pages on
[free backend tiers](/articles/free-backend-hosting-tiers-compared) and
[Gradio hosting](/articles/host-gradio-demo-scale-to-zero). Gregale’s come
from its [plans page](/docs/plans), and its numbers from a test we ran on
December 4._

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

## Where Gregale fits

Gregale runs any Linux/amd64 image that serves HTTP, without rewriting it as
a function: an image from a registry (`gregale deploy --image`), one that
exists only on your machine (`--local-image`), or a Dockerfile it builds.
The Free plan gives you 1 app with 256 MB and 20 GB-RAM-hours a month, takes
images up to 256 MB, and allows requests up to 30 seconds. An app parks after
1 minute idle and holds no memory while parked, so the 20 GB-RAM-hours go to
the time it actually runs.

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
deploy it, and our [Docker container guide](/articles/deploy-docker-container-scale-to-zero-no-rewrite)
walks through a deploy.

Hobby, at $10 a month, adds 5 apps with 512 MB each and images up to
512 MB, with crons, WebSockets, a managed Postgres database and requests up
to 1 minute.

## What we verified

The hosts’ pages on the dates above. We didn’t deploy a container to the
other hosts for this page. Gregale’s plans are from its plans page on
December 4, 2026, and the numbers from our own test that day, after which we
deleted the test app.
