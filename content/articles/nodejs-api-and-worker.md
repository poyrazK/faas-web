**On Gregale you run a Node.js API and its worker from one Compose file, with one command.**
Each of them gets its own small machine. So a worker that runs out of memory doesn't take the
API down with it. And when there is nothing to do, the API, the worker and the database all go
to sleep.

We deployed our [open example](https://github.com/gregale-dev/node-api-worker) on December 26,
2026: an Express API, a worker and a job queue in Postgres. Then we tried to break it:

| What we did                                    | What happened                                                                       |
| ---------------------------------------------- | ----------------------------------------------------------------------------------- |
| Sent 20 jobs                                   | 3 seconds after the last one, all 20 were done                                      |
| Sent a job with a bug that eats all the memory | The worker ran out of its 128 MB and stopped. A fresh one started with the next job |
| Kept calling the API while that happened       | 35 of 35 requests were answered                                                     |
| Sent five more jobs right after the crash      | All five were done                                                                  |
| Left it alone for 20 minutes                   | API, worker and database were asleep                                                |
| Sent one more job                              | Everything woke up. The job was done after 4 seconds                                |

On one shared server, that bad job would have fought with the API for the same memory.

We sent the bad job twice. The first time, a new version of the worker was still being rolled out.
Gregale stopped that release, and the version before it did the work.

## The Compose file

This is the short version. The [full file](https://github.com/gregale-dev/node-api-worker/blob/main/compose.yaml)
also has the values that `docker compose up` needs on your laptop.

```yaml
# compose.yaml
services:
  migrate:
    build: .
    command: node src/migrate.js
  api:
    build: .
    command: node src/api.js
    ports: ['3000:3000']
    mem_limit: 128m
    environment:
      WORKER_URL: http://worker:8080
    depends_on:
      migrate: { condition: service_completed_successfully }
      worker: { condition: service_started }
  worker:
    build: .
    command: node src/worker.js
    expose: ['8080']
    mem_limit: 128m
  db:
    image: postgres:17
```

```bash
gregale deploy --project --dry-run   # what will become what
gregale deploy --project
```

- **`api`** has `ports:`, so it gets a public address.
- **`worker`** has none, so nobody outside can reach it. The API calls it at `WORKER_URL`.
- **`db`** becomes a managed PostgreSQL database. Both services get its address as
  `DATABASE_URL`.
- **`migrate`** runs before each new version of the API goes online. If it fails, the old
  version stays.

## Two things that stopped our first try

**The migration couldn't create its table.** Your app gets a login that reads and writes rows
but can't create tables. Give the migration its own login, and deploy again:

```bash
gregale postgres attach DATABASE API_APP --env MIGRATION_DATABASE_URL --access migration
```

The example already uses that login when it is there. The running API and the worker never see
it.

**Our account had no database left.** The plan said so in one line, "the plan's database limit
is reached", and the deploy went on without one. Then the migration couldn't connect. Read the
`--dry-run` output before you type `yes`. Hobby includes 1 database, Pro and Scale more.

## Where the worker gets its jobs

- **From Postgres.** The example does this, and so do pg-boss and Graphile Worker. The jobs are
  in the database you already have, so they are in its backups too.
- **From Redis,** for example with BullMQ. Gregale has a [managed Redis](/docs/redis) (beta, on
  Hobby and above).

Most queue libraries ask for new jobs every second or so. That keeps the worker and the database
awake all day. The example does it the other way round: the API stores the job and then calls
the worker. That call wakes it up.

**What happened to the bad job?** It stays marked as running. After five minutes it counts as
lost, and the next cleanup puts it back in line. After five tries it is marked as failed. You
start the cleanup with a [schedule](/docs/crons), and its README has the command.

## Keep both on the same version

The API and the worker share code, so they should change together. If the worker's new version
must wait for the API's, say so:

```yaml
worker:
  depends_on:
    api: { condition: service_healthy }
```

If the API's new version then fails, the worker's isn't released either. We tried that with
three services and one broken release:
[release several services together](/articles/atomic-multi-service-releases).

## What two small processes cost

An API and a worker that are on all the time, before a database. Prices checked on December 26, 2026:

| Platform                      | API + worker, smallest size that stays on | Good to know                                                                           |
| ----------------------------- | ----------------------------------------- | -------------------------------------------------------------------------------------- |
| **Fly.io**                    | 2 × $2.19 = $4.38 a month (256 MB each)   | The lowest price. Managed Postgres starts at $4 a month                                |
| **Railway**                   | $5 a month, counted toward your usage     | Two services with 256 MB each use about $5 of memory a month, plus CPU                 |
| **Gregale**                   | Gregale Hobby: $10 a month for 5 apps     | With 1 managed PostgreSQL database. A sleeping app or worker uses nothing              |
| **DigitalOcean App Platform** | 2 × $5 = $10 a month (512 MB each)        | The free tier is for static sites                                                      |
| **Render**                    | 2 × $7 = $14 a month (512 MB each)        | Render Postgres starts at $6 a month                                                   |
| **Heroku**                    | 2 × $7 = $14 a month (512 MB each, Basic) | Eco dynos cost $5 for all of them together, but sleep after 30 minutes without traffic |

Hobby includes 200 GB-RAM-hours a month. Two processes with 128 MB that never sleep would use
about 190 of them. Ours sleep, so they use far less. After that it costs
$0.05 per GB-RAM-hour, up to a limit that you set.

If the lowest price for two machines that are always on is all you need, take Fly.io. Gregale is
for you if the API, the worker and the database should come from one file, sleep when they are
idle and go back to the old version when a release fails.

Sources: [Fly.io pricing](https://docs.fly.io/about/pricing),
[Fly.io Managed Postgres](https://docs.fly.io/postgres),
[Railway pricing](https://railway.com/pricing),
[DigitalOcean App Platform pricing](https://docs.digitalocean.com/products/app-platform/details/pricing/),
[Render pricing](https://render.com/pricing), [Heroku pricing](https://www.heroku.com/pricing/).

## Related

- [Put a Docker Compose app online](/articles/deploy-docker-compose-app-to-production)
- [Release several services together](/articles/atomic-multi-service-releases)
- [Wake services together](/articles/chained-cold-starts-wake-services-together)
- [Docs: apps with several services](/docs/multi-service) and
  [deploy an Express app](/docs/deploy-express)
