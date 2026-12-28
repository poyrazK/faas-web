**`exec format error` means the kernel refused to run a file because it isn't a
program for this machine.** In containers the usual cause is an architecture
mismatch, such as an `arm64` image built on an Apple silicon Mac and run on an
`amd64` server, or the other way round. The other causes are a script without a
`#!` line and a file that isn't really a program. Compare the two
architectures first:

```sh
uname -m                                                # the machine: x86_64 or aarch64 (arm64 on a Mac)
docker image inspect --format '{{.Os}}/{{.Architecture}}' IMAGE
file ./server                                           # a single binary
```

If they differ, rebuild the image for the machine that runs it:

```sh
docker buildx build --platform linux/amd64 -t IMAGE --push .
```

`x86_64` and `amd64` are the same architecture. So are `aarch64` and `arm64`.

## What the error looks like

The same failure has a different wording in each place, because each program
reports the kernel's `ENOEXEC` in its own way:

| Where                        | Message                                                                   |
| ---------------------------- | ------------------------------------------------------------------------- |
| `docker run`, container logs | `exec /usr/local/bin/docker-entrypoint.sh: exec format error`             |
| A `RUN` step in a Dockerfile | `exec /bin/sh: exec format error`                                         |
| Older Docker versions        | `standard_init_linux.go:228: exec user process caused: exec format error` |
| AWS Lambda                   | `fork/exec /lambda-entrypoint.sh: exec format error`                      |
| zsh                          | `zsh: exec format error: ./server`                                        |
| bash                         | `./server: cannot execute binary file: Exec format error`                 |
| Python                       | `OSError: [Errno 8] Exec format error: './server'`                        |
| Node.js                      | `Error: spawn ENOEXEC`                                                    |
| systemd                      | `Failed at step EXEC`, with `status=203/EXEC`                             |

If the message says **`bad interpreter`** or **`no such file or directory`**
instead, the architecture is fine. The script's first line names a program that
isn't there, often because the file has Windows line endings and the kernel
looks for `/bin/sh^M`. Convert it with `dos2unix` or `sed -i 's/\r$//' script.sh`.

## Three broken images on a live server

The three common mistakes look alike, and none of them fails while the image is
built. On December 28, 2026 we deployed each one to Gregale, our hosting
platform, which runs `linux/amd64`:

| What was in the image                                  | Build               | When it started                                      |
| ------------------------------------------------------ | ------------------- | ---------------------------------------------------- |
| A Go program built for `arm64`, copied by a Dockerfile | Succeeded in 12.8 s | `fork/exec /server: exec format error`               |
| `start.sh` without a `#!` line                         | Succeeded           | `fork/exec /app/start.sh: exec format error`         |
| `start.sh` with `#!/bin/sh` and Windows line endings   | Succeeded           | `fork/exec /app/start.sh: no such file or directory` |

- **The base image was right in all three.** An `amd64` image with an `arm64`
  file in it passes every check that reads only the image's label, including
  `docker image inspect`. Run `file` on the program itself.
- **The first two messages are the same.** The path tells them apart: if it ends
  in `.sh`, read the script's first line before you rebuild anything.
- **The third one isn't about a missing file.** `/app/start.sh` was there. The
  kernel looked for `/bin/sh` followed by an invisible carriage return.
- **A restart can't help.** Each app was started again three times and failed the
  same way within the same second.

To catch all three before you push, start the image once for the server's
platform. A build alone won't show them:

```sh
docker run --rm --platform linux/amd64 IMAGE
```

## Causes

| Cause                                              | How to tell                                                                                  |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Image or binary built for another CPU architecture | `docker image inspect` or `file` shows `arm64`/`aarch64` on an `x86_64` host, or the reverse |
| A script without a shebang                         | The entrypoint is a `.sh` or `.py` file whose first line isn't `#!/bin/sh` (or similar)      |
| Not a program at all                               | `file` says `HTML document`, `ASCII text` or `empty`: a failed download saved as the binary  |
| A binary for another operating system              | `file` says `Mach-O` (macOS) or `PE32` (Windows)                                             |

## Fix an architecture mismatch

### Docker images

On an Apple silicon Mac, Docker builds `linux/arm64` unless you ask for
something else. Pass the server's platform, or publish one tag for both and let
each machine pull its own:

```sh
docker buildx build --platform linux/amd64 -t IMAGE --push .
docker buildx build --platform linux/amd64,linux/arm64 -t IMAGE --push .
docker buildx imagetools inspect IMAGE                  # every platform the tag offers
```

If the tag is right and the server still fails, it may be running an old copy.
Pull again with `docker pull --platform linux/amd64 IMAGE`.

### Docker Compose

Set the platform on the service, so nobody on the team has to remember the flag:

```yaml
services:
  api:
    build: .
    image: ghcr.io/acme/api:1.2
    platform: linux/amd64
```

### A `RUN` step that fails during the build

`exec /bin/sh: exec format error` in the middle of a build means the base image
is for another architecture and the builder can't emulate it. Docker Desktop and
current BuildKit releases include the emulators. If yours doesn't, install them
once on the build machine:

