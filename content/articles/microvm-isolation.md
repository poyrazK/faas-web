**Gregale runs every app instance in its own Firecracker microVM.** Each app gets its
own Linux kernel, its own memory and its own network, so a crash, a memory leak or a
break-in in one app stays inside that app. There is nothing to set up. You deploy a
Dockerfile or your source code, and it starts in a VM of its own, on every plan.

To see what that means in practice, we deployed the same small Node.js app twice on
December 26, 2026. Then we made one copy run out of memory while we kept calling the
other one.

| What we did                                     | What happened                                                                       |
| ----------------------------------------------- | ----------------------------------------------------------------------------------- |
| Read the kernel's ID in both apps               | Two different kernels                                                               |
| Told app A to fill all of its memory            | One request got a `503`. About two seconds later it was answering again in a new VM |
| Called app B the whole time                     | 76 of 76 requests answered, from the same VM as before                              |
| Tried to reach private network addresses from A | No answer                                                                           |
| Tried to send mail from A on port 25            | No connection                                                                       |
| Asked for cloud login keys at the usual address | `404`. There are none to find                                                       |

## What it protects you from

- **A bad release.** A memory leak or a runaway loop uses up its own VM. Your other
  services don't slow down and don't restart.
- **A hole in the kernel.** Containers on one server share that server's kernel, so a
  bug in it can be a way from one container into the next. Here each app has its own
  kernel, and the processor keeps the VMs apart.
- **Code you didn't write.** A plugin, a customer's script or a new npm package runs
  behind the same wall as everything else.
- **Surprises during a build.** Each build runs in a separate VM that is thrown away
  afterwards. [Why every build gets its own VM](/articles/why-every-build-gets-its-own-vm)
  tells how we got there.

It also gives you a short answer when a customer sends a security questionnaire: every
app runs in its own VM, with its own kernel and filtered outbound traffic. The formal
version is in our [data processing agreement](/docs/dpa),
[security documentation](/docs/security) and [compliance page](/docs/compliance).

## What each app gets

| Part    | What you get                                                                                                                                          |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Kernel  | A Linux kernel that no other app uses                                                                                                                 |
| Memory  | The amount you choose. If the app needs more, only that app restarts                                                                                  |
| Network | A private network. Private address ranges and mail port 25 are closed. Ports 465 and 587 open only to the mail servers you put on the app's allowlist |
| Files   | A disk of its own. Nothing is shared with the server or with other apps, and files are temporary                                                      |
| Secrets | Stored encrypted, and given only to the app they belong to                                                                                            |
| Builds  | A separate VM for each build                                                                                                                          |

On the server itself, each VM runs as a different user with a small list of allowed
system calls. That is a second wall behind the first one.

## Check it yourself

Linux gives every running kernel a random ID. Add this route to any two apps:

```js
import { readFileSync } from 'node:fs';

app.get('/kernel', (_req, res) => {
  res.send(readFileSync('/proc/sys/kernel/random/boot_id', 'utf8'));
});
```

```bash
gregale deploy --name app-a
gregale deploy --name app-b
curl https://app-a.gregale.app/kernel
curl https://app-b.gregale.app/kernel
```

Two containers on the same server print the same ID, because they share one kernel. Our
two apps printed different ones.

Inside, both apps saw the same network address, `10.0.0.2`. That looks like a mistake,
but it is on purpose: [every VM has the same IP address](/articles/why-every-vm-has-the-same-ip).

## Your Dockerfile works as it is

You don't write any VM settings. The app needs to run on Linux/amd64, listen on
`0.0.0.0`, and use the port in `PORT` (8080 if you don't set one). Node.js, Python and Go
projects don't even need a Dockerfile. [Container compatibility](/docs/container-compatibility)
has the full list.

A VM per app doesn't make starts slow either. An idle app
[wakes from a saved copy of its memory](/features/firecracker-scale-to-zero) instead of
starting again, and we published
[the measurements](/research/firecracker-snapshot-restore-ssd-2026-09-09).

## What it doesn't do

- **It doesn't replace your own checks.** Who may read which order is still your code's
  job, and so are updates to the packages you use.
- **No privileged containers.** Docker-in-Docker, host networking and access to devices
  don't work.
- **Files don't last.** Keep data in managed Postgres or object storage.
- **It isn't a dedicated server.** Many VMs share one machine. If a contract asks for
  hardware of your own, this is not that.

## How other platforms separate apps

| Platform             | What your app runs in                                                                              |
| -------------------- | -------------------------------------------------------------------------------------------------- |
| **Gregale**          | A Firecracker microVM for each app instance, on every plan                                         |
| **Fly.io**           | A Firecracker microVM for each Machine. You choose and manage the Machines yourself                |
| **AWS Lambda**       | Firecracker microVMs. AWS built Firecracker, and you put the rest together from other AWS services |
| **Google Cloud Run** | A microVM in the second-generation environment, a gVisor sandbox in the first                      |
| **Heroku**           | Linux containers, called dynos                                                                     |
| **Render**           | Containers                                                                                         |
| **Railway**          | Its sandboxes are Linux VMs. The documentation doesn't say how normal services are separated       |

Checked against each vendor's public documentation on December 26, 2026:
[Fly.io architecture](https://docs.fly.io/reference/architecture),
[Firecracker](https://firecracker-microvm.github.io/),
[Cloud Run execution environments](https://docs.cloud.google.com/run/docs/about-execution-environments),
[Heroku dynos](https://devcenter.heroku.com/articles/dynos),
[Render on sandboxes](https://render.com/articles/what-are-sandboxes-and-why-your-agents-should-use-them),
[Railway sandboxes](https://docs.railway.com/sandboxes).

There is no extra charge for a VM per app, and no setting to turn on. It is how
[every plan](/pricing) works.
