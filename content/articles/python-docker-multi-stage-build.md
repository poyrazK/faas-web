**Check first whether you need a compiler at all. Many Python packages with C
code, psycopg and NumPy among them, ship ready-built wheels, so a single stage on
`python:3.14-slim` is enough. If something must compile, build it in one stage and
copy the virtual environment into a second. That keeps more than 200 MB of compiler
packages out of the final image.**

| What ends up in the image                       | Size                  |
| ----------------------------------------------- | --------------------- |
| `python:3.14` base, compressed                  | 417 MB                |
| `python:3.14-slim` base, compressed             | 44 MB                 |
| `python:3.14-alpine` base, compressed           | 18 MB                 |
| `gcc`, `libc6-dev` and `libpq-dev`, installed   | 227 MB in 48 packages |
| `build-essential` and `libpq-dev`, installed    | 341 MB in 65 packages |
| `libpq5`, all that a running app needs          | 4 MB in 10 packages   |
| Flask, gunicorn and `psycopg[binary]`, unpacked | 15 MB                 |

## What we compared

These figures come from 22 December 2026. Base image sizes are from Docker Hub for
linux/amd64. Package sizes are from the Debian trixie index, counting what `apt`
would add to the slim image without recommended packages. We unpacked the three
Python packages ourselves.

We didn't build the images, so there are no build times here. The last section
shows how to measure your own before and after.

## Do you need two stages?

Ask pip, inside the base image you plan to use. This fails if any package has no
ready-built wheel for it:

```bash
docker run --rm --platform linux/amd64 -v "$PWD":/w python:3.14-slim \
  pip download --only-binary=:all: -r /w/requirements.txt -d /tmp/wheels
```

- **It works.** Every package has a wheel. Use one stage.
- **It fails and names a package.** That one has to compile. Use two stages.

### One stage, when every package has a wheel

```dockerfile
FROM python:3.14-slim
WORKDIR /app
ENV PYTHONUNBUFFERED=1
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
USER nobody
CMD ["gunicorn", "-b", "0.0.0.0:8080", "app:app"]
```

A second stage would save almost nothing here. There is nothing to leave behind.

### Two stages, when something compiles

This example builds psycopg's C version against Debian's own `libpq`:

```dockerfile
FROM python:3.14-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends gcc libpq-dev libc6-dev
RUN python -m venv /venv
COPY requirements.txt .
RUN /venv/bin/pip install --no-cache-dir -r requirements.txt

FROM python:3.14-slim
RUN apt-get update && apt-get install -y --no-install-recommends libpq5 \
 && rm -rf /var/lib/apt/lists/*
COPY --from=build /venv /venv
WORKDIR /app
COPY . .
ENV PATH=/venv/bin:$PATH PYTHONUNBUFFERED=1
USER nobody
CMD ["gunicorn", "-b", "0.0.0.0:8080", "app:app"]
```

## Why the small version breaks

### The library is in the wrong stage

A compiled package needs two things from the system: header files to build, and a
shared library to run. `libpq-dev` has the headers. `libpq5` has the library. If
you copy the virtual environment and forget `libpq5`, the build succeeds and the
app fails on import, because the file `libpq.so.5` isn't there.

To see what a compiled package needs, run this in the build stage:

```bash
find /venv -name '*.so*' -exec ldd {} + | grep 'not found\|=> /' | sort -u
```

Every line that points to `/lib` or `/usr/lib` must also exist in the last stage.

### The two stages don't match

Use the same base image in both. A virtual environment holds full paths and files
for one Python version. Copy it from 3.14 to 3.13, or to another folder, and it
stops working.

### Alpine isn't always smaller

Alpine uses musl, a different C library, so it needs its own wheels. Psycopg has
them. Packages without them compile from source, which needs a compiler again and
takes longer. The base saves 26 MB of download over slim. Take it if all your
packages have `musllinux` wheels.

### Deleting files later doesn't help

Each `RUN` line is a layer. If one line installs `gcc` and a later line removes
it, the image still carries it. Remove it in the same line, or use two stages.

## Which to pick

| Your case                                       | Pick                                 |
| ----------------------------------------------- | ------------------------------------ |
| Every package has a wheel                       | One stage on slim                    |
| One package compiles                            | Two stages on slim                   |
| You need the system's own, patched `libpq`      | Two stages, `psycopg[c]`             |
| Size matters most and all wheels exist for musl | One stage on Alpine                  |
| Large data or machine learning packages         | Slim, and look at the packages first |

In the last case the base hardly matters. The packages are most of the image, so
remove those you don't use.

## Verify it

Compare sizes and build time, then import everything inside the final image:

```bash
time docker build --no-cache -t api:new .
docker image ls api
docker run --rm api:new python -c "import psycopg; print(psycopg.pq.__impl__)"
```

The last command prints `binary` for the ready-built wheel and `c` for the
compiled one. `python` means that neither was found and the slower version is in
use. Then start the app and call a route that reads from the database. An import
test alone doesn't prove that the connection works.

## On Gregale

Gregale (we run it) builds Python apps from `requirements.txt` without a
Dockerfile, and takes a Dockerfile when you need system libraries. The whole
unpacked image can be 256 MB on Free, 512 MB on Hobby and 1 GB on Pro. The slim base
is 125 MB of that, so a small app fits Free, but not with 227 MB of compiler
packages left inside. Use linux/amd64
wheels. Very large machine learning packages are a poor fit. Choose a host with
bigger images and GPUs for those.

Related: [host a Flask app](/articles/free-fastapi-hosting#if-your-app-is-flask), [test that an image
boots before you deploy](/articles/test-docker-image-boots-before-deploy) and
[Hono vs Flask](/articles/hono-vs-flask).

Sources: [Docker multi-stage
builds](https://docs.docker.com/build/building/multi-stage/); [psycopg
installation](https://www.psycopg.org/psycopg3/docs/basic/install.html); sizes from
[Docker Hub](https://hub.docker.com/_/python) and [Debian
packages](https://packages.debian.org/trixie/). Checked 22 December 2026.

What happens to your Dockerfile on our side: [why every build gets its own virtual machine](/articles/why-every-build-gets-its-own-vm).

A token for a private registry needs its own care, in Python too: [how to keep a build token out of the image](/articles/keep-npm-token-out-of-docker-image).
