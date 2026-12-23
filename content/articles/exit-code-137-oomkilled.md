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
4. **Count every process.** Workers multiply memory: four Gunicorn workers use
   about four times one worker's memory. Fewer workers or threads may be the
   cheapest fix.
5. **Remember in-memory filesystems.** Files written to a tmpfs, such as
   `/dev/shm` and, on some systems, `/tmp`, count as memory.

## Running the app on Gregale

Each instance of an app has a fixed amount of RAM, the app's RAM setting, up
to the plan's ceiling: 256 MB on Free, 512 MB on Hobby, 1024 MB on Pro and
2048 MB on Scale. There's no swap: past that size, the process is killed.

`gregale debug status APP` lists the app's recent out-of-memory kills, each
with the memory peak, the RAM size, the deployment and the outcome: the
deployment failed if it wasn't live yet, or the instance was replaced if a
live release kept serving on a new one. Raise the RAM with
`gregale app update APP --ram MB`, and alert on kills:

```sh
gregale alert create --app shop --name "Out of memory" \
  --metric oom_kills --comparison gt --threshold 0 --window-spec 1h \
  --channel CHANNEL_ID
```

To catch it before deploying, `gregale deploy check --image IMAGE --boot` runs
the image locally with the same memory and no swap, and reports
`boot_oom_killed`. On Gregale `/tmp` and `/dev/shm` are RAM-backed, up to half
the instance's RAM, so large scratch files belong in the working directory
instead. See [out-of-memory alerts](/docs/alerts#out-of-memory-kills) and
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
checked on 8 December 2026.

To choose the right size, see [how much memory your app needs](/articles/how-much-memory-does-my-app-need).
