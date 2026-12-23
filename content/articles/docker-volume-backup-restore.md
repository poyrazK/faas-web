**Stop the container, copy the volume, and prove the copy on another machine. In
our test we copied a running Postgres volume three times. Each time `tar` reported
no error and Postgres started from the copy, but the account totals no longer
matched. A copy made after a clean stop took 3.3 seconds of downtime and was
correct.**

| How the copy was made           | `tar` or dump error? | Postgres starts? | Data correct?  | Downtime |
| ------------------------------- | -------------------- | ---------------- | -------------- | -------- |
| Volume copied while running, 3× | No                   | Yes, 3 of 3      | **No, 0 of 3** | None     |
| Volume copied after a stop      | No                   | Yes              | Yes            | 3.3 s    |
| `pg_dump` while running         | No                   | Restored cleanly | Yes            | None     |

## What we tested

On 22 December 2026 we ran Postgres 17.12 with a 159 MB data folder and a steady
stream of transfers from `pgbench`. In that test, the sum over all accounts, all
tellers and all branches must always be equal. We copied the folder in three ways,
started each copy, and compared the sums. Then we ran `pg_amcheck`, which looks for
damaged tables and indexes.

We worked on the data folder directly on a laptop. The Docker commands below do the
same to a volume, but we didn't run them.

## Why a live copy goes wrong

A database writes to many files in a fixed order. `tar` reads those files one
after another, over a second or more. The first file it reads is older than the
last. So the copy is a mix of moments that never existed together.

In our worst copy the accounts added up to 491,805 and the tellers to 496,710. In
two copies `pg_amcheck` also found a broken primary key index. Our disk was full
before it could finish the third.

None of this shows at the start. Postgres repairs what it can and accepts
connections. You find the damage weeks later. The Postgres docs say it directly: a
file copy is only usable if the server is shut down. The one exception it names is
a snapshot of the whole disk, taken in a single moment.

The same is true for SQLite, MySQL and Redis with an append-only file. Folders of
uploads are safer to copy live, since each file is written once. A file that is
being uploaded at that moment may still be cut off.

## Make the backup

Find the volume and its size first. You need that much free space on both
machines.

```bash
docker volume ls
docker system df -v | grep shop_data
```

Then stop, copy and start:

```bash
docker compose stop app db
docker run --rm -v shop_data:/data:ro -v "$PWD":/backup alpine \
  tar --numeric-owner -czpf /backup/shop_data.tgz -C /data .
docker compose start db app
sha256sum shop_data.tgz > shop_data.tgz.sha256
```

Stop the app as well as the database, so nobody writes in between. `p` and
`--numeric-owner` keep permissions and owner numbers. The `:ro` makes sure that the
backup can't change your data.

`docker compose stop` waits ten seconds and then kills the process. Give a large
database longer with `-t 60`. A killed database hasn't shut down cleanly.

For a database, a dump is usually better. It needs no downtime, and you can restore
it into a newer version or on another type of processor:

```bash
docker compose exec -T db pg_dump -U postgres -Fc shop > shop.dump
```

In our test this took 1.4 seconds under load and all sums matched.

## Restore on a new machine

```bash
sha256sum -c shop_data.tgz.sha256
docker volume create shop_data
docker run --rm -v shop_data:/data -v "$PWD":/backup alpine \
  tar --numeric-owner -xzpf /backup/shop_data.tgz -C /data
docker compose up -d db
docker compose logs db
```

Compose puts the project name in front of a volume's name. Check with
`docker volume ls` that you filled the one your app uses, or the database starts
empty.

These are the usual reasons why a volume doesn't move:

- **Wrong permissions.** With the folder set to 755, Postgres refused to start:
  `data directory … has invalid permissions`. It needs 0700 or 0750.
- **Wrong owner.** The files must belong to the user ID inside the container. The
  Debian and Alpine versions of the Postgres image use different numbers.
- **Another major version.** Postgres 18 doesn't read a folder from 17. Use the
  same image tag, or a dump.
- **Another processor.** A data folder from arm64 isn't meant to run on amd64. Use
  a dump.
- **The volume wasn't everything.** Your compose file, secrets and image tags are
  not in it. Keep them somewhere else, too.

## Which to pick

| What is in the volume   | Method                                 |
| ----------------------- | -------------------------------------- |
| Postgres or MySQL       | A dump, daily                          |
| A database you can stop | Stopped copy, good for moving a server |
| SQLite                  | `sqlite3 app.db ".backup copy.db"`     |
| Uploads                 | Sync to object storage                 |
| A cache                 | Nothing. Let the app fill it again     |

If you can't lose a day of data, neither copies nor daily dumps are enough. Use
continuous archiving, or a managed database with point-in-time recovery.

## Verify it

A backup counts once you have restored it. Do this every month on a machine that
has never run the app: restore, start, count the rows in three important tables,
open the newest record, and log in as a normal user. Write down how long it took.
That is your real recovery time.

## On Gregale

Gregale (we run it) has no permanent volumes, so an app that needs one, such as a
self-hosted database, belongs on a server you control. If your volume holds only
uploads and one Postgres database, both have a place there: object storage for the
files, and one Postgres database included from the Hobby plan, $10 a month. Moving is then a dump and
a file sync, not a volume copy.

Related: [move Docker volume uploads to
S3](/docs/migrate-docker-volume-uploads-to-s3), [Docker Compose or Kubernetes on
one server](/articles/docker-compose-vs-kubernetes-single-host) and [Coolify
alternatives](/articles/coolify-alternatives), and [which Docker hosts have
volumes](/articles/deploy-docker-container-scale-to-zero-no-rewrite).

Sources: our test; [Docker volumes](https://docs.docker.com/engine/storage/volumes/);
Postgres on [file system
backups](https://www.postgresql.org/docs/current/backup-file.html); [how to damage
a SQLite file](https://www.sqlite.org/howtocorrupt.html). Checked 22 December 2026.
