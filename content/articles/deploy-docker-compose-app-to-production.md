**You can put a Docker Compose app online without rewriting the file.** Run `gregale deploy` in
the folder that has your `compose.yaml`. Gregale shows you a plan and asks before it creates
anything. Each service becomes an app of its own, and a `postgres` service becomes a managed
database.

We deployed a small shop this way on December 26, 2026. It has a public API, a private stock
service, a migration and a Postgres database, all in one file:

| Step                                                                                              | Result                                                                                  |
| ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `gregale deploy --diff`                                                                           | Listed the services, the database and the migration. Nothing was created                |
| First deploy, 33 seconds                                                                          | Database and stock service were online. The migration was not allowed to create a table |
| One command to [give it that right](#give-the-migration-its-own-login), second deploy, 20 seconds | The API was online with its 1,000 orders                                                |
| The API asked the stock service by its name                                                       | Answered after 0.25 seconds                                                             |

## Deploy it

```bash
cd shop                  # the folder with compose.yaml or docker-compose.yml
gregale deploy --diff    # read the plan, change nothing
gregale deploy           # create or update everything, after you say yes
```

Gregale reads `compose.yaml` or `docker-compose.yml`,
plus `compose.override.yaml` as `docker compose up` applies it. In a script, add `--yes`.
Add `--only api,web` or `--exclude worker` to deploy part of the project. You can also deploy
straight from GitHub:

```bash
gregale deploy --repo octo/shop --ref main --project
```

## What happens to each part of the file

| In `compose.yaml`                               | On Gregale                                                                                                |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| A service with `build:` or an `image:`          | An app of its own                                                                                         |
| `ports:`                                        | A public address. Requests go to the port inside the container                                            |
| No `ports:`, but another service calls it       | A private service at `http://<name>.internal:10081`. It sleeps while nobody calls                         |
| No `ports:`, and nobody calls it                | A worker that always runs                                                                                 |
| A `postgres` service                            | A managed database named after the project (for example `shop-db`), with the same major version           |
| `redis`, `mysql`, `mongo`                       | Not started. The plan lists the variable you have to fill in, such as `api.REDIS_URL`                     |
| A step that must finish first, like a migration | Runs before each release of the service that waits for it                                                 |
| `environment`, `env_file`                       | You get a list of names that need a value. Plain values are copied only with `x-gregale-env-import: true` |
| `volumes`, `tmpfs`                              | A warning: no persistent volumes or bind mounts; each start gets a fresh filesystem                       |

If Gregale can't use something in the file, the plan names it and says why.

Services keep calling each other by name. Our API still used `http://stock:8080`, as it does on a
laptop.

## A complete file

This is the shape of the file we deployed:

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
  stock:
    build: ./stock
    expose: ['8080']
  api:
    build: ./api
    ports: ['3000:3000']
    x-gregale-access: public
    environment:
      DATABASE_URL: postgres://app:secret@db:5432/app
      STOCK_URL: http://stock:8080
    depends_on:
      migrate:
        condition: service_completed_successfully
```

It still works with `docker compose up` on your laptop, because Docker ignores the
`x-gregale-access` line. Without that line, a new app on Gregale asks for an API key.

## Run database migrations with Docker Compose

Make the migration a service of its own, as above. `service_healthy` waits until the database
accepts connections. `service_completed_successfully` starts the API only if the migration ended
without an error. [Docker describes both](https://docs.docker.com/compose/how-tos/startup-order/).

On Gregale,
`npm run migrate` runs once before each `api` release goes live, in the `api` image with its variables and secrets, and `migrate` is not deployed as a service.
If it fails, the version before it stays online.

### Give the migration its own login

This is the one thing you have to do by hand today. Your app gets a login that can read and
write rows but can't create tables. That is good for the app and too little for a migration.
Our first deploy stopped with `permission denied for schema public`. The database exists by
then, so give the migration a second login:

```bash
gregale postgres attach shop-db shop-api --env MIGRATION_DATABASE_URL --access migration
```

Let the migration use it when it is there, and deploy again:

```js
const url = process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL;
```

On your laptop nothing changes. On Gregale only the migration gets this login. The running app
never sees it.

## Set the values from your `.env` file

```bash
gregale env set --app shop-api SMTP_HOST=smtp.example.com
gregale env set --app shop-api --interactive   # type a password without showing it
```

You don't set `DATABASE_URL`. Gregale fills it in with the managed database.

## What if your Compose file has volumes?

Look at what is inside each one:

- **Database files.** The managed database replaces them.
- **Uploads.** Move them to a bucket. We wrote down
  [how to do that](/docs/migrate-docker-volume-uploads-to-s3).
- **A cache.** Leave it out. The app fills it again.
- **Data of a tool that needs its disk.** Keep that tool on a server. Our
  [Docker hosting comparison](/articles/deploy-docker-container-scale-to-zero-no-rewrite) lists
  hosts with disks.

## Which hosts can run a Compose file?

| Platform                 | What it does with your file                                                                                   |
| ------------------------ | ------------------------------------------------------------------------------------------------------------- |
| **Gregale**              | One app for each service, a managed Postgres, and the migration before each release                           |
| **Railway**              | Doesn't run the file. You make a Railway service for each part                                                |
| **Fly.io**               | Runs all services as containers in one Machine                                                                |
| **Render**               | Uses its own `render.yaml`. We found no Compose import in that documentation                                  |
| **Google Cloud Run**     | `gcloud run compose up` makes one service with several containers. Google recommends Terraform for production |
| **Azure Container Apps** | `az containerapp compose create` makes container apps from the file                                           |
| **Coolify, Dokploy**     | Run the file on your own server, volumes included                                                             |

Checked against each vendor's public documentation on December 26, 2026:
[Railway](https://railway.com/guides/docker-compose),
[Fly.io](https://docs.fly.io/machines/guides-examples/multi-container-machines/),
[Render](https://render.com/docs/blueprint-spec),
[Cloud Run](https://docs.cloud.google.com/run/docs/deploy-run-compose),
[Azure](https://learn.microsoft.com/en-us/cli/azure/containerapp/compose),
[Coolify](https://coolify.io/docs/knowledge-base/docker/compose),
[Dokploy](https://docs.dokploy.com/docs/core/docker-compose).

## What it costs

Each service counts as one app. Free supports a project with one service, without a managed
database. Two or more services need Hobby ($10 a month), Pro ($30) or Scale ($99). Public and
private services sleep while nobody uses them, so you pay for the time they run. A worker always
runs. See [pricing](/pricing).

## Related

- [Docker Compose projects on Gregale](/features/docker-compose-projects), with a rollback of two services
- [A Node.js API and a worker in one file](/articles/nodejs-api-and-worker)
- [Undo a migration, with commands for 12 tools](/articles/rollback-code-and-database)
- [Compose or Kubernetes on one server](/articles/docker-compose-vs-kubernetes-single-host)
- [Every Compose rule](/docs/multi-service) and [what containers can do](/docs/container-compatibility)
