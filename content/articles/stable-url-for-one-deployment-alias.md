**On Gregale you can give one version of your app a name and an address of its own.** Your tester
keeps one bookmark, `candidate`, and you decide which version is behind it. Or you call the
version from yesterday `previous`, and compare it with the new one, side by side. Your customers
notice nothing, because the normal address of the app stays as it is.

We tried it on December 26, 2026 with a small app, and also found out when such an address ends:

| Step                                                   | The app's normal address | The named address         |
| ------------------------------------------------------ | ------------------------ | ------------------------- |
| Released v4 without visitors and called it `candidate` | v3, for 30 of 30 visits  | `candidate` shows v4      |
| Called v3 `previous`, then gave v4 to everybody        | v4 after about a second  | `previous` still shows v3 |
| Let the app sleep, then opened `previous`              | asleep                   | v3 woke up in 0.7 seconds |
| Released v5 the normal way                             | v5                       | Both closed, with `409`   |

## Give a version a name

```bash
gregale release list --app my-api
gregale release alias set --app my-api --name candidate --release v4
```

The second command prints the address:

```text
Alias candidate now points to v4: https://tag-candidate-<app id>.gregale.app
```

**For the next version, run it again with the same name.** The address stays the same, and it
shows the new version from then on. That is the difference to the address with a number that
every version gets anyway (`deploy-4-my-api.gregale.app`). A bookmark, a test script or a note in
your team chat doesn't have to change.

Use it together with `gregale deploy --no-traffic`. The new version is online then, but nobody gets
it until you say so. The whole way, with the checks and the switch, is in
[test a new version in production before users get it](/articles/test-new-version-in-production-before-users).

## Keep the old version within reach

Before you switch, give the version that is online now a name too:

```bash
gregale release alias set --app my-api --name previous --release v3
gregale release traffic promote --app my-api --release v4
```

Now you have both. You can compare a page, or show a colleague how it was. And if the new version
is wrong, `gregale rollback my-api` brings the old one back to everybody.

## How long such an address works

**Until the next normal release.** `gregale deploy` replaces the version before it, and then its
address answers this:

```text
409 deployment v3 is superseded and no longer serves traffic;
    point the alias at a live revision
```

As long as you release with `--no-traffic` and then `promote`, the old versions stay ready and
keep their addresses. In our test that went on over several releases, until we used the normal way
once.

So it is a good link for a review this week. It isn't a link to put into a contract. An earlier
version of this page said that the address keeps working after newer releases. That was wrong, and
this test showed it.

| You need                                                | Use                                                    |
| ------------------------------------------------------- | ------------------------------------------------------ |
| One bookmark for whatever is being tested right now     | A name, as above                                       |
| A link for each pull request, with its own data         | [Preview environments](/articles/preview-environments) |
| Two versions online for months, such as `/v1` and `/v2` | Two apps                                               |
| To give a new version to a few customers first          | [A canary release](/articles/canary-deploys)           |

## Good to know

- **It's the real thing.** A named version uses your real settings and your real database. An order
  that you place there is a real order.
- **The address has your app's lock.** If the app needs a password or a key, this address does
  too. If your app is open, everybody who has the link can open it.
- **An old, replaced version can't get an address.** Go back to it first, or deploy it again.
- `gregale release alias delete --app my-api --name candidate` removes the address, not the
  version.

## How other platforms compare

| Platform             | An address for one version                                                                                                                               |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Gregale**          | A name that you choose, for a version that is online or waiting. Until a normal release replaces it                                                      |
| **Google Cloud Run** | The same idea: `gcloud run deploy --no-traffic --tag NAME`                                                                                               |
| **Vercel**           | Every version gets its own address by itself. It works as long as the version is kept, 30 days by default on Hobby and Pro. Public unless you protect it |

If you need a lasting link for every single version, Vercel does that better.

Checked on December 26, 2026:
[Cloud Run](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration),
[Vercel's addresses](https://vercel.com/docs/deployments/generated-urls) and
[how long it keeps versions](https://vercel.com/docs/deployment-retention).

## What it costs

Nothing extra. A version that waits is asleep and uses no running time until somebody opens it.
The feature is in beta on every plan:

| Plan  | Addresses per app |
| ----- | ----------------: |
| Free  |                 5 |
| Hobby |                10 |
| Pro   |                25 |
| Scale |                50 |

## Related

- [Releases that go back by themselves](/articles/canary-deploys)
- [Keep a broken version away from visitors](/articles/deployment-health-checks)
- [Find out which version is online](/articles/verify-production-deployment)
- [Docs: a version without visitors](/docs/rollouts-dark-deploy),
  [deployment aliases](/docs/deploy-from-github#deployment-aliases) and [pricing](/pricing)
