**The closest alternative to Azure Container Apps is Google Cloud Run: the same free
allowance, the same scale to zero, and nearly the same rates. To leave the big clouds and
their setup (Azure IAM, Container Registry, Bicep) behind, pick Render for fixed prices,
Railway for usage billing, Fly.io for servers with disks, or Gregale for an API and Postgres
that scale to zero together. If you want to stay on Azure, App Service is simpler and AKS
gives you Kubernetes itself. If only cold starts bother you, set `minReplicas` to 1 before
you move.**

| What you want to change                              | Start with                                                                                    |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| The cloud, not the model                             | [Google Cloud Run](#google-cloud-run)                                                         |
| Cold starts                                          | [Fix them on Container Apps](#fix-slow-cold-starts-first), or a host with always-on instances |
| Too many Azure resources for one API and a database  | [Render](#render), [Railway](#railway) or [Gregale](#gregale)                                 |
| One website or API, and you stay on Azure            | [Azure App Service](#alternatives-inside-azure)                                               |
| You need the Kubernetes API, operators or DaemonSets | [Azure Kubernetes Service](#alternatives-inside-azure)                                        |
| Requests longer than 4 minutes                       | [Cloud Run](#google-cloud-run), up to 60 minutes, or [Render](#render)                        |
| Files that survive a restart, on a fast disk         | [Fly.io](#flyio)                                                                              |

_Gregale publishes this page. Prices and limits come from each vendor's own pages, checked
on December 25, 2026. Azure prices are for East US on the Consumption plan._

## Azure Container Apps vs alternatives

| Platform                 | Free each month                                               | Price past the free part                            | Scale to zero                       | Postgres                                | What you set up                                 |
| ------------------------ | ------------------------------------------------------------- | --------------------------------------------------- | ----------------------------------- | --------------------------------------- | ----------------------------------------------- |
| **Azure Container Apps** | 180,000 vCPU-seconds, 360,000 GiB-seconds, 2 million requests | $0.000024 a vCPU-second, $0.000003 a GiB-second     | Yes, with `minReplicas: 0`          | Azure Database for PostgreSQL, separate | Resource group, environment, registry, identity |
| **Google Cloud Run**     | 180,000 vCPU-seconds, 360,000 GiB-seconds, 2 million requests | $0.000024 a vCPU-second, $0.0000025 a GiB-second    | Yes                                 | Cloud SQL, separate                     | Project, Artifact Registry, IAM                 |
| **Azure App Service**    | Free plan for trials, not for production                      | A plan by the hour: B1 on Linux is $12.41 a month   | No                                  | Azure Database for PostgreSQL, separate | A plan and an app                               |
| **Render**               | Free web services that sleep                                  | $7 a month for 512 MB                               | Free services only                  | From $6 a month                         | A Git repository                                |
| **Railway**              | $5 of usage                                                   | About $10 per GB of memory and $20 per vCPU a month | With the Serverless setting         | One click, billed by usage              | A Git repository                                |
| **Fly.io**               | $5 of usage once you add a card                               | From $2.19 a month for 256 MB                       | Machines stop or suspend            | From $4 a month                         | A Dockerfile and `fly.toml`                     |
| **Gregale**              | 1 app with 256 MB and 20 GB-RAM-hours                         | Hobby is $10 a month for 5 apps                     | Yes, about a second after a request | Included from Hobby                     | A repository, Dockerfile or image               |

## Stay on Azure Container Apps when

- the app has to reach other things inside an Azure virtual network, or sign in to them with
  a managed identity;
- replicas should follow a queue: KEDA rules scale on Azure Service Bus, Event Hubs, Kafka
  and more, not only on requests;
- you use Dapr, revisions with a traffic split, or jobs that start on an event;
- your company already has an Azure agreement and the bill disappears into it.

It is also low-priced for quiet apps. One container with 0.5 vCPU and 1 GiB that is busy 8
hours a day costs about $8 a month after the free part, by our count in
[Container Apps or App Service for one container](/articles/azure-container-apps-vs-app-service).

## Fix slow cold starts first

This is the most common complaint, and part of it is in your hands. When an app has scaled to
zero, the next request waits while Azure pulls the image, finds a machine and starts your
code. In this order:

1. **Make the image smaller.** Use a slim base image and leave build tools out of the final
   stage.
2. **Keep the registry in the same region** as the Container Apps environment. Microsoft
   recommends this first for the pull.
3. **Listen early.** Open the port as soon as the process starts, and load the rest after.
4. **Keep one replica:**

   ```bash
   az containerapp update --name my-api --resource-group my-group --min-replicas 1
   ```

With 0.25 vCPU and 0.5 GiB, one replica that is idle all month costs about $4 after the
free allowance, since idle vCPU time is $0.000003 a second. It only counts as idle when it handles no
requests and uses almost no CPU, so an app that polls a queue pays the full rate, about
$14.

## Why teams leave Container Apps

- **One app is several resources.** A resource group, an environment, a registry, an identity
  that may pull from it, and usually a log workspace come before the first request.
- **Four minutes is the limit for a request.** The HTTP ingress times out after 240 seconds. A long
  report or a slow AI answer needs a job, or a stream that starts early.
- **The database is a project of its own.** Azure Database for PostgreSQL has its own size,
  firewall and bill, and it doesn't sleep with the app.
- **The bill has many lines.** Compute, requests, registry, logs and database are priced
  apart.

## Alternatives inside Azure

You may not have to leave Azure at all:

- **Azure App Service** runs one website or API on a plan with an hourly price. No cold
  start on Basic and above with Always On set, and slots let you swap releases from the Standard
  tier up. It doesn't scale to zero.
- **Azure Kubernetes Service** gives you the Kubernetes API that Container Apps hides. Choose
  it when you need operators, DaemonSets or your own network plugin, and have someone to run
  it.
- **Azure Functions** fits code that starts on an event and ends. Container Apps can host
  functions too.
- **Azure Container Instances** starts a single container with no scaling, load balancer or
  certificate. It is a building block for short tasks.

## Alternatives outside Azure

### Google Cloud Run

Nearly the same product on another cloud. A container that listens on `PORT` moves without
code changes, and traffic can be split between revisions.

- **Better than Container Apps when:** requests run longer than 4 minutes, you want 40 or
  more regions, or your team already knows Google Cloud.
- **Watch out for:** you trade one cloud's setup for another's.
  [Cloud Run alternatives](/articles/cloud-run-alternatives) lists what people miss there.

### Render

Web services, workers, cron jobs and Postgres with a fixed price each, deployed from Git. A
web request may take up to 100 minutes.

- **Better than Container Apps when:** you want no cold starts and a bill you can predict:
  $7 for the service and $6 for Postgres.
- **Watch out for:** paid services never scale to zero, and there is no private link into an
  Azure network.

### Railway

Services and databases on one canvas, billed for the memory and CPU they use. The database
is connected to the app when you add it.

- **Better than Container Apps when:** speed of setup matters more than cloud policy.
- **Watch out for:** services bill all month unless Serverless is on.

### Fly.io

Your container runs as a small virtual machine that can keep a volume, stop when idle and
start on a request.

- **Better than Container Apps when:** you need a real disk, raw TCP or full control of each
  machine.
- **Watch out for:** six regions remain from early 2027, and none is in an Azure network.

### Gregale

Runs a repository, Dockerfile or image as Firecracker microVMs. An app pauses about a second
after its last request, and a parked one came back from its snapshot in 56 to 83 ms on the
server in our tests. PostgreSQL with a 7-day restore window is part of the Hobby plan, so app and
database are one bill with a spend cap. For calls to other APIs, the app can use a
[key it never sees](/features/zero-secret-outbound).

- **Better than Container Apps when:** you run a few small APIs with Postgres, and nobody on
  the team wants to look after Azure.
- **Watch out for:** one region, near Montreal, and no Azure virtual network, Entra ID, GPUs
  or KEDA. The free allowance is much smaller than Azure's, and a request can last 1 minute
  on Hobby, 5 on Pro and 15 on Scale.

## What changes when you move a container app

| On Container Apps                 | What to do                                                                                  |
| --------------------------------- | ------------------------------------------------------------------------------------------- |
| `targetPort`                      | Most hosts set `PORT`. Read it, and listen on 0.0.0.0                                       |
| Image in Azure Container Registry | Give the new host a pull token, or build from Git instead                                   |
| Secrets and Key Vault references  | Copy the values into the new host's secrets. References don't work outside Azure            |
| Managed identity                  | Replace it with a key or a connection string for each Azure service you still call          |
| KEDA scale rules                  | Only request-based scaling carries over. A queue consumer becomes an always-on worker       |
| Dapr sidecar                      | Call the service or broker directly from your code                                          |
| Revisions with a traffic split    | Cloud Run has the same. Gregale does it for each release, and the others switch all at once |
| Container Apps jobs               | Cloud Run jobs, or cron jobs on Render and Railway                                          |

Deploy the same image on the new host first, and compare answers on its test address before
you change DNS. To try that on Gregale:

```bash
gregale deploy check --image ghcr.io/acme/api@sha256:<digest>
gregale deploy --name my-api --image ghcr.io/acme/api@sha256:<digest>
```

[Container compatibility](/docs/container-compatibility) lists what the image needs, and
[pricing](/pricing) has the plans.

## Sources

Checked on December 25, 2026:
[Azure Container Apps pricing](https://azure.microsoft.com/en-us/pricing/details/container-apps/),
[Container Apps billing](https://learn.microsoft.com/en-us/azure/container-apps/billing),
[Container Apps scaling](https://learn.microsoft.com/en-us/azure/container-apps/scale-app),
[Container Apps ingress](https://learn.microsoft.com/en-us/azure/container-apps/ingress-overview),
[cold starts on Container Apps](https://learn.microsoft.com/en-us/azure/container-apps/cold-start),
[Azure container options compared](https://learn.microsoft.com/en-us/azure/container-apps/compare-options),
[Azure App Service pricing](https://azure.microsoft.com/en-us/pricing/details/app-service/linux/),
[Google Cloud Run pricing](https://cloud.google.com/run/pricing),
[Render pricing](https://render.com/pricing),
[Railway pricing](https://railway.com/pricing),
[Fly.io pricing](https://fly.io/docs/about/pricing/),
[Gregale pricing](/pricing).
