**On Gregale you release several services with one command, and in the right order.** If one of
them is broken, the services that depend on it don't change either. Your visitors keep the old
version and notice nothing.

We tried it on December 26, 2026 with three services: `api` calls `auth`, and `auth` calls
`billing`. A script visited the app the whole time:

| What we did                              | What Gregale did                                                                                                         | Visits answered |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | --------------- |
| Released all three, with a broken `auth` | `billing` went online. `auth` never got ready, so it was refused after 49 seconds. `api` depends on it, so it stayed too | 89 of 89        |
| Fixed `auth` and released again          | Only `auth` and `api` changed. `billing` was already new, so it was left alone                                           | 86 of 87        |
| Released a new version of all three      | `billing` and `auth` first, `api` 5 seconds later. 48 seconds in total                                                   | 73 of 73        |
| Took that release back                   | `api` first, then `auth`, then `billing`. 32 seconds in total                                                            | 54 of 54        |

The one missing visit got a `503`, in the second when two services switched. To keep the test
short, we had told each service to move all visitors at once. Without that setting a new version
starts with 1% of the visits, and in that mode we counted 122 of 122.

## Tell Gregale who needs whom

The order comes from your Compose file:

```yaml
services:
  api:
    build: ./api
    ports: ['8080:8080']
    depends_on:
      auth: { condition: service_healthy }
  auth:
    build: ./auth
    expose: ['8080']
    healthcheck:
      test: ['CMD', 'wget', '-qO-', 'http://localhost:8080/healthz']
    depends_on:
      billing: { condition: service_healthy }
  billing:
    build: ./billing
    expose: ['8080']
    healthcheck:
      test: ['CMD', 'wget', '-qO-', 'http://localhost:8080/healthz']
```

```bash
gregale deploy --project
```

**Both parts matter.** `service_healthy` makes `api` wait for `auth`. The `healthcheck` tells
Gregale what a working `auth` looks like. In our first try we had neither. All three services
started to change at the same time, and the broken `auth` got its first 1% of the visits.

A service whose code hasn't changed isn't built and isn't restarted.

**How long it takes.** Normally each service moves its visitors in steps, and that takes a few
minutes. A service that waits for another one starts after it. For a small internal service you
can skip the steps, as we did in the test:

```bash
gregale app update auth --release-policy immediate
```

When a service fails, the deploy ends with an error, so your CI job turns red too. It names the
service and the reason:

```text
auth: failed after 49s: … answered 288 readiness probes at /healthz without a 2xx
api: failed after 54s: dependency "auth" … is unavailable; redeploy after fixing the dependency
```

## Take the whole release back

```bash
gregale project rollback shop --dry-run   # which service goes back to which version
gregale project rollback shop --yes
```

It goes the other way round, callers first. So a new `api` never talks to an old `auth` that
doesn't know it yet. Only the services that the last release changed go back. `--all` takes the
others back too. If a step fails, it stops and says how far it got, and you can start the same
command again.

A database migration doesn't go back by itself. If the release ran one, Gregale asks you to
confirm with `--acknowledge-releases`. Check first that the old code works with the new tables.

## The few seconds in between

This is not one single switch. The services change one after the other. In our third release, for
3 seconds the old `api` talked to the new `auth` and the new `billing`. During the way back it was
about 8 seconds.

So make each change fit the version before it:

1. **Add first.** Release `billing` with the new field, and keep the old one.
2. **Then use it.** Release `auth` and `api`, which read the new field.
3. **Then clean up.** Remove the old field in a later release.

This is good advice on any platform. A request that is already on its way can always meet the
version before.

## If everything must change at once

Gregale also has a release that switches all services in one step (`gregale deploy --project
--atomic`). It isn't open to every account yet, and it is a preview. If you need it, write to
support. This is what it adds:

- **One switch.** All new versions start without visitors. Then the whole group changes, or none
  of it.
- **A visitor stays on one group.** A caller sends the `X-Gregale-Release` header along, and a
  browser gets a cookie, `__Host-gregale_release`. Then calls between your services stay in the
  same group too.

[How these releases work](/docs/project-releases).

## How other platforms compare

| Platform                      | Releasing several services                                                                | Taking them back                                                                 |
| ----------------------------- | ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| **Gregale**                   | One project, in the order of `depends_on`; a broken service holds back those that need it | One command for all services of the last release, callers first                  |
| **Render**                    | A Blueprint describes several services                                                    | One service at a time                                                            |
| **Railway**                   | Changes to several services can be collected and applied together                         | One service at a time, with its image and variables                              |
| **Fly.io**                    | Process groups of one app share one image                                                 | No rollback command. You deploy an older image again                             |
| **Heroku**                    | Web and worker are parts of one app                                                       | `heroku rollback` takes back the whole app, but not its add-ons                  |
| **Vercel**                    | Services in one project (beta) deploy together                                            | They go back together                                                            |
| **DigitalOcean App Platform** | Several components in one app                                                             | The whole app goes back to one of the last ten deployments, without its database |

Checked on December 26, 2026:
[Render Blueprints](https://render.com/docs/blueprint-spec) and
[rollbacks](https://render.com/docs/rollbacks),
[Railway staged changes](https://docs.railway.com/deployments/staged-changes) and
[rollbacks](https://docs.railway.com/deployments/deployment-actions),
[Fly.io processes](https://docs.fly.io/launch/processes) and
[rollbacks](https://docs.fly.io/blueprints/rollback-guide),
[Heroku releases](https://devcenter.heroku.com/articles/releases),
[Vercel Services](https://vercel.com/docs/services),
[DigitalOcean App Platform](https://docs.digitalocean.com/products/app-platform/how-to/manage-deployments/).

If one switch for everything is what you need today, look at Vercel's Services.

## What it costs

Nothing extra. An app with two or more services needs Hobby ($10 a month) or higher. See
[pricing](/pricing).

## Related

- [Put a Docker Compose app online](/articles/deploy-docker-compose-app-to-production)
- [Deploy only the services that changed](/articles/deploy-only-changed-monorepo-services)
- [Releases that go back by themselves](/articles/canary-deploys)
- [Go back after a bad migration](/articles/rollback-code-and-database)
- [Docs: apps with several services](/docs/multi-service) and
  [roll back a project](/docs/compose-rollback)
