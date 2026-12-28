**PaaS (platform as a service) is a kind of cloud service where you hand the
provider your application and it runs it for you.** You push code or a
container image; the platform builds it, runs it on its servers, gives it an
HTTPS address, restarts it when it crashes and scales it with traffic. You
don't manage servers, operating systems or networks. Heroku, Render,
Railway, Fly.io, Google App Engine and Gregale are platforms of this kind.

The standard definition comes from NIST's _Definition of Cloud Computing_
(SP 800-145, September 2011). It describes PaaS as the ability to deploy
"consumer-created or acquired applications" built with the languages and
tools the provider supports. The consumer controls the deployed applications
and possibly the hosting environment's settings, and doesn't manage the
underlying network, servers, operating systems or storage.

## What a PaaS does for you

A typical platform takes care of:

- **Build:** turning source code into something runnable, by detecting the
  language or reading a `Dockerfile` or `Procfile`.
- **Run:** starting the app, restarting it after a crash, and replacing
  machines that fail.
- **Network:** a public URL with TLS, custom domains and load balancing.
- **Scale:** more instances when traffic grows, fewer when it falls.
- **Deploy:** new releases without downtime, and a way to roll back.
- **Operate:** logs, metrics and alerts, plus add-ons such as databases,
  caches, queues and scheduled jobs.

You still own the code and its dependencies, your data and schema, your
configuration and secrets, and how much capacity you pay for.

## IaaS vs PaaS vs SaaS vs serverless

NIST names three service models: Infrastructure as a Service, Platform as a
Service and Software as a Service. Serverless functions came later and sit
next to PaaS, with even less to manage.

|                  | IaaS                                    | PaaS                                      | Serverless functions (FaaS)    | SaaS                     |
| ---------------- | --------------------------------------- | ----------------------------------------- | ------------------------------ | ------------------------ |
| You provide      | Machines you configure, and your app    | An application                            | Functions                      | Nothing to deploy        |
| You manage       | OS, runtime, scaling, deploys, your app | Your app and its settings                 | Your function code             | Settings and data        |
| Provider manages | Hardware, network, virtualization       | Plus OS, runtime, scaling, deploys        | Plus servers per request       | The whole application    |
| Typical billing  | Per VM, by size and hours running       | Per instance, often a fixed monthly price | Per request and execution time | Per user or per plan     |
| Examples         | AWS EC2, Google Compute Engine, Hetzner | Heroku, Render, Railway, App Engine       | AWS Lambda, Cloudflare Workers | Gmail, Slack, Salesforce |

The lines blur. Google Cloud Run runs containers with serverless billing, and
some platforms, Gregale among them, run whole apps but stop them when idle,
so an app is billed like a function and deployed like a PaaS app.

## Examples of PaaS

| Platform                  | What it is                                                                                   |
| ------------------------- | -------------------------------------------------------------------------------------------- |
| **Heroku**                | The original Git-push PaaS, owned by Salesforce. Its free plans ended on 28 November 2022    |
| **Render**                | Git deploys, managed Postgres and a fixed monthly price per instance                         |
| **Railway**               | One-click databases next to your services, billed by usage                                   |
| **Fly.io**                | Apps run as Machines you place in many regions                                               |
| **Google App Engine**     | Google's managed platform for web apps; Cloud Run is its container counterpart               |
| **AWS Elastic Beanstalk** | AWS's own PaaS: upload your code and it runs the app on EC2 instances it manages             |
| **Azure App Service**     | Microsoft's platform for web apps and APIs                                                   |
| **Dokku, Coolify**        | Open-source PaaS software you install on your own server                                     |
| **Gregale**               | Each app in its own microVM that pauses when idle, with Postgres, crons and gradual releases |

[Heroku alternatives](/articles/heroku-alternatives) compares the hosted
ones in detail, and [Render vs Railway vs Fly.io](/articles/flyio-alternatives#render-railway-or-flyio)
puts three of them side by side.

## Pros and cons of PaaS

**Why teams choose a PaaS:**

- You ship the same day, without writing infrastructure code or learning a
  cloud console.
- Patching the OS and runtime, replacing failed machines and renewing TLS
  certificates are the provider's job.
- Scaling, deploys and rollbacks come built in.

**What you give up:**

- **Control.** You can't pick the kernel, install system services or run
  privileged processes, and custom networking is limited to what the
  platform offers.
- **Limits.** Platforms cap request time, memory and payload size. A request
  over the limit fails, often as a [504 Gateway Timeout](/articles/504-gateway-timeout).
- **Lock-in.** Platform-specific config files and add-ons take work to move.
  Apps that build from a standard `Dockerfile` move more easily.
- **Cost at scale.** You pay for the convenience. Instances billed by the
  month cost the same whether they serve traffic or sit idle, which is why
  [scale-to-zero pricing](/articles/which-hosting-platforms-scale-to-zero#three-monthly-bills-worked-out) matters
  for apps with quiet hours.

## When a PaaS is the right choice

- **Use a PaaS** for web apps, APIs, workers and scheduled jobs when your team
  would rather build features than run servers. This covers most startups
  and most internal tools.
- **Use IaaS or Kubernetes** when you need control the platform doesn't give,
  have a platform team to run it, or run steady workloads big enough that
  owning the servers costs less.
- **Use serverless functions** for small, event-driven pieces of code with
  spiky traffic, as long as their execution limits fit your work.

Kubernetes itself isn't a PaaS. It orchestrates containers, and you still
decide how to build, deploy, expose and scale them. Several platforms are
built on top of it to give teams a PaaS experience.

## Gregale as a PaaS

Gregale keeps the PaaS workflow: `gregale deploy` from your terminal, a push
to GitHub, or a `Procfile` or `Dockerfile` it reads as they are. Each app
instance runs in its own Firecracker microVM and pauses about a second after
its last request. An idle app stops billing, and the next request wakes it. Every production release goes to 1% of traffic first, then 10%, 50% and
100%, and rolls back on its own if 5xx errors rise. Managed PostgreSQL,
object storage, crons, workflows and MCP server hosting are built in.
[Get started](/docs/getting-started) with a first deploy.

Sources: NIST [SP 800-145, The NIST Definition of Cloud Computing](https://csrc.nist.gov/pubs/sp/800/145/final)
(September 2011) and Heroku's
[announcement of the end of its free plans](https://www.heroku.com/blog/next-chapter/),
checked on 8 December 2026.

For container teams choosing between a PaaS and serverless containers, [PaaS or CaaS](/articles/paas-vs-caas-container-teams) lists who owns ingress, scaling, patching, rollback and recovery.