```sh
docker run --privileged --rm tonistiigi/binfmt --install all
```

Emulated builds are slow. For compiled languages, run the compiler natively and
cross-compile instead:

```dockerfile
FROM --platform=$BUILDPLATFORM golang:1.26 AS build
ARG TARGETOS TARGETARCH
WORKDIR /src
COPY . .
RUN CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH go build -o /server .

FROM gcr.io/distroless/static
COPY --from=build /server /server
ENTRYPOINT ["/server"]
```

### Binaries copied into an image

A binary keeps the architecture it was built for, whatever the base image is.
In Go, build it with `GOOS=linux GOARCH=amd64 go build`. In Rust, use
`cargo build --target x86_64-unknown-linux-gnu`. A build stage that downloads a
release file has the same problem: choose the file from `TARGETARCH` rather than
hard-coding `...-arm64` or `...-darwin`.

### Kubernetes

A cluster with both kinds of node runs the pod wherever there's room, so the
error shows up on some pods and not on others. Publish a multi-platform image,
or keep the pods on matching nodes:

```yaml
spec:
  nodeSelector:
    kubernetes.io/arch: amd64
```

### AWS Lambda

A function has one architecture, `x86_64` or `arm64`, and the image must match
it. Lambda doesn't accept an image that holds both. Build for the function's
architecture with `--platform linux/amd64` or `--platform linux/arm64`, or
change the function's architecture setting to match the image.

### A command on a Raspberry Pi or another Linux machine

When `sudo some-tool` or a freshly downloaded program fails this way, you have
the build for another processor. Compare `uname -m` with `file $(which some-tool)`
and download the right one: `arm64` or `aarch64` for a 64-bit Raspberry Pi
system, `armv7` or `armhf` for a 32-bit one, `amd64` for most PCs and servers.

## Fix a script without a shebang

This cause is easy to miss, because the script works in your terminal. We ran
the same one-line script, with no `#!` line, in four ways:

| How it was started                    | Result                                          |
| ------------------------------------- | ----------------------------------------------- |
| `./noshebang.sh` from zsh, bash or sh | Runs: the shell falls back to reading it itself |
| Python's `subprocess.run()`           | `OSError: [Errno 8] Exec format error`          |
| Node's `child_process.spawn()`        | `spawn ENOEXEC`                                 |

Docker's `ENTRYPOINT ["/start.sh"]` and systemd also start the file directly, with
no shell to fall back on. Put `#!/bin/sh` (or `#!/usr/bin/env python3`) on the
first line, with nothing before it, not even a blank line. Then make it
executable with `chmod +x`.

## Fix a file that isn't a program

`curl -o tool https://...` saves whatever the server sent, including a "Not
Found" page. If `file` says `HTML document` or the file is a few bytes long, the
download failed. Use `curl -fL`, which stops on an HTTP error instead of saving
it, and check the published checksum before you run the file.

## Running the image on Gregale

Gregale runs Linux/amd64. When a tag points to a multi-platform index, it
picks the `linux/amd64` image. An image with no `amd64` variant is refused
before it deploys. We checked `arm64v8/nginx:alpine` on December 28, 2026:

```sh
gregale doctor --image arm64v8/nginx:alpine
```

```text
registry-metadata — image_manifest_invalid
hint: oci: cannot select linux/amd64 image: no compatible image manifest …
      available platforms: ["linux/arm64/v8" "unknown/unknown"]
```

That check reads the image's manifest. It can't see an `arm64` program inside
an `amd64` image, so the three images above were built and then failed at
their first start. The version that was live before keeps serving in that case.
The deploy says that the app crashed before it became ready, and the reason is
in the app's log:

```sh
gregale logs my-api --since 30m
```

To find it earlier, `gregale deploy check --image IMAGE --boot` runs the image
with your local Docker as `linux/amd64`, the way Gregale starts it. On an Apple
silicon Mac that's under emulation.

You can also skip the question. Apps that Gregale builds from source are built on
amd64, so an Apple silicon Mac never has to cross-build, and native dependencies
match. See [container compatibility](/docs/container-compatibility).

Related: [deploy a private Docker image](/articles/deploy-private-docker-image-ghcr-ecr-docker-hub)
and [ImagePullBackOff](/articles/imagepullbackoff), which a missing
architecture can also cause in Kubernetes.

Sources: the [execve(2) manual page](https://man7.org/linux/man-pages/man2/execve.2.html),
Docker's [multi-platform builds](https://docs.docker.com/build/building/multi-platform/)
and the Compose [`platform`](https://github.com/compose-spec/compose-spec/blob/main/spec.md#platform) option,
AWS's [Lambda container images](https://docs.aws.amazon.com/lambda/latest/dg/images-create.html)
and Kubernetes' [node labels](https://kubernetes.io/docs/reference/labels-annotations-taints/#kubernetes-io-arch),
checked on 25 December 2026. The zsh, Python, Node.js and shebang results are
from our own test on macOS the same day, and the three broken images ran on
Gregale's production servers on 28 December 2026.
