**A Docker port mapping can point to a port where Ktor never started a listener.** Read the port in the application, bind to all IPv4 interfaces inside the container and check a real route after each restart.

The [Ktor starter](https://github.com/gregale-dev/ktor-starter/tree/ae206ea573ef740ca392998b5d3778ccee8a9d79) serves a synthetic tide reading. It uses Ktor 3.6.3 with Netty, Kotlin 2.5.0 and Maven. It has no database or external dependencies at request time.

## Give the listener an explicit port

The example reads `PORT` once in `main`. It falls back to 8080 only when the variable is missing. A malformed value stops the process before it binds a socket.

```kotlin
val raw = System.getenv("PORT") ?: "8080"
val port = raw.toIntOrNull()?.takeIf { it in 1..65535 }
    ?: error("PORT must be a number between 1 and 65535")

embeddedServer(Netty, host = "0.0.0.0", port = port) {
    // Install routes here.
}.start(wait = true)
```

The Dockerfile’s `EXPOSE 8080` describes the default container port. Changing the host side of a [Docker port mapping](https://ktor.io/docs/docker.html#port-mapping) leaves the JVM listener unchanged. If you supply a different value inside the container, send traffic to that port.

## Test two ports locally

Use JDK 21 or 25, Maven 3.9, Python 3.10 or later and Git. Run this example on a private development network on macOS or Linux. The test briefly listens on all IPv4 interfaces.

```sh
git clone https://github.com/gregale-dev/ktor-starter.git
cd ktor-starter
git checkout --detach ae206ea573ef740ca392998b5d3778ccee8a9d79
mvn -B -ntp package
python3 check.py
```

We ran the local checks on JDK 25. The process rejected `0`, `65536` and `bad`. It then started on 18137 and 18138 in separate runs. The test checks the application readiness text, the station response, the missing-station status and a new startup marker.

## Deploy a single public demo

Check your [plan allowance](/pricing) and sign in with the [Gregale CLI](/docs/cli). Choose a new app name. The Docker build copies compiled classes and their runtime dependencies into a Java 21 image and runs the server as an unprivileged user.

```sh
APP=ktor-harbor-$(date +%s)
gregale deploy --name "$APP" --source=worktree --no-require-authn --rollout immediate --wait
URL="https://$APP.gregale.app"
python3 check.py "$URL"
```

Save the UUID that the check prints. It comes from a value the JVM creates once at startup. Our test used one US instance with 512 MB of memory. With multiple replicas a different marker could simply mean another instance served the request.

## Verify a fresh restart

Run this only on your disposable demo. A fresh restart replaces the process and can interrupt traffic.

```sh
gregale app restart "$APP" --fresh --wait
python3 check.py "$URL"
```

In our test the restart completed in two platform attempts. The second check returned a different UUID. Before and after the restart, `/checks/ready` returned `harbor-ready`, `/tides/pier` returned JSON with `levelCm` equal to 42, and `/tides/missing` returned 404.

The configured health path can be answered at the edge. Checking a second route gives you evidence that the application is serving traffic. The two successful checks leave open whether any requests failed during the restart. An [idle snapshot restore](/docs/scale-to-zero-idle-timeout) can also preserve the startup marker. In a separate [four-runtime study](/research/runtime-starts-and-parked-requests-2026-12-18), the marker stayed the same after 28 of 32 explicit parks. That experiment used other servers and did not test Ktor.

When finished, verify the app name and run `gregale app delete "$APP"`.
