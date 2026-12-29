# Migrate a Docker Compose app from Coolify to Gregale

Move one service first: reuse its Dockerfile, deploy it on a temporary
Gregale address and check it before you touch production DNS. The database
moves with an ordinary Coolify backup, because Coolify writes PostgreSQL
backups in the format that `pg_restore` reads. Named volumes, host mounts and
private addresses such as `db:5432` do not move with the app.

The order that keeps downtime short: deploy the API, import a copy of the
database while Coolify keeps serving, test, then stop writes, import once more
and move DNS.

## Decide what moves

| In Coolify | On Gregale |
| --- | --- |
| Service built from a Dockerfile or Compose file | The same build context and Dockerfile. Listen on `0.0.0.0:$PORT`. |
| Public domain on a service | `access: public` in the app's `gregale.yaml`. On Hobby and above a new app asks for a Gregale API key until you set it. |
| Environment variables and shared variables | [Secrets](secrets.md) (`gregale env set`) and [environment variables](env.md). Leave out what Coolify generates. |
| `db:5432` on the Coolify network | [Managed PostgreSQL](postgres.md), bound as `DATABASE_URL` |
| Redis, Dragonfly or KeyDB | A [Redis-compatible cache](redis.md) (beta, Hobby and up, 512 MB at most), bound as `REDIS_URL`. Coolify's scheduled backups don't cover these, so treat the data as disposable or copy it yourself. |
| Volume or host mount with uploads | [Copy the volume to a private S3 bucket](migrate-docker-volume-uploads-to-s3.md), or keep the workload on Coolify until you can change how it stores files. Gregale does not mount those paths. |
| Worker service | A Compose service without `ports:` in the same [project](multi-service.md) |
| Scheduled task | A [cron](crons.md), which sends a `POST` to a path on your app and allows 30 seconds, or a scheduled [job](jobs.md) |
| Pre-deployment command | `release.command` in `gregale.yaml` |
| Traefik or Caddy labels, basic auth, redirects | They do not carry over. Handle them in the app, or see [Custom domains](domains.md). |
| Server updates, disk space, certificates | Gregale runs the hosts |

