**`exec format error` means the kernel refused to run a file because it
isn't a program for this machine: the system call `execve` returned
`ENOEXEC`.** In containers the usual cause is an architecture mismatch, such
as an `arm64` image built on an Apple silicon Mac and run on an `amd64`
server, or the other way round. The other causes are a script without a
`#!` line and a file that isn't really a binary. Check the architecture
first, then rebuild for the right platform.

```text
exec /usr/local/bin/docker-entrypoint.sh: exec format error
exec ./server: exec format error
standard_init_linux.go:228: exec user process caused: exec format error
```

## Causes

| Cause                                              | How to tell                                                                                  |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Image or binary built for another CPU architecture | `docker image inspect` or `file` shows `arm64`/`aarch64` on an `x86_64` host, or the reverse |
| A script without a shebang                         | The entrypoint is a `.sh` or `.py` file whose first line isn't `#!/bin/sh` (or similar)      |
| Not a binary at all                                | `file` says `HTML document`, `ASCII text` or `empty`: a failed download saved as the binary  |
| A binary for another operating system              | `file` says `Mach-O` (macOS) or `PE32` (Windows)                                             |

## Check the architecture

```sh
uname -m                                                # the host: x86_64 or aarch64
docker image inspect --format '{{.Os}}/{{.Architecture}}' IMAGE
docker buildx imagetools inspect IMAGE                  # every platform a tag offers
file ./server                                           # a single binary
```

`x86_64` and `amd64` are the same architecture; so are `aarch64` and
`arm64`.

## Fix it

1. **Build the image for the server's platform.** On an Apple silicon Mac,
   pass the platform explicitly:

   ```sh
   docker buildx build --platform linux/amd64 -t IMAGE --push .
   ```

   To publish one tag for both, use
   `--platform linux/amd64,linux/arm64`; each host then pulls its own.

2. **Cross-compile binaries for the target.** In Go,
   `GOOS=linux GOARCH=amd64 go build`. In Rust,
   `cargo build --target x86_64-unknown-linux-gnu`. A binary copied into
   an image keeps the architecture it was built for, whatever the base
   image is.
3. **Watch for build stages that download binaries.** A `curl` of a
   release asset named `...-arm64` or `...-darwin` gives the wrong file on
   the server. Pick the asset from `TARGETARCH` in a multi-platform build.
4. **Add the shebang.** Start the script with `#!/bin/sh` (or
   `#!/usr/bin/env python3`), and make it executable with `chmod +x`.

To run an image for another architecture locally, Docker Desktop emulates
it; it runs, slowly. Emulation hides the mismatch until the image
reaches a server without it.

## Running the image on Gregale

Gregale runs Linux/amd64. When a tag points to a multi-platform index, it
picks the `linux/amd64` image. An image with no `amd64` variant is
rejected before it deploys rather than failing at start-up. Check an image
first:

```sh
gregale doctor --image ghcr.io/acme/api:1.2
gregale deploy check --image ghcr.io/acme/api:1.2 --boot
```

`--boot` runs it with your local Docker as `linux/amd64`, the way Gregale
starts it; on an Apple silicon Mac that's under emulation. When an uploaded
binary is for another architecture, the deploy fails with
`422 app_arch_mismatch`, and the CLI suggests the cross-compile command for
your language. Apps that Gregale builds from source are built on amd64, so
native dependencies match. See
[container compatibility](/docs/container-compatibility).

Related: [deploy a private Docker image](/articles/deploy-private-docker-image-ghcr-ecr-docker-hub)
and [ImagePullBackOff](/articles/imagepullbackoff), which a missing
architecture can also cause in Kubernetes.

Sources: the [execve(2) manual page](https://man7.org/linux/man-pages/man2/execve.2.html)
and Docker's [multi-platform builds](https://docs.docker.com/build/building/multi-platform/),
checked on 9 December 2026.
