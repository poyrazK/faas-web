**Docker hosting runs your container image on someone else's machine. For one
small container that runs all month, seven of the nine hosts we compared charge
between $3.69 and about $12, checked on December 23, 2026. Price is rarely what
decides it.** Two questions do: must files inside the container survive a
restart, and is the container idle most of the day?

- **Your files must survive.** Choose a host with volumes (Fly.io, Railway,
  Render, Northflank) or a server of your own.
- **You have a `compose.yaml` with volumes.** Choose a server with Docker, or
  one managed by Coolify or Dokploy.
- **It's an API or a web app that is quiet most of the day.** Choose a host
  that stops charging while it's idle, such as Cloud Run or Gregale (we make
  Gregale).

## Docker hosting prices compared

| Host                          | 512 MB, running all month                                           | While it's idle                                                | Files that must survive                                                 |
| ----------------------------- | ------------------------------------------------------------------- | -------------------------------------------------------------- | ----------------------------------------------------------------------- |
| **Fly.io**                    | $3.69                                                               | It can stop by itself; then you pay for its root disk          | A volume, $0.15 per GB a month, tied to one Machine                     |
| **DigitalOcean Droplet**      | $4 for the server; you install Docker and update it                 | Same price                                                     | The server's own disk; backups are your job                             |
| **Railway Hobby**             | $5 for the memory, plus $20 per vCPU used; the first $5 is included | It can sleep after 5 to 10 minutes without outbound traffic    | A volume, $0.15 per GB a month, 5 GB by default on Hobby                |
| **DigitalOcean App Platform** | $5                                                                  | Same price                                                     | No volumes; local files are lost at every deploy                        |
| **Render Starter**            | $7                                                                  | Same price                                                     | A disk, $0.25 per GB a month; one instance only, and deploys have a gap |
| **Northflank**                | $12 for 1 GB, the smallest size in its price table                  | Billed while it runs                                           | A disk, $0.117 per GiB a month                                          |
| **Cloudflare Containers**     | About $12 for the 1 GiB size, with the $5 Workers plan              | It sleeps, and billing stops                                   | A new disk after every sleep; snapshots are in beta                     |
| **Google Cloud Run**          | About $61 with 1 vCPU, if it handles requests all month             | Scales to zero; 100 busy hours cost $4.32                      | A Cloud Storage folder, without file locking                            |
| **Gregale Hobby**             | $10 for up to 5 apps; $18.53 if one app is busy every minute        | Pauses about a second after the last request, and isn't billed | No volumes; a managed Postgres database or object storage               |

Prices are in US dollars, before tax, traffic, builds and storage. The Cloud
Run and Cloudflare figures subtract their monthly free amounts. The Gregale
figure for a busy app is 371 GB-RAM-hours, 171 more than Hobby includes, at
$0.05 each.

**So for one container that never rests, Fly.io or a small server costs
least.** Gregale starts to pay off when you have several containers that are
quiet part of the day, because Hobby covers five of them for the same $10. We
worked out the bills for [50 to 50,000 requests a
day](/articles/docker-container-hosting-cost-duty-cycle).
If you want to start at $0, see [free Docker hosts
compared](/articles/free-docker-container-hosting).

## Four kinds of Docker hosting

1. **A server with Docker on it.** Any VPS works. You get a real disk, Compose
   and full control, and you also get system updates, certificates and
   backups to look after.
2. **A control panel on your server.** Coolify and Dokploy add deploys from
   Git, HTTPS and a dashboard to a server you rent. See [Coolify
   alternatives](/articles/coolify-alternatives).
3. **An app platform.** Render, Railway, Fly.io, Northflank and App Platform
   run the image and look after the machine. Most charge for every hour the
   container exists.
4. **A platform that scales to zero.** Cloud Run, Cloudflare Containers and
   Gregale stop the container when nobody uses it. The local disk doesn't
   last on these.

AWS App Runner used to be on lists like this one. It's closed to new
customers, and AWS points them to ECS Express Mode.

## Deploy a Docker image, step by step

This is the whole deploy on Gregale, with the public `nginx` image:

```bash
gregale deploy check --image nginx:1.29-alpine
gregale deploy --name my-nginx \
  --image docker.io/library/nginx@sha256:5616878291a2eed594aee8db4dade5878cf7edcb475e59193904b198d9b830de
gregale app my-nginx --no-require-authn   # make the URL public
```

