**Use the JVM image unless memory or start time is a real problem for you. In our
test the native build used about a third of the memory and started in about 0.1
seconds, not 1.4. It also needed 2.8 GiB of memory and four minutes to compile on
every change. If your host builds images for you, check that its builder has that
much memory first.**

| Same small API                      | JVM image            | Native image            |
| ----------------------------------- | -------------------- | ----------------------- |
| Start to first reply                | 1.4 s                | 0.1 s                   |
| Memory after a load test            | 164 MB               | 49 MB                   |
| Median time at 50 requests a second | 2.0 ms               | 0.9 ms                  |
| Files you add to the base image     | 23 MB                | 48 MB                   |
| Base image, compressed              | 133 MB               | 9 MB                    |
| Base image, unpacked                | 374 MB               | 27 MB                   |
| Build step                          | Normal Maven package | 3 min 38 s of compiling |
| Peak memory while building          | Not measured         | 2.83 GiB                |

## What we tested

On 22 December 2026 we built one Quarkus 4.0.2 API both ways: a JSON route and a
route that reads one row from Postgres. The JVM version ran on OpenJDK 25 with
`-Xmx128m`. The native version was compiled with GraalVM Community 25.

Both ran directly on an M3 Pro laptop that had other work to do, not in Docker.
So the container files below are the ones Quarkus generates, and we didn't build
the images. Base image sizes come from the registries. Expect different compile
times on your CI machine, and more memory with more libraries.

## The JVM image

Quarkus writes this file to `src/main/docker/Dockerfile.jvm` when you create a
project. Without its comments it is:

```dockerfile
FROM registry.access.redhat.com/ubi10/openjdk-25-runtime:1.24
ENV LANGUAGE='en_US:en'
COPY --chown=185 target/quarkus-app/lib/ /deployments/lib/
COPY --chown=185 target/quarkus-app/*.jar /deployments/
COPY --chown=185 target/quarkus-app/app/ /deployments/app/
COPY --chown=185 target/quarkus-app/quarkus/ /deployments/quarkus/
EXPOSE 8080
USER 185
ENV JAVA_OPTS_APPEND="-Dquarkus.http.host=0.0.0.0"
ENV JAVA_APP_JAR="/deployments/quarkus-run.jar"
ENTRYPOINT [ "/opt/jboss/container/java/run/run-java.sh" ]
```

Keep the four `COPY` lines apart. Your libraries change rarely and your code
changes often. With separate layers, a code change uploads only the small `app`
and `quarkus` folders, and the server keeps the rest.

Build it with `./mvnw package` first, then `docker build -f
src/main/docker/Dockerfile.jvm .`

## The native image

```dockerfile
FROM quay.io/quarkus/ubi10-quarkus-micro-image:2.0
WORKDIR /work/
RUN chown 1001 /work && chmod "g+rwX" /work && chown 1001:root /work
COPY --chown=1001:root --chmod=0755 target/*-runner /work/application
EXPOSE 8080
USER 1001
ENTRYPOINT ["./application", "-Dquarkus.http.host=0.0.0.0"]
```

There is no Java in this image, only one executable. Build that executable for
Linux, even if you work on a Mac:

```bash
./mvnw package -Dnative -Dquarkus.native.container-build=true
```

The second flag compiles inside a Linux container. Without it, a Mac produces a
Mac program, and the container fails when it starts.

## Why native isn't the default choice

### The build is the expensive part

Compiling took 3 minutes 38 seconds and peaked at 2.83 GiB for an API with two
routes. A builder with 2 GB of memory is too small for that. On CI you also wait
for the compiler on every merge.

You can cap the compiler with `-Dquarkus.native.native-image-xmx=4g`. Set it too
low and the build fails or becomes slow.

### Some libraries need extra settings

GraalVM has to know at build time which classes will be used. Quarkus extensions
handle this for you. A plain Java library that looks up classes by name may
compile and then fail when you call it. So run your integration tests against the
native program, not only the JVM one: `./mvnw verify -Dnative`.

### One start is not one number

Our native app usually started in 0.04 to 0.27 seconds, but the very first launch
took 2.1 seconds while the system read the file from disk. A new server pulling
your image sees that slower case.

## Which to pick

| Your case                             | Pick                  |
| ------------------------------------- | --------------------- |
| One API, always running               | JVM                   |
| The app fits your current memory size | JVM                   |
| Starts often, and people wait for it  | Native                |
| Many copies on small machines         | Native                |
| Command-line tools and short tasks    | Native                |
| Slow start is the only complaint      | JVM with an AOT cache |

The last row is the middle way. In our test an AOT cache took the JVM version
from 1.4 to 0.9 seconds with no compiler and no library problems. It adds a 55 MB
file and doesn't save memory.

## Verify it

Start each image with the memory limit you plan to pay for, then load it:

```bash
docker run --rm -m 256m -p 8080:8080 my-api:jvm
docker run --rm -m 128m -p 8080:8080 my-api:native
docker stats --no-stream
```

Call every route at least once in the native image, above all those that use a
plain Java library. A missing class shows up only when the route runs.

## On Gregale

Gregale (we run it) takes either image, for linux/amd64. Its own build machines
have 2 GB of memory and a 15-minute limit, so don't plan to compile there.
Build the native image in your CI, push it, and deploy the image. The JVM version
can be built on Gregale. In our test both ran in less than the Free plan's 256 MB of
memory. The image itself has a limit too, counted unpacked: about 75 MB for native
fits Free, while about 400 MB for the JVM needs Hobby, at $10 a month. Idle apps wake from a snapshot of their memory,
which hides most of the JVM's start time, so there the case for native is memory
and not speed.

Related: [Spring Boot vs Quarkus](/articles/spring-boot-vs-quarkus), [Spring Boot
memory in Docker](/articles/where-to-host-spring-boot#how-much-memory-does-spring-boot-need) and [cold starts by
language](/articles/cold-start-times-by-language).

Sources: our test; Quarkus on
[containers](https://quarkus.io/guides/container-image), [native
builds](https://quarkus.io/guides/building-native-image) and [the AOT
cache](https://quarkus.io/guides/aot); image sizes from Red Hat's registry and
Quay. Checked 22 December 2026.
