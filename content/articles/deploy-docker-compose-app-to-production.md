**To deploy a Docker Compose app to production on Gregale, run `gregale deploy`
in the folder that holds your `compose.yaml`. Gregale reads the file, shows
every service it will create, and asks before it creates anything.** Each
service becomes its own app, a `postgres` container becomes a managed
PostgreSQL database, and a migration service that the app waits for runs
before each release. You don't
rewrite the file into another config format. Any Compose key Gregale can't
apply is named in the plan with the reason, instead of being dropped silently.

## Deploy it

```bash
cd shop                  # the folder with compose.yaml or docker-compose.yml
gregale deploy --diff    # see the plan without changing anything
gregale deploy           # create or update every service, after you confirm
```

In CI, pass `--yes` instead of answering the prompt. Add `--only api,web` or
`--exclude worker` to deploy part of the project. A repository connected to
GitHub deploys the same way without a local checkout:

```bash
gregale deploy --repo octo/shop --ref main --project
```

Gregale reads `compose.yaml` or `docker-compose.yml`, plus
`compose.override.yaml` as `docker compose up` applies it.

To try it on a complete project first, deploy
[gregale-dev/node-api-worker](https://github.com/gregale-dev/node-api-worker):
an Express API, a private worker, a migration step and PostgreSQL in one
`compose.yaml`.

## How your Compose file maps

| In `compose.yaml`                                                    | On Gregale                                                                                                                                |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| A service with `build:` or a stateless `image:`                      | Its own app, deployed in the same plan                                                                                                    |
| `ports:`                                                             | A public URL. The app listens on the container side of the first mapping: `"8080:3000"` sends requests to port 3000                       |
| No `ports:`, called by another service                               | An internal service with no public URL, reached at `http://<name>.internal:10081`; it parks when idle and wakes when called               |
| No `ports:`, called by no one                                        | A background worker that runs all the time                                                                                                |
| A `postgres` service                                                 | A managed PostgreSQL database named `<project>-<service>` (for example `shop-db`) on the image's PostgreSQL major, bound to your services |
| `redis`, `mysql`, `mongo`                                            | Not run as apps. The plan lists each variable that needs a value from an external provider, such as `api.REDIS_URL`                       |
| `depends_on` a step with `condition: service_completed_successfully` | The step runs as the waiting service's release command, before each release goes live                                                     |
| `environment`, `env_file`                                            | Names listed under **Needs a value**. Plain values are imported only with `x-gregale-env-import: true`                                    |
| `volumes`, `tmpfs`                                                   | A warning: no persistent volumes or bind mounts; each start gets a fresh filesystem                                                       |
| `restart`, `networks`, `configs`, `privileged`                       | A warning with the reason for each                                                                                                        |

Keep data in the managed database or in object storage, not in a volume.

## Run database migrations with Docker Compose

Run migrations as a one-off service that the app waits for. Compose starts
the database, waits until it accepts connections, runs the migration to
completion, and only then starts the app:

```yaml
services:
  db:
    image: postgres:17
    environment:
      POSTGRES_USER: app
      POSTGRES_PASSWORD: secret
      POSTGRES_DB: app
    healthcheck:
      test: ['CMD-SHELL', 'pg_isready -U $${POSTGRES_USER} -d $${POSTGRES_DB}']
      interval: 5s
      retries: 10
  migrate:
    build: ./api
    command: npm run migrate
    environment:
      DATABASE_URL: postgres://app:secret@db:5432/app
    depends_on:
      db:
        condition: service_healthy
  api:
    build: ./api
    ports: ['3000:3000']
    environment:
      DATABASE_URL: postgres://app:secret@db:5432/app
    depends_on:
      migrate:
        condition: service_completed_successfully
```

- `condition: service_healthy` waits for the `pg_isready` healthcheck, not
  just for the `db` container to start.
- `condition: service_completed_successfully` starts `api` only if `migrate`
  exits with status 0; otherwise `docker compose up` stops with an error.
- `docker compose up -d` runs `migrate` on every start. Migration tools skip
  migrations that already ran, so a run with nothing new is quick.
- To run it by hand, without restarting anything:
  `docker compose run --rm migrate`.

Sources, checked December 6, 2026:
[Docker: control startup order](https://docs.docker.com/compose/how-tos/startup-order/),
[`depends_on` reference](https://docs.docker.com/reference/compose-file/workload-spec/#depends_on),
[init containers in Compose](https://docs.docker.com/compose/how-tos/init-containers/).

### The same file on Gregale

Gregale deploys this file as it is. `npm run migrate` runs once before each
`api` release goes live, in the `api` image with its variables and secrets,
and `migrate` is not deployed as a service of its own. If the migration
fails, the release doesn't go live and the previous one keeps serving. `db`
becomes managed PostgreSQL, and the `DATABASE_URL` values that point at it
are bound to the managed database. The managed database isn't a container
that starts, so the plan turns the `service_healthy` gate on `db` into a
plain dependency and says so; make the migration retry its connection until
the database answers. To undo a migration, see
[rollback commands for 12 tools](/articles/rollback-code-and-database).

## Set the values Compose kept in `.env`

The plan lists every variable without a value under **Needs a value**. Set them
before the first request:

```bash
gregale env set --app shop-api SMTP_HOST=smtp.example.com
gregale env set --app shop-api --interactive   # enter secret values without echoing them
```

A variable that points at the `postgres` service, such as
`DATABASE_URL: postgres://app:secret@db:5432/app`, is bound to the managed
database for you. Services call each other by name, so
`API_URL: http://api:8000` keeps working.

## Verified on Gregale, December 22, 2026

We deployed a two-service project in production: a public web service and an
internal one it calls by name.

- **The plan came first.** `gregale deploy --diff` listed both services, said
  that only one would be public, and showed that `http://b15back:8080` would
  become an internal address. It created nothing.
- **The first deploy.** The public service was online after 1 minute 38
  seconds. The internal one took much longer that day because of a delay on
  our side, and the command stopped waiting for it after 20 minutes. We
  deployed that service again with `--only`, and it was online after 4 minutes
  42 seconds. The web service kept serving throughout.
- **Calls by name.** The web service reached the internal one in 19 to 27 ms
  once both were running.
- **Access.** New services ask for an API key until you make them public:
  `gregale app update web --no-require-authn`, or
  `x-gregale-access: public` in the Compose file.

## Which hosts can run a Compose file?

**A server with Docker runs any Compose file as it is, volumes included. Managed
hosts read part of the file, or ask you to rebuild it.**

| Platform                               | Deploying an existing `docker-compose.yml`                                                                                                                                                                                                   |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Gregale**                            | `gregale deploy` reads it; each service becomes an app, `postgres` becomes managed PostgreSQL, migration steps become release commands                                                                                                       |
| **Railway**                            | Railway does not run `docker-compose.yml` files directly; you create a Railway service for each Compose service, and `depends_on` has no equivalent                                                                                          |
| **Fly.io**                             | `[build.compose]` in `fly.toml` runs every service as a container inside one Machine; exactly one service can be built, and `volumes:` is ignored                                                                                            |
| **Render**                             | Blueprints use Render's own `render.yaml` format; we found no Compose import in Render's documentation, so you rewrite each service by hand                                                                                                  |
| **Google Cloud Run**                   | `gcloud run compose up` deploys all containers as one Cloud Run service, with a subset of Cloud Run's features; a service with volumes gets at most one instance by default. Google suggests it for development and Terraform for production |
| **Azure Container Apps**               | `az containerapp compose create` makes container apps from a Compose file                                                                                                                                                                    |
| **Coolify or Dokploy, on your server** | Both deploy a Compose file from Git and keep its volumes on the server's disk                                                                                                                                                                |

Railway, Google Cloud Run, Azure, Coolify and Dokploy were checked on December
23, 2026, and Fly.io and Render on November 27, 2026:
[Railway Docker Compose guide](https://railway.com/guides/docker-compose),
[Fly.io multi-container Machines](https://docs.fly.io/machines/guides-examples/multi-container-machines/),
[Render Blueprint spec](https://render.com/docs/blueprint-spec),
[Compose on Cloud Run](https://docs.cloud.google.com/run/docs/deploy-run-compose),
[`az containerapp compose`](https://learn.microsoft.com/en-us/cli/azure/containerapp/compose),
[Coolify Compose](https://coolify.io/docs/knowledge-base/docker/compose),
[Dokploy Compose](https://docs.dokploy.com/docs/core/docker-compose).

## What if your Compose file has volumes?

First find out what each volume holds:

- **Postgres data.** Use a managed database. On Gregale the `postgres` service
  becomes one, so you can drop its volume.
- **Uploads.** Move them to object storage. See [move uploads from a Docker
  volume to a bucket](/docs/migrate-docker-volume-uploads-to-s3).
- **A cache.** Drop the volume. The app fills the cache again.
- **Data of a tool you didn't write,** such as Label Studio or doccano. If the
  tool can use PostgreSQL, try that. If it can't, keep it on a server with a
  disk.

We [ran doccano without its
volume](/articles/deploy-docker-container-scale-to-zero-no-rewrite#can-you-host-an-image-that-wants-a-volume)
on Gregale, and say there what worked and what didn't. The lowest price for a
Compose project with volumes that we found is a small server: a DigitalOcean
Droplet with 512 MiB of memory and 10 GiB of disk is $4 a month, and most
projects need more memory than that. [Docker hosting compared by price and
storage](/articles/deploy-docker-container-scale-to-zero-no-rewrite) has the
other hosts.

## Pricing

Each Compose service counts toward your plan's app limit. Free supports a
project with one service; two or more services need Hobby ($10 a month) or
above. Managed PostgreSQL is on Hobby, Pro ($30) and Scale ($99). Web and
internal services scale to zero when idle, so you pay for the time they run;
a background worker runs, and is billed, all the time. See
[Gregale pricing](/pricing), [Deploy a multi-service app](/docs/multi-service)
and [container compatibility](/docs/container-compatibility).

Wondering when Compose stops being enough? [Docker Compose or Kubernetes on one server](/articles/docker-compose-vs-kubernetes-single-host) measures the deploy gap.

For a shorter overview with a two-service rollback, see [Docker Compose projects on Gregale](/features/docker-compose-projects).