The first command reads the image's settings without running it: platform,
start command, user, port and size. It also prints the exact digest to use in
the second command. A tag alone was refused in our test ("Image digest
required"), because a tag can point to another image tomorrow.

If you have a Dockerfile instead, run `gregale deploy` in its folder. For a
private image, [store a read-only registry
credential](/articles/deploy-private-docker-image-ghcr-ecr-docker-hub) first.

Your image needs four things:

- **It's built for Linux/amd64.** An image without that variant is refused.
- **It listens on `0.0.0.0:$PORT`,** not on `127.0.0.1`. If the image declares
  one port, as nginx declares port 80, Gregale uses it.
- **Its start command exists.** A missing or non-executable `ENTRYPOINT` or
  `CMD` fails the deploy with `image_manifest_invalid`, before anything runs.
- **It fits the plan.** Images can be up to 256 MB on Free, 512 MB on Hobby,
  1 GB on Pro and 2 GB on Scale.

`USER`, `WORKDIR`, `STOPSIGNAL` and simple `HEALTHCHECK` commands keep working.
You don't write a handler function, and you don't add anything to the image.

## What happens to files inside the container

**Treat every file the container writes as temporary, on any host, until you
have attached a volume.** We tested what that means on Gregale with a small
Python app that writes notes to `/app/data/notes.txt`:

| What we did                          | Notes left |
| ------------------------------------ | ---------- |
| Wrote 3 notes                        | 3          |
| Left the app idle for 20 seconds     | 3          |
| Parked the app, then opened it again | **0**      |
| Released version 2 of the app        | **0**      |

The second row is the trap. The files are still there after a short pause, so
it looks as if they are saved. They aren't.

A volume solves this on one machine, and it brings its own limits. Fly.io ties
a volume to one Machine, doesn't copy it to another one, and advises you to
run at least two. A Render service with a disk can't run a second instance, and
each deploy stops the old one before the new one starts. Whichever you choose,
[test a restore of the volume](/articles/docker-volume-backup-restore) before
you need it.

If your app keeps rows, use a database. If it keeps uploads, use object
storage. Then the container can be replaced at any time, on any host.

## Can you host an image that wants a volume?

Label Studio, doccano and n8n store their data in a folder by default. All three
can keep their records in PostgreSQL instead. Uploaded files and keys can still
end up in that folder, so read the image's own notes first. We tried it with
doccano, a tool for labeling text:

1. We deployed the public image. The check had warned us that its `/data`
   volume would not be saved. doccano also needs an admin name, email and
   password, and a `SECRET_KEY` of your own, because the image ships with a
   placeholder. We set them as [secrets](/docs/secrets).
2. We attached a [managed Postgres database](/docs/postgres) as
   `DATABASE_URL`, and the app stopped starting. Its log said
   `permission denied for schema public`. On Gregale the running app may read
   and write rows, but it may not create tables.
3. We put the image in a one-line Dockerfile, and ran its migrations before the
   release, with the login that may create tables:

```dockerfile
FROM docker.io/doccano/doccano@sha256:04ad3a60c76bca4e134d770119f5489f9cb33ef2c79ea875288e278d4373b872
```

```yaml
# gregale.yaml
release:
  command: 'DATABASE_URL=$MIGRATION_DATABASE_URL python manage.py migrate --noinput'
```

```bash
gregale postgres attach my-db my-doccano --env DATABASE_URL --access read_write
gregale postgres attach my-db my-doccano --env MIGRATION_DATABASE_URL --access migration
gregale deploy --name my-doccano
```

That deploy took 127 seconds. The site worked, and the admin account and all 51
tables were still there after we parked the app and opened it again.

**It wasn't a complete success.** doccano also starts a background worker for
imports and exports. That worker creates its own tables when it starts, so it
failed with the same permission error, and we stopped there. The first page
after the park took 22.8 seconds, because doccano ran its whole setup
again first. The image is 823 MB, so it needs at least the Pro plan ($30 a
month).

For a tool like this, a server with a disk is the simpler choice. Label Studio
asks for at least 8 GB of memory and suggests 50 GB of disk, which is a server's
job too: an 8 GiB Droplet is $48 a month. Keep app platforms for the containers
you write yourself.

## What a company should check first

"Enterprise Docker hosting" mostly means paperwork and access, so ask about
those before the price:

- **Sign-in and roles.** Render offers SAML sign-in and SCIM from its Scale
  workspace plan. Railway offers SAML sign-in on Enterprise. On Gregale an owner
  can require two-factor sign-in from every member; there is no SAML sign-in.
- **Reports.** Railway Enterprise lists SOC 2 Type II, SOC 3 and HIPAA.
  Gregale's [compliance page](/docs/compliance) has a data processing addendum
  and a list of sub-processors, and no SOC 2 report. If you must have one,
  choose another host today.
- **An SLA in the contract.** Railway lists contractual SLAs on Enterprise.
- **Isolation.** Ask whether customers share a kernel. On Gregale [each app
  runs in its own Firecracker microVM](/articles/microvm-isolation).
- **Who changed what.** Gregale has [member
  roles](/docs/account-member-roles) and an [audit log](/docs/audit-log), and
  can [ask for a person's approval](/articles/deploy-freezes-release-approvals-schedules)
  before a release.

## Does a sleeping container cause bugs?

It can. A container that is restored from a snapshot wakes up with an old clock
and with the same random numbers as before. Gregale corrects both before your
app gets a request: it reseeds the kernel and the random generators of Node.js,
Python and Java 16 or later. Gunicorn could also mistake a long sleep for a
stuck worker and kill it, so Gregale guards against that. You can turn the guard
off with `GREGALE_GUNICORN_FREEZE_GUARD=off`. [Random numbers after a snapshot
restore](/docs/container-randomness) covers Go and other languages.

A container that must do work while nobody calls it, such as a queue worker or
a bot, should not sleep at all. Run it as a worker that stays on, and count it
as a full month in the table above.

## What we tested

On December 23, 2026, on Gregale in production, from a laptop in Istanbul:

- **nginx from Docker Hub:** online in 28 seconds, without Docker on the
  laptop. Parked, it answered in 0.64 to 0.68 seconds. Running, it answered in
  0.47 to 0.48 seconds. Three rounds.
- **A Python app from a Dockerfile:** online in 60 seconds the first time, and
  20 seconds for the second version. The second version started at 1% of the
  traffic. After we moved it to 100%, `gregale rollback` brought the first one
  back in 19.3 seconds.
- **doccano with Postgres:** as described above.

We didn't deploy anything on the other hosts. Their prices and rules come from
their own pages. We deleted the test apps and the database afterward.

## Check it yourself

Before you choose a host, run your image locally the way a host will: without a
volume, on a port you didn't pick.

```bash
docker run --rm -e PORT=9000 -p 9000:9000 --memory 512m my-image
```

If it starts, answers on port 9000, and you lose nothing you care about when you
stop it, it will run on every host on this page. If it needs a file from the last
run, move that file to a database or a bucket, or choose a host with volumes.

## Related

- [Deploy a whole `compose.yaml`](/articles/deploy-docker-compose-app-to-production), and which hosts can read one
- [Free Docker hosting on 9 platforms](/articles/free-docker-container-hosting)
- [What a container costs, by how long it's awake](/articles/docker-container-hosting-cost-duty-cycle)
- [Check that an image starts before you deploy it](/articles/test-docker-image-boots-before-deploy)
- [Docker images on Gregale, with a real run](/features/docker-images)
- [Run an image once, without deploying it](/articles/run-container-image-once)
- [Docker Compose or Kubernetes on one server](/articles/docker-compose-vs-kubernetes-single-host)
- [Will your repository run on Gregale?](/will-it-run)
- [Add a deploy button to your README](/articles/add-deploy-button-to-github-readme)

Sources, checked December 23, 2026:
[Fly.io pricing](https://fly.io/docs/about/pricing/) and
[volumes](https://fly.io/docs/volumes/overview/);
[DigitalOcean Droplet pricing](https://www.digitalocean.com/pricing/droplets),
[App Platform pricing](https://docs.digitalocean.com/products/app-platform/details/pricing/)
and [limits](https://docs.digitalocean.com/products/app-platform/details/limits/);
[Railway pricing](https://docs.railway.com/reference/pricing/plans),
[volumes](https://docs.railway.com/reference/volumes),
[sleeping](https://docs.railway.com/reference/app-sleeping) and
[Enterprise](https://docs.railway.com/enterprise);
[Render pricing](https://render.com/pricing),
[disks](https://render.com/docs/disks) and
[SAML sign-in](https://render.com/docs/saml-sso);
[Northflank pricing](https://northflank.com/pricing);
[Cloudflare Containers pricing](https://developers.cloudflare.com/containers/pricing/)
and [FAQ](https://developers.cloudflare.com/containers/faq/);
[Cloud Run pricing](https://cloud.google.com/run/pricing) and
[Cloud Storage mounts](https://docs.cloud.google.com/run/docs/configuring/services/cloud-storage-volume-mounts);
[AWS App Runner availability](https://docs.aws.amazon.com/apprunner/latest/dg/apprunner-availability-change.html);
[Label Studio requirements](https://labelstud.io/guide/install.html);
[doccano](https://github.com/doccano/doccano).
Gregale: [plans](/docs/plans) and
[container compatibility](/docs/container-compatibility).
