**A build runs code that you didn't write.** `npm install` can start scripts from
hundreds of packages, before anyone has looked at them. On a shared build server, one
bad script can reach the next customer's code. So on Gregale (we run it) each build
gets its own virtual machine, which is thrown away when the build is done.

We expected to pay for this with time. On December 22, 2026 we looked at 17 of our own
builds in a row:

| Step                               | Fastest | Slowest |
| ---------------------------------- | ------- | ------- |
| A new machine is ready             | 0.2 s   | 3.8 s   |
| The build starts after the machine | 0.1 s   | 0.1 s   |
| The build itself                   | 4.8 s   | 16.9 s  |

Two seconds, usually. That is a small price for not sharing a machine with strangers.

## What a build can see

We wrote a Dockerfile that prints what is around it, and built it twice:

```dockerfile
RUN echo "machine $(cat /proc/sys/kernel/random/boot_id)" \
 && echo "awake for $(cut -d. -f1 /proc/uptime) seconds" \
 && echo "processors $(nproc)" \
 && echo "memory $(awk '/MemTotal/ {print int($2/1024)}' /proc/meminfo) MB"
```

```text
first build                                    second build
machine 8360cf44-0459-4bae-bcf6-d71b91568c23   machine a63dd5bb-d315-4f85-a79d-f14c714f0aaf
awake for 2 seconds                            awake for 3 seconds
processors 2                                   processors 2
memory 1990 MB                                 memory 1990 MB
```

The first line is an ID that Linux makes when it starts. It is different, so these were
two different machines. They had been awake for two and three seconds.

Try the same on any build server that you use. If the machine has been awake for 40
days, ask what else ran on it.

## The four ways we looked at

| Way                                 | Why not                                                                       |
| ----------------------------------- | ----------------------------------------------------------------------------- |
| Docker on the servers that run apps | A build that breaks out of its container is on a machine with customers' apps |
| One separate build server for all   | Builds are apart from apps, but not from each other                           |
| Someone else's build service        | Your code goes to another company, and we wait for their queue                |
| A new small machine for each build  | It costs memory, and we must start it quickly                                 |

The first one is the easiest and many small platforms begin there. The problem is not
only attacks. A build that uses all the memory makes every app on that server slow.

With a machine, the limit is the machine itself: two processors and 2,048 MB. A build
that wants more fails alone. We don't need any other rule to protect the apps.

## How your code goes in and out

The machine has no open door. We don't log in to it, and nothing can connect to it.

1. We put your source on an empty disk.
2. We start the machine with that disk and with a second one that holds the cache of
   your app from last time.
3. The machine reads the source, builds, and writes the finished image to a disk.
4. It turns itself off.
5. We take the image from the disk. Each file in it is named after its own checksum, so
   a changed file can't pass as the old one.
6. We delete the disk with the source.

The cache is the only thing that stays. It belongs to one app and no other build can
read it. That is why the second deploy of an app is often much faster than the first.

## Builds must wait for visitors

Memory is limited on each server, and two things want it: builds, and apps that wake
up because someone opened a page. We decided that builds never win.

- One build at a time has a reserved place on each server. That memory is never sold
  to apps, so there is always room for it.
- More builds may borrow memory when the server is quiet. If apps need it back, the
  borrowed build stops and starts again later.

So on a busy day your deploy can wait in a line. We think that is right: you can wait
thirty seconds for a deploy, but a visitor doesn't wait thirty seconds for a page.

## What this costs you

**2 GB is not much.** Large Next.js or Rust projects can need more, and then the build
stops with an out-of-memory error. You can lower the number of parallel workers, or
build the image in your own CI and [deploy the finished image](/docs/container-deploy-image).

**15 minutes is the limit.** After that the build fails.

**No machine stays warm for you.** A tool that keeps a server in memory between builds,
such as a Gradle daemon, starts from zero each time. Only files in the cache survive.

**The build is not the whole deploy.** This surprised us most in our own numbers. The
builds above took seconds, but the deploys took between 30 seconds and several minutes.
After the build we turn the image into a disk, start the app once, check it and save a
snapshot for the next wake. On that same day, uploads to our storage were slow, and a
few of our deploys waited more than 15 minutes for them. Faster builds would not have
helped at all.

## When a shared builder is fine

If all code on the build server is yours, and you read what you install, a shared
machine with a warm cache is simpler and often faster. Many teams run one for years.

Reconsider when one of these becomes true: you build code from customers, you build
code that an AI agent wrote and nobody read yet, or the build server holds keys that
can reach production. The last one is common, and it is the first thing a bad package
looks for.

## What you can do anywhere

- **Turn off install scripts** if you don't need them: `npm ci --ignore-scripts`. Some
  packages with native parts need theirs, so test it.
- **Install from the lock file** (`npm ci`, not `npm install`), so today's build gets
  yesterday's packages.
- **Don't give the build your production secrets.** It needs a token for a private
  registry, not the database password. See
  [secrets only for the build](/docs/secrets-build-only).
- **Build once, and move the same image** from staging to production. A second build is
  a second chance for something to change.

## Check it yourself

1. Add the four lines above to a Dockerfile and build it on your current host.
2. Build again after a small change and compare the machine ID.
3. Look at the time that the machine has been awake.

Some hosts hide these values or build without a full machine. Then ask the support what
separates two customers' builds. It is a fair question, and a good host has a short
answer.

## Sources

The numbers are from our own build logs and the two test builds on December 22, 2026.
The limits are in the [build guide](/docs/build), and the design is in our public
[design document](https://github.com/poyrazK/faas/blob/main/docs/faas_implementation_spec.md),
section 4.5 and decision ADR-003. Others, checked December 22, 2026:
[npm install scripts](https://docs.npmjs.com/cli/v11/using-npm/scripts),
[npm ci](https://docs.npmjs.com/cli/v11/commands/npm-ci),
[Firecracker](https://firecracker-microvm.github.io/).

## Related

- [What a small VM for each app protects you from](/articles/microvm-isolation)
- [Why every one of our machines has the same IP address](/articles/why-every-vm-has-the-same-ip)
- [Promote staging to production without rebuilding](/articles/promote-staging-to-production-without-rebuilding)
