**For an app in two regions with a standby database, Fly.io and Hetzner
Cloud cost about the same: $112 a month on Fly.io with a highly available
Managed Postgres cluster, and €117 a month (excluding VAT) on Hetzner with
your own Postgres replica. Fly.io routes users to the nearest healthy region
and fails the database over for you, but only inside one region. On
Hetzner a cross-region failover is a DNS change and a replica promotion that
you script and rehearse.**

| Two regions plus standby, Dec 2026 | Fly.io (iad and fra)                                         | Hetzner (Ashburn and Nuremberg)                              |
| ---------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------ |
| App servers                        | 2 × shared-cpu-2x, 2 GB: $26.78                              | CPX21 in Ashburn €32.49, CPX22 in Nuremberg €16.99           |
| Database                           | Managed Postgres Starter, HA, 10 GB: $74.80                  | Primary CPX22 €16.99 plus replica CPX21 €32.49, you run both |
| Backups                            | Included in Managed Postgres                                 | Daily server backups at 20% of the server price: €3.40       |
| Load balancing                     | Fly's proxy, included                                        | LB11 in each region: €14.98                                  |
| Traffic                            | 500 GB at $0.02/GB: $10                                      | Included (20 TB in the EU, 2 TB in the US per server)        |
| **Monthly**                        | **About $112**                                               | **About €117, excl. VAT**                                    |
| Region-wide failure                | App keeps serving reads elsewhere; database is in one region | You move DNS and promote the replica                         |

## What we compared

On 21 December 2026 we priced the same layout from both providers' public
price lists: one app server in a US East and an EU region, a primary
database in one, a standby in the other, backups and a load balancer. Fly.io
prices are in US dollars, Hetzner's in euros before VAT. We didn't run a
failover drill on either; the steps below come from each provider's
documentation.

Hetzner's US servers cost more than its EU ones: a CPX21 (3 vCPU, 4 GB) is
€32.49 in Ashburn and Hillsboro, while a CPX22 (2 vCPU, 4 GB) is €16.99 in
Nuremberg. Traffic past the included amount is billed per TB.

## Why failover differs

### Routing between regions

Fly.io answers on shared anycast addresses and its proxy sends each request
to a region with a running Machine, so losing one region's app Machines
moves users to the other without a DNS change. A Hetzner [Floating
IP](https://docs.hetzner.com/cloud/floating-ips/overview/) moves between
servers only inside one network zone, and Ashburn and Nuremberg are in
different zones. Cross-region failover is a DNS record with a short TTL,
changed by you or by a health-checked DNS service.

### The database stays in one place on both

Fly.io's [Managed
Postgres](https://fly.io/docs/mpg/) includes high availability with
automatic failover and backups on every plan, inside the region you create
it in. The Starter plan (2 GB) is $72 a month plus $0.28 per GB stored. If
that region goes down, your second region can still serve cached pages but
can't write. On Hetzner the standby is yours: streaming replication, a
promotion command, repointing the app and rebuilding the old primary as the
new replica. With asynchronous replication, whatever hadn't reached the
replica is lost.

### Volumes don't replicate

Running Postgres yourself on Fly.io volumes moves you into Hetzner's
position. A [Fly volume](https://fly.io/docs/volumes/overview/) is a slice
of one server's NVMe drive, attached to one Machine; Fly.io doesn't copy it
anywhere, and daily snapshots are kept for 5 days by default. Hetzner's
server backups likewise skip attached volumes.

## Admin time

| Task                             | Fly.io with Managed Postgres | Hetzner                                       |
| -------------------------------- | ---------------------------- | --------------------------------------------- |
| OS and kernel patches            | Fly.io                       | You                                           |
| TLS certificates                 | Fly.io                       | Load balancer or your proxy, you configure it |
| Database failover in a region    | Fly.io                       | You (Patroni or a runbook)                    |
| Database failover across regions | Not available                | You                                           |
| Backups and restore tests        | Fly.io takes them; you test  | You take them and test them                   |
| Deploys to both regions          | `fly deploy`                 | Your CI, one target per region                |

## Which to pick

- **Fly.io:** you want two regions for latency and don't want to run
  Postgres, and a region-wide database outage is an acceptable risk.
- **Hetzner:** you need the most compute per euro, already run Postgres
  replication, and can rehearse a DNS failover twice a year.

## Verify it

```bash
# Fly.io: see where Machines run and what happens when one region stops
fly status
fly machine stop <id-in-fra>   # then request the app from Europe

# Hetzner: confirm the replica is streaming before you rely on it
psql -c "select client_addr, state, replay_lag from pg_stat_replication;"
```

## On Gregale

On Gregale (we run it), apps and managed Postgres run in one region,
Beauharnois, Canada, with no persistent volumes, so it doesn't cover a
two-region requirement. It fits the single-region part of this layout: apps
pause about a second after their last request, every managed Postgres
database keeps seven days of restore history, and Pro is $30 a month for
25 apps.

Related: [Fly.io alternatives](/articles/flyio-alternatives),
[managed or self-managed Kubernetes](/articles/managed-kubernetes-vs-self-managed-cluster) and
[Coolify or Easypanel on your own server](/articles/coolify-vs-easypanel).

Sources: Fly.io pricing, Managed Postgres, regions and volumes
documentation; Hetzner Cloud server, load balancer, Floating IP, backup and
billing pages, checked 21 December 2026.
