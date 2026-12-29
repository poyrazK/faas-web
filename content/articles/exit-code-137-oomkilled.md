**Exit code 137 means the process was killed with SIGKILL: shells and container
runtimes report a process killed by signal N as 128 + N, and SIGKILL is
signal 9.** Most of the time the sender is the kernel's out-of-memory (OOM)
killer, because the process or its container went past its memory limit;
Kubernetes then shows the reason `OOMKilled`. Confirm it was memory, then
either give the process more memory or make it use less.

SIGKILL can't be caught or ignored, so the app logs nothing about it: the log
just stops.

## 137 vs 143 vs 139

| Exit code | Signal       | Usual cause                                                                       |
| --------- | ------------ | --------------------------------------------------------------------------------- |
| **137**   | SIGKILL (9)  | The OOM killer; `kill -9` or `docker kill`; a stop that ran past its grace period |
| 143       | SIGTERM (15) | A normal stop request the app didn't handle by exiting cleanly                    |
| 139       | SIGSEGV (11) | A segmentation fault, usually in native code                                      |

A 137 that follows a stop request (a deploy, `docker stop`, a pod deletion)
means the app ignored SIGTERM and was killed when the grace period ran out. That's a shutdown problem, not a
memory one: handle SIGTERM and exit.

## Confirm it was memory

```sh
docker inspect --format '{{.State.OOMKilled}} {{.State.ExitCode}}' CONTAINER
kubectl describe pod POD          # Last State: Terminated, Reason: OOMKilled, Exit Code: 137
sudo dmesg -T | grep -i -E 'out of memory|killed process'
```

`docker stats` and `kubectl top pod` show memory use over time; watch it climb
before the kill.

## We filled a 256 MB app until it was killed

On 29 December 2026 we deployed a small Flask app with one Gunicorn worker to Gregale, our
hosting platform, gave it 256 MB, and let each request keep 20 MB more:

| Requests so far | Memory of the worker | Still free |
| --------------- | -------------------- | ---------- |
| 0               | 36 MB                | 155 MB     |
| 1               | 56 MB                | 132 MB     |
| 4               | 118 MB               | 69 MB      |
| 7               | 177 MB               | 12 MB      |
| 8               | Killed at 184 MB     |            |

**A 256 MB app never has 256 MB for itself.** The system showed 229 MB in total, and the
platform reported a peak of 199 MB at the kill. Plan with about three quarters of the number
you pay for.

The caller of the eighth request got a 503. The next request waited 2.5 seconds for a fresh
copy of the app and then got a 200. Three lines in the log told the story:

```text
Out of memory: Killed process 585 (gunicorn) total-vm:515552kB, anon-rss:188860kB
app out of memory: the kernel killed a workload process (peak 199 MB)
[ERROR] Worker (pid:585) was sent SIGKILL! Perhaps out of memory?
```

**Don't trust the last line alone.** We then killed a worker by hand while 154 MB was free, and
Gunicorn printed the same "Perhaps out of memory?". It only knows that the signal was 9. The
kernel's `Out of memory: Killed process` line is the proof, and without it something else sent
the signal.

### Two ways to run out without a leak

**Too many workers.** The same app, 256 MB, no traffic:

| Gunicorn workers | Free memory                                               |
| ---------------- | --------------------------------------------------------- |
| 1                | 155 MB                                                    |
| 2                | 133 MB                                                    |
| 4                | 92 MB                                                     |
| 6                | 46 MB                                                     |
| 8                | 8 MB                                                      |
| 12               | None: workers were killed about 2 seconds after the start |

This app does nothing. A real one with a database client and an ORM needs several times as much
for each worker, so the limit comes sooner.

**Files in `/tmp`.** With the worker at 98 MB, a 60 MB file written to `/tmp` took 60 MB of the free
memory, and a second one got the worker killed. The same files in `/var/tmp` changed nothing: three
of them left the free memory at 152 MB, because that folder is on disk. Check yours with `df -h
/tmp`. If it says `tmpfs`, your files are memory.

## Fix it

1. **Give it more memory.** Raise the container's limit (`--memory`, or
   `resources.limits.memory` in Kubernetes) if the app's normal working set
   simply doesn't fit.
2. **Find what grows.** A steady climb until the kill is a leak: an unbounded
   cache or map, a queue that never drains, or listeners added per request. A
   spike is usually a whole file or response read into memory at once: stream
   it instead.
3. **Cap the runtime below the limit.** A heap allowed to grow past the
   container's limit gets killed instead of collecting garbage. In Node.js set
   `--max-old-space-size` (see [JavaScript heap out of memory](/articles/javascript-heap-out-of-memory));
   in Java, `-XX:MaxRAMPercentage`.
4. **Count every process.** Each worker adds its own memory, as the table above
   shows. Fewer workers with more threads may be all you need.
5. **Move large files off in-memory folders.** `/dev/shm` always is one, and `/tmp`
   often is.

## Running the app on Gregale

Each instance of an app has a fixed amount of RAM, the app's RAM setting, up
to the plan's ceiling: 256 MB on Free, 512 MB on Hobby, 1024 MB on Pro and
2048 MB on Scale. There's no swap: past that size, the process is killed.

`gregale app health APP --explain` shows the out-of-memory kills of the last 24 hours, with the
memory peak and the limit. `gregale logs APP` has the kernel's line. Raise the RAM with
`gregale app update APP --ram MB`, and alert on kills:

```sh
gregale alert create --app shop --name "Out of memory" \
  --metric oom_kills --comparison gt --threshold 0 --window-spec 1h \
  --channel CHANNEL_ID
```

To catch it before deploying, `gregale deploy check --image IMAGE --boot` runs
the image locally with the same memory and no swap, and reports
`boot_oom_killed`. On Gregale `/tmp` and `/dev/shm` are RAM-backed, up to half
the instance's RAM, so large scratch files belong in `/var/tmp` instead. An app
built from source can't write to its own folder. See [out-of-memory alerts](/docs/alerts#out-of-memory-kills) and
[running containers on Gregale](/docs/container-compatibility).

Builds run in their own microVM with 2048 MB. A build that runs out of memory
fails as a resource failure; see [build memory](/docs/build#memory).

If the kills happen only when someone opens one route, [give that route its own
app](/articles/move-memory-heavy-route-to-own-app) so it can't stop the others.

Related: [ECONNRESET](/articles/econnreset-socket-hang-up) for what clients
see when an instance is killed mid-request, and
[no space left on device](/articles/no-space-left-on-device) for the disk
equivalent.

Sources: the [signal manual page](https://man7.org/linux/man-pages/man7/signal.7.html),
Kubernetes' [memory resources task](https://kubernetes.io/docs/tasks/configure-pod-container/assign-memory-resource/)
and Docker's [resource constraints](https://docs.docker.com/engine/containers/resource_constraints/),
checked on 8 December 2026. The memory tests ran on Gregale on 29 December 2026
with Gunicorn 27.0.1.

To choose the right size, see [how much memory your app needs](/articles/how-much-memory-does-my-app-need).
