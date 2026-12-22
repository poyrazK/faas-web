**You can run a container image once in the cloud without creating a service,
a job or a cluster first.** On Gregale (we run it) the command looks like
`docker run`: name an image and a command, see the output, get the exit code.
Each run has its own small virtual machine that is gone afterward. In our test
an Alpine image took 21 seconds the first time and 3.4 the second. Image runs
are a preview feature on Hobby, Pro and Scale.

```sh
gregale run --image alpine:3.22 echo hello
```

| Run                                     | Time   |
| --------------------------------------- | ------ |
| `alpine:3.22`, first run, image pulled  | 21.4 s |
| `alpine:3.22`, second run, image cached | 3.4 s  |
| `python:3.13-slim`, first run           | 79.7 s |

## When this is useful

- **A one-time data fix** that would take too long on a laptop connection.
- **A command-line tool you don't want to install**, such as a converter, a
  scanner or a database client.
- **A step in a script or CI job** that needs a clean machine or more memory
  than the runner has.
- **Trying an image** before you deploy it.
- **A computer where you can't run Docker.** The CLI only needs a network
  connection.

## The options you already know

```sh
# Variables, a user and a working directory
gregale run -e MODE=batch -u nobody -w /data alpine:3.22 sh -c 'id; pwd'

# Read a file from your computer on standard input
gregale run -i --image python:3.13-slim python -c 'print(input())' < answer.txt

# Open a shell inside the image
gregale run -it --image alpine:3.22 sh

# Start it and leave; print an ID for later
gregale run --detach --image my-registry.example/report:1.4
```

The image's own entrypoint, user and working directory apply unless you change
them. Everything after the command goes to it unchanged.

The exit code comes through too, which is what makes this work in scripts. We
ran a command that ended with `exit 3` and the CLI returned 3. A run that passes
its time limit returns 124.

```sh
if ! gregale run --image my-registry.example/check:2 ./verify.sh; then
  echo "check failed"
  exit 1
fi
```

For a private image, `--docker-config ~/.docker` reuses a `docker login` you
already did.

## Why the first run is slower

The first run pulls the image and prepares a disk from it. Later runs start from
that prepared copy. Hobby keeps 3 images ready, Pro 10 and Scale 25. A new one
replaces the image you haven't used for the longest time.

A tag such as `latest` can move. Your cached copy doesn't follow it until you
ask with `--pull always`. For anything you want to repeat, use a fixed version
or a digest.

Smaller images help the first run most. The Python image took almost four times
as long as Alpine.

## What it isn't for

- **Files on your computer.** There is no `-v` to share a folder. Send input on
  standard input, or read and write a bucket.
- **Something that listens for requests.** That is a service, so deploy it as
  an app.
- **Work that has to finish.** An image run isn't retried. Use a job with
  retries, or a workflow.
- **Something that runs every night.** Use a
  [scheduled job](/articles/scale-to-zero-cron-jobs-event-triggers).

A run uses your plan's limits for memory, time and how many run at once, and is
billed for the seconds it runs. The Free plan doesn't include image runs.

## What we tested

We ran these in production on December 22, 2026, from a laptop with the
Gregale CLI, on a Scale account:

- a public Alpine image twice, to compare a first run with a cached one;
- a public Python image for the first time;
- a command that fails with exit code 3;
- text piped in with `-i`.

All five did what `docker run` would do. The times include starting the CLI, the
network and printing the output. We didn't test private registries, very large
images or the `-it` shell in this run.

## How the options compare

| Option               | One command to run once             | Good to know                                      |
| -------------------- | ----------------------------------- | ------------------------------------------------- |
| `gregale run`        | Yes                                 | Preview; no shared folders; not on Free           |
| `docker run`         | Yes, on your own machine            | Fastest once pulled; uses your memory and network |
| `fly machine run`    | Yes, add `--rm`                     | Without `--rm`, the machine stays and restarts    |
| Google Cloud Run job | `gcloud run jobs create`, then run  | The job stays; tasks can last up to 7 days        |
| GitHub Actions       | Write a workflow, push it, start it | Good when the run belongs to a repository         |

Checked on December 22, 2026.

**Choose another option when:**

- **Docker already works on your machine.** For a quick test, a local run is
  faster and needs no account.
- **A task lasts many hours.** A Cloud Run job allows up to 168 hours for each
  task.
- **You need a GPU.** We don't offer one. Cloud Run jobs do.

## Check it yourself

1. Run `gregale run --image alpine:3.22 echo hello` twice and compare.
2. Run `gregale run --image alpine:3.22 sh -c 'exit 3'; echo $?`. It should
   print 3.
3. Run your own image with the command you'd use locally.
4. Pin the version you tested.

## Sources

Gregale facts come from the run above and the
[image runs guide](/docs/image-runs). Others, checked December 22, 2026:
[fly machine run](https://docs.fly.io/machines/flyctl/fly-machine-run),
[Cloud Run jobs](https://docs.cloud.google.com/run/docs/create-jobs).

## Related

- [Run a Docker container that sleeps when idle](/articles/deploy-docker-container-scale-to-zero-no-rewrite)
- [Check that an image starts before you deploy it](/articles/test-docker-image-boots-before-deploy)
- [Deploy a private image from GHCR, ECR or Docker Hub](/articles/deploy-private-docker-image-ghcr-ecr-docker-hub)
