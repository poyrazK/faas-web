**A startup without a DevOps engineer should host its backend on a managed platform that
does that work itself: builds, safe releases, database backups, certificates, scaling,
separation between apps, alerts and a limit on the bill.** On Gregale (we make it) all of
that comes with `gregale deploy`. Before you choose a platform, ask what happens when a
release goes wrong and nobody is watching.

So we tried that on December 26, 2026. We released a version of a small shop whose checkout
failed every time, and then we did nothing:

| Time             | What happened                                                            |
| ---------------- | ------------------------------------------------------------------------ |
| Start            | The broken version went live for 1% of visitors                          |
| 93 seconds later | It was gone. Everyone was back on the old version, and nobody touched it |
| In between       | 7 of 1,472 requests failed                                               |

A health check would not have caught this, because the app itself was running fine. On a
platform that moves everyone to the new version at once, every checkout would have failed
until a person noticed.

## The jobs, and who does them

| Job                      | On Gregale                                                                                                  |
| ------------------------ | ----------------------------------------------------------------------------------------------------------- |
| Build and deploy         | One command, or a push to GitHub. A Dockerfile works, and so does plain Node.js, Python or Go code          |
| Release safely           | Each release goes to 1%, 10%, 50% and then everyone, and goes back by itself if it fails (beta, every plan) |
| Undo                     | `gregale rollback` brings back any earlier version                                                          |
| Database and backups     | Managed Postgres that can be restored to an earlier point in time, from Hobby                               |
| Files                    | Private storage that works with S3 tools                                                                    |
| Domains and certificates | Your own domain with a certificate that renews itself, on every plan                                        |
| Passwords and keys       | Stored encrypted, and changed without a new deploy                                                          |
| Busy and quiet hours     | More copies start when traffic grows, from Hobby. Quiet apps sleep and wake for the next request            |
| Work on a schedule       | Cron jobs on every plan. Longer processes with retries are in beta, from Hobby                              |
| Security                 | A separate virtual machine for each app, and a check of every deploy for known holes and leaked keys (beta) |
| Watching it              | Logs on every plan. Alerts to Slack, PagerDuty or email are in beta, from Hobby                             |
| Reviewing changes        | A working copy of the app for each pull request, on every plan                                              |
| The bill                 | A hard spend cap on every paid plan                                                                         |

## How long the setup takes

We timed each step on production between December 22 and 26, 2026:

| Step                                      | Time       |
| ----------------------------------------- | ---------- |
| A new app, from source code to a live URL | 33 seconds |
| A Postgres database, connected to the app | 22 seconds |
| A private bucket for files                | 5 seconds  |

```bash
gregale deploy --name my-api
gregale add postgres --app my-api
gregale add bucket uploads --app my-api
```

After that, a normal week needs three commands: one to deploy, one to read the logs, and one
to go back.

```bash
gregale deploy
gregale logs my-api
gregale rollback my-api
```

## What your team still does

A platform takes away the servers. It doesn't take away the product:

- **Who may see what.** Permissions are part of your code.
- **Your tables.** Gregale can run your migration before a release takes traffic. Writing one
  that works with both the old and the new version is your job.
- **Updates to the packages you use.** The deploy check tells you which ones have known
  holes. Someone has to upgrade them.
- **Slow problems.** A bad release goes back by itself. A bug that has been there for a week
  needs a person, so decide who gets the alert.

One person can do this next to building the product. If a platform needs a second person to
keep it running, look for another one.

## The other ways

| Way                                    | What you get                                      | What stays with you                                                                                   |
| -------------------------------------- | ------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| **Render, Railway, Heroku**            | Builds, certificates and databases, as here       | Watching each release. All traffic moves to the new version together, and going back is a manual step |
| **Fly.io**                             | The same, closer to the machines, in many regions | Choosing a release strategy. Its canary checks one machine before it updates the rest                 |
| **Google Cloud Run or AWS containers** | Full control                                      | Putting together the database, network, permissions, pipeline and alerts                              |
| **Your own server or Kubernetes**      | The lowest price for raw computing power          | Everything: updates, backups, certificates, and the phone at night                                    |

Release behavior checked against each vendor's public documentation on December 26, 2026:
[Render](https://render.com/docs/deploys),
[Railway](https://docs.railway.com/reference/deployments),
[Heroku](https://devcenter.heroku.com/articles/preboot),
[Fly.io](https://docs.fly.io/launch/deploy).

For a full comparison, see [Railway alternatives](/articles/railway-alternatives) and
[Heroku alternatives](/articles/heroku-alternatives). If someone suggests a cluster,
[managed or self-managed Kubernetes](/articles/managed-kubernetes-vs-self-managed-cluster)
shows how much work each one leaves you.

## When Gregale is the wrong choice

- **You need several regions today.** Gregale runs in one.
- **Your app must keep files on its own disk.** Here they belong in Postgres or in a bucket.
- **You need Docker inside Docker** or special access to the machine.
- **You must have a team on the phone all night.** Ask any small platform, including us, what
  its support covers before you sign.

## Start small

Move one service first, such as an internal API, and break it on purpose. Release a version
that fails and see what happens. It is the best ten minutes you can spend on choosing a host.

[Get started](/docs/quickstart) takes you to the first deploy, and
[how Gregale works](/features/how-gregale-works) follows one from the source code to a live
URL. [Canary deploys](/articles/canary-deploys) explains the gradual releases, and
[a backend without DevOps](/solutions/backend-without-devops) and [pricing](/pricing) cover
the rest.
