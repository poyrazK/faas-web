**For one container at 0.5 vCPU and 1 GiB that is busy eight hours a day,
Azure Container Apps costs about $8 to $16 a month and App Service costs $57
or more once you need a staging slot. The gap comes from the minimum: Container
Apps can scale to zero or sit at a reduced idle rate, while an App Service
plan bills every hour, and slots need the Standard tier or above. App Service
wins on the release step: a slot swap warms the new build on the same
instances and swaps back in one command.**

| Same container, eastus, 730 hours | Monthly                          | Staging release                             | Idle behavior               |
| --------------------------------- | -------------------------------- | ------------------------------------------- | --------------------------- |
| Container Apps, min replicas 0    | $14.16 ($7.96 after free grants) | Second revision at 0% traffic, label URL    | Scales to zero; cold start  |
| Container Apps, min replicas 1    | $22.10 ($15.90 after grants)     | Same, and the new revision keeps 1 replica  | Idle rate while no requests |
| App Service B1 (Linux)            | $12.41                           | No slots on Basic                           | Billed every hour           |
| App Service P0v3 (Linux)          | $56.58                           | Staging slot on the same plan, no extra fee | Billed every hour           |
| App Service S1 (Linux)            | $69.35                           | Staging slot on the same plan               | Billed every hour           |

## What we modeled

On 21 December 2026 we priced one container in eastus from the Azure
retail prices API: 0.5 vCPU and 1 GiB, busy 8 hours a day, 3 million
requests a month, and a staging release before each production change.

Container Apps' consumption plan charges $0.000024 per vCPU-second while a
replica is active and $0.000003 while it is idle, $0.000003 per GiB-second
in both states, and $0.40 per million requests. Each subscription gets
180,000 vCPU-seconds, 360,000 GiB-seconds and 2 million requests free a
month. App Service Linux plans cost $0.017 an hour for B1, $0.0775 for P0v3,
$0.073 for P0v4 and $0.095 for S1.

A replica counts as idle only when it handles no requests, uses under 0.01
vCPU and receives under 1,000 bytes a second. An app that polls a queue or
holds open connections may never reach the idle rate; at the active rate
all month the same replica costs $39.42.

## Why the two bills differ

### Minimum capacity

Container Apps defaults to a [minimum of 0
replicas](https://learn.microsoft.com/en-us/azure/container-apps/scale-app),
and you pay nothing while scaled to zero. Setting the minimum to 1 removes
the cold start and moves quiet hours to the idle rate. An App Service plan
is a reserved instance: the price is the same at 0 requests and at full
load, and Basic, Standard and Premium [scale out to at most 3, 10 and 30
instances](https://learn.microsoft.com/en-us/azure/app-service/manage-scale-up).

### Scaling signal

Container Apps' HTTP rule adds a replica when concurrent requests pass 10
by default, up to 10 replicas unless you raise it (the limit is 1,000). App
Service scales a whole plan, through autoscale rules on metrics like CPU or
by hand. Both need a tested setting; neither default fits every app.

### Traffic switching

App Service [deployment
slots](https://learn.microsoft.com/en-us/azure/app-service/deploy-staging-slots)
need Standard, Premium or Isolated. A swap restarts the staging slot with
production settings, waits until each instance answers, then switches
routing. Swapping back restores the previous build. A slot can also take a
fixed percentage of production traffic.

Container Apps does the same with revisions: in multiple-revision mode you
set a [weight per
revision](https://learn.microsoft.com/en-us/azure/container-apps/traffic-splitting)
and give the new one a label with its own URL. Each revision scales on its
own, so a new revision with a minimum of 1 adds $0.39 a day at the idle
rate until you deactivate the old one.

## Which to pick

- **Container Apps:** traffic with quiet hours, scale to zero, jobs and
  event-driven scaling in the same environment, and per-second billing.
- **App Service:** steady traffic, slot swaps your team already uses,
  built-in authentication, and a fixed monthly line on the invoice.
- **A dedicated workload profile** in Container Apps adds a $0.10 hourly
  management fee ($73 a month) plus the profile's capacity, so it pays off
  only for several apps or steady load.

## Verify it

```bash
# Container Apps: route 10% to the new revision, then check its label URL
az containerapp revision set-mode -n web -g rg --mode multiple
az containerapp ingress traffic set -n web -g rg \
  --revision-weight web--v1=90 web--v2=10

# App Service: stage, then swap and swap back if needed
az webapp deployment slot swap -n web -g rg --slot staging --target-slot production
```

## On Gregale

On Gregale (we run it), a production release of an app that already serves
traffic goes out as a canary by default: 1%, then 10%, 50% and 100%, rolled
back automatically if the new revision regresses, runs out of memory or
fails its liveness probe. An app pauses about a
second after its last request and paused time isn't billed. Pro is $30 a
month for 25 apps with 1,000 GB-RAM-hours included. It runs in one region,
Beauharnois, Canada, and doesn't connect to Azure virtual networks.

Related: [Azure Container Apps alternatives](/articles/cloud-run-alternatives#leaving-azure-container-apps),
[App Engine or Cloud Run for a Python app](/articles/app-engine-vs-cloud-run-python) and
[PaaS or CaaS for a container team](/articles/paas-vs-caas-container-teams).

Sources: Azure retail prices API for eastus; Azure Container Apps billing,
scaling and traffic-splitting documentation; App Service deployment slots
and scaling documentation, checked 21 December 2026; the cost model
described above.