Use Coolify's **source Compose** and check the **deployable Compose** for
hostnames and settings it injected. The deployable one is useful for an
inventory, not a file to copy blindly. See
[Coolify's Compose docs](https://coolify.io/docs/services/configuration/docker-compose)
and [Gregale's container compatibility](container-compatibility.md).

## Copy the configuration

Open the service's environment variables in **Developer view**, which shows
them in `.env` format, and copy the text into `coolify.env`. Then go through it:

- Remove what Coolify generated: `COOLIFY_*`, and `SERVICE_*` names such as
  `SERVICE_URL_API` or `SERVICE_PASSWORD_DB`. If your code reads one of them,
  give it a real value under a name of your own.
- Replace references such as `{{team.API_KEY}}` with the value itself.
- Copy multi-line values from Normal view. Write their line breaks as `\n`
  inside double quotes.
- **Locked** variables can't be read again, in Coolify's dashboard or its API.
  Take those from where they were issued.
- Remove `DATABASE_URL`. The new database brings its own.

## Deploy the API without moving the stack

[Download the runnable Compose example](/examples/coolify-compose-migration.zip).
It includes the same Python Dockerfile in both variants:
`compose.coolify.yaml` models an API and a volume-backed Postgres service,
while `compose.yaml` keeps only the API. It is a disposable fixture, not a
backup utility or a production-ready write API.

From the unpacked directory, plan the API-only file and deploy only if the
plan shows the one expected workload and no new database:

```sh
gregale deploy --project --project-slug coolify-move --prefix coolify-test- --dry-run
gregale deploy --project --project-slug coolify-move --prefix coolify-test-
```

Use a new project slug and prefix if those names already exist. Read
warnings before you apply. A local missing-`DATABASE_URL` warning does not
tell you whether a secret has already been configured on the app. And a
healthy route does not prove database access. Gregale can answer
`/healthz` at the edge; the marker endpoints check the app and Postgres.

In our dry run with both source services, Gregale listed `db` as a managed
dependency, not a container it would start. It warned that it would not
honor the API's `depends_on: service_healthy` for that datastore. The
API-only plan listed one HTTP workload and no new database. A plan that does
create managed PostgreSQL starts with an empty database: it never imports the
old volume.

## Prove the candidate can read and write

Keep the demo behind bearer access. Create a disposable managed database
named `coolify-demo-db`, then attach two credentials to the app from the
example. If you chose a different prefix, use the app name in your plan.

```sh
gregale postgres attach coolify-demo-db coolify-test-api --env DATABASE_URL --access read_write
gregale postgres attach coolify-demo-db coolify-test-api --env MIGRATION_DATABASE_URL --access migration
gregale postgres bindings list coolify-demo-db   # wait until both are ready
gregale deploy --path api --name coolify-test-api
```

`attach` returns before the credential exists. A deploy that starts too early
runs without the variable, so check the list first. Only the release task
receives `MIGRATION_DATABASE_URL`; it uses `api/seed.sql` to set up the
disposable marker table. The running app uses the narrower runtime credential.

At the temporary URL, read `/markers/seed-before-move`, POST to
`/markers/written-on-gregale` and read that marker back. Both reads should
return HTTP 200 with `"present":true`. Use synthetic rows only.

## Copy the database

Create your real app and its database. `gregale add postgres` binds both
credentials:

```sh
gregale deploy --create-only --name my-api
gregale add postgres --app my-api --postgres-major 18 --with-migrations
```

Then get a dump. Either way gives you the same kind of file:

- **From Coolify's dashboard.** Open the database's **Backups** page, choose **Back up
  now** on a schedule for that one database, then **Download backup** under
  Executions. That file is
  in [`pg_dump`'s custom format](https://coolify.io/docs/databases/backups).
  Don't select *all databases*: that produces a `pg_dumpall` script, which
  `pg_restore` can't read. The backup of the Coolify instance itself doesn't
  contain your app's data either.
- **On the server.** Run `pg_dump` inside the database container:

  ```sh
  docker exec DB_CONTAINER pg_dump -U postgres -d postgres \
    -Fc --no-owner --no-acl > app.dump
  ```

Restore it with the import app from
[Move an existing PostgreSQL database](postgres-import.md). Its release command
runs `pg_restore`, because a release command is the only place that receives a
login allowed to create tables. The guide shows how to upload the dump to a
private bucket and hand over a signed link. The import runs in one transaction
and prints each table's row count, so you can compare it with Coolify's.

You don't have to open the Coolify database to the internet for any of this.
Once the rows are in, deploy your service with its variables and try it on its
`gregale.app` address:

```sh
gregale deploy --name my-api --secrets-file coolify.env --wait
rm coolify.env
```

**Keeping the database on your server for now?** A private name like `db` is
not an address on Gregale. You need a TLS-verified public endpoint, a scoped
database role and firewall rules you can keep in place. Apps reach other hosts
on ports 80 and 443; port 5432 has to be opened on Pro or Scale with
`gregale app egress-ports add my-api 5432`. Don't make a private database
broadly public just to finish the migration. See [Networking](networking.md).

## Move the domain last

A day before, lower the DNS record's TTL to 60 seconds. Then add the domain and
publish the `TXT` record it prints, which moves no traffic:

```sh
gregale domain create --app my-api --domain api.example.com
```

On the day:

1. **Stop writes on Coolify.** Stop the API and the workers and disable the
   scheduled tasks. Leave the database running. Visitors get the proxy's error
   page until DNS moves, so do this at a quiet hour.
2. **Make the final copy.** Take a fresh dump and import it over the rehearsal
   copy with `REPLACE=yes`
   ([final copy](postgres-import.md#6-make-the-final-copy)). Copy files that
   were uploaded since the rehearsal too.
3. **Move DNS.** Replace the `A` record that points at your server with the
   target Gregale printed, then wait for the certificate:

   ```sh
   gregale domain verify api.example.com --wait --timeout 10m
   ```

4. **Check the real hostname,** not just the temporary address: a page, a
   sign-in, a write. Then create the crons and start the workers. DNS caches
   mean a switch or a reversal is not instantaneous.

Follow [Custom domains](domains.md) if the certificate doesn't arrive.

## The way back

Until people write to the new database, going back is quick: start the Coolify
services and restore the `A` record. After that, new rows exist only on Gregale.
Changing DNS back is not a database rollback, so decide beforehand where new
writes go, and never accept them in two independent databases.

Keep the server for a week, then take a last backup and download it before you
delete the resources. Delete the import app as the
[import guide](postgres-import.md#7-remove-the-import-app) shows.

## Verified on Gregale

We deployed the API-only Compose plan, attached a disposable managed PostgreSQL
database, then deployed the same API with the marker seed as a release task. On
the bearer-protected hostname, it read `seed-before-move`, wrote
`written-on-gregale`, and read the new marker back. The sample also passed the
marker round trip against local PostgreSQL. The import app was tested separately
with synthetic databases on December 25, 2026. We did not connect to a real
Coolify server or move a domain.

Coolify's backup format and variable editor were checked in its docs on
December 25, 2026. Comparing options first? See
[Gregale vs Coolify](/vs/coolify) or
[Coolify alternatives](/articles/coolify-alternatives).
