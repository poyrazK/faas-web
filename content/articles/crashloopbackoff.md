**`CrashLoopBackOff` means a container in a Kubernetes pod keeps exiting, and
the kubelet is waiting longer and longer before it starts it again.** It's a
status, not the error. The error is in the container's last exit and in what
it printed before it stopped. Read both:

```sh
kubectl describe pod my-pod          # Last State: Terminated, Reason, Exit Code
kubectl logs my-pod --previous       # output of the container run that crashed
```

`--previous` matters. Without it you get the logs of the current attempt,
which may not have started yet. The exit code points to the cause:

| `Last State` in `kubectl describe`             | Likely cause                                                                    |
| ---------------------------------------------- | ------------------------------------------------------------------------------- |
| `Reason: Error`, `Exit Code: 1`                | The app threw on startup: a missing variable, a bad config, a failed connection |
| `Reason: Completed`, `Exit Code: 0`            | The process finished: the command runs a task, not a server                     |
| `Reason: OOMKilled`, `Exit Code: 137`          | The container passed its memory limit                                           |
| `Exit Code: 143`, or `137` without `OOMKilled` | Kubernetes stopped it, often after a failed liveness probe                      |
| `Exit Code: 127` or `126`                      | The command isn't found or isn't executable                                     |
| `Exit Code: 139`                               | Segmentation fault, often a native library built for another platform           |
| Events show `Liveness probe failed`            | The probe kills a container that's alive but slow or on the wrong port          |

## How the back-off works

After a container exits, the kubelet restarts it with a delay of 10 seconds,
then 20, 40 and so on, up to 5 minutes. Once the container has run for 10
minutes without trouble, the delay resets. During the wait the pod shows
`CrashLoopBackOff`; during an attempt it shows `Running` or `Error`. A pod
that looks healthy for a few seconds and then falls back is still crashing.

Since Kubernetes 1.35, a node can set a lower cap with
`maxContainerRestartPeriod`. The first delay is still 10 seconds.

## Common causes

### 1. The app exits on startup

A missing environment variable, a secret that isn't mounted, a database that
isn't reachable yet, or a migration that fails makes the process exit with
code 1. `kubectl logs --previous` shows the stack trace. Check that every
`env` and `envFrom` reference exists in the namespace with
`kubectl get secret,configmap`. Make startup retry its dependencies instead of
exiting on the first refused connection.

### 2. The process isn't a server

A container whose command finishes exits with code 0. Kubernetes restarts it
because a `Deployment` expects it to keep running. That happens when the
command is a build step, a script that runs in the background and returns, or
a shell that runs `npm start &`. Run the server in the foreground as the
container's main process. Run one-off tasks as a `Job` instead.

### 3. Out of memory

`OOMKilled` with exit code `137` means the container used more than
`resources.limits.memory`. A JVM or Node process sized for the whole machine,
not the container, does this at startup. Raise the limit, or size the
runtime to it: `-XX:MaxRAMPercentage=75` for Java,
`--max-old-space-size` for Node. See [exit code 137](/articles/exit-code-137-oomkilled).

### 4. The liveness probe kills it

A liveness probe that fails restarts the container even though the app would
have come up. Common reasons: the probe checks a port the app doesn't listen
on, or the app takes longer to start than `initialDelaySeconds` plus the
failure threshold allows. Give slow starters a `startupProbe`, so liveness
checks begin only after the app is up:

```yaml
startupProbe:
  httpGet: { path: /healthz, port: 8080 }
  failureThreshold: 30
  periodSeconds: 5
livenessProbe:
  httpGet: { path: /healthz, port: 8080 }
  periodSeconds: 10
```

### 5. The wrong command or image

Exit code `127` means the command doesn't exist in the image. `126` means
it isn't executable. A binary built for another CPU fails with
[exec format error](/articles/exec-format-error). Run the image locally with
the same command to see it: `docker run --rm my-image:tag`.

## What other platforms do with a crashing process

Checked 18 December 2026.

| Platform        | When the process keeps exiting                                                                                    |
| --------------- | ----------------------------------------------------------------------------------------------------------------- |
| Kubernetes      | Restarts it after 10 s, 20 s, 40 s… up to 5 minutes; resets after 10 minutes of running                           |
| Docker          | With a restart policy, waits 100 ms before the first restart and doubles the delay each time                      |
| Heroku          | Restarts the first crash at once, then waits up to 20, 40, 60, 180 and 320 minutes, then every 320 minutes        |
| Fly.io Machines | The default `on-failure` policy retries up to 10 times within 5 minutes                                           |
| Gregale         | A new version that crashes before it's ready fails its deploy; running instances that stop answering are replaced |

## The same failure on Gregale

Gregale doesn't use Kubernetes, but the causes are the same, and the
safeguards work differently:

- **A release that crashes on start never takes traffic.** A new version goes
  live only after it starts listening and, if it has a health path, answers
  it. An app that exits first fails its deployment with `app_startup_crash`,
  and the previous version keeps serving. `gregale logs my-api --latest-failure` shows what it
  printed.
- **A running instance that stops answering is replaced.** Gregale checks a
  running app every 5 seconds. After 3 failures in a row it destroys the
  instance, and the next request starts a fresh one. In the dashboard, the
  app's **Instances** page shows how many times each was replaced and a
  crash-loop notice after 3.
- **A loop stops instead of backing off.** If an app's instances are replaced
  3 times within 5 minutes, Gregale parks the app and refuses new wakes, with
  the reason `liveness_exhausted`. Fix the cause, deploy, then run
  `gregale app wake my-api`. See [health checks and restarts](/docs/health-checks).
- **Alert on failed boots, and roll back.** The `boot_failing` preset fires at
  3 failed boots in 15 minutes:

  ```sh
  gregale alert preset enable boot_failing --app shop --channel OPS_SLACK_ID
  ```

  A `boot_failures` rule with `--action rollback` also rolls back a release
  that already went live and then started failing to boot. See
  [alert when your app fails to start](/docs/alerts-boot-failures).

Related: [ImagePullBackOff](/articles/imagepullbackoff), which fails before the
container starts, [deployment health checks](/articles/deployment-health-checks),
and [exit code 137 (OOMKilled)](/articles/exit-code-137-oomkilled).

Sources: Kubernetes [Pod Lifecycle](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/)
and [probes](https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/),
Docker's [restart policies](https://docs.docker.com/engine/containers/start-containers-automatically/),
[Heroku dyno restarts](https://devcenter.heroku.com/articles/dyno-restarts)
and the [Fly.io Machine restart policy](https://fly.io/docs/machines/guides-examples/machine-restart-policy/),
checked 18 December 2026.
