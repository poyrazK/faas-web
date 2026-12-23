**Deploy the new version next to the one that is serving, give it 0% of the
traffic, and open it on its own URL.** It runs on the real servers with the real
settings, but your users keep getting the old version until you say so. On
Gregale (we make it) that is one flag, `gregale deploy --no-traffic`. In our run
the new version was ready to try after 37 seconds, and all six public requests
we sent at that point were still answered by the old one.

```sh
gregale deploy --no-traffic
```

```text
Staged v3 with 0% production traffic.
Preview: https://deploy-3-my-api.gregale.app
Production remains on v2
Promote: gregale release traffic promote --app my-api --release v3 --if-serving v2
```

This is often called a dark deployment. Gregale's gradual releases are in beta on
every plan.

## Try the new version

Open the preview URL in a browser, or send it the requests you care about:

```sh
curl https://deploy-3-my-api.gregale.app/account
```

The URL belongs to this one version, so a test script can use it without any
risk of hitting the old one by mistake. If you'd rather have an address that
stays the same from release to release, for a tester or a saved bookmark, give
the version a name:

```sh
gregale release alias set --app my-api --name candidate --release v3
```

Point `candidate` at the next version when you have one.

## Be careful with real data

The staged version uses your **production** settings, and that includes the
production database. That is what makes the test realistic, and it is also the
main risk:

| Do this on the staged version                         | Don't do this                                   |
| ----------------------------------------------------- | ----------------------------------------------- |
| Load the main pages and read-only API routes          | Place a real order with a real customer         |
| Sign in with a test account that exists in production | Run a script that changes many rows             |
| Check that it can reach the database and other APIs   | Test a migration that the old version can't use |

The last row matters most. Both versions share one database while you test. If
the new version needs a column removed or renamed, the old version breaks as
soon as the migration runs, with 0% of the traffic on the new one. Add first,
switch, and remove later.

To test changes to data, use a copy instead: a
[pull request preview](/articles/preview-environments) or a
[temporary copy with its own database](/articles/test-real-deployed-copy-with-own-database).

## Send users to it

Run the command that the deployment printed:

```sh
gregale release traffic promote --app my-api --release v3 --if-serving v2
```

The `--if-serving v2` part protects you from a teammate's release. If somebody
else put another version live while you were testing, the command stops instead
of replacing work you haven't seen. We tried it with an outdated version number.
It answered `Production revision changed`, exited with code 5, and left
production alone.

You don't have to switch everyone at once. This sends one request in ten to the
new version:

```sh
gregale release traffic set --app my-api --release v3 --percent 10
```

If people see both versions in turn at that point, read
[how to keep each user on one version](/articles/keep-user-on-one-version-during-canary).

## Go back if it was a mistake

```sh
gregale rollback my-api --wait
```

The old version is still there, so nothing is rebuilt. In our run it was
answering requests again 4.9 seconds after we ran the command.

## Do it in a script

With `--json`, the deployment prints the URL and the promotion command as
fields. This is enough for a small release script:

```sh
gregale --json deploy --no-traffic --yes > release.json
URL=$(jq -r .preview_url release.json)

curl --fail "$URL/healthz" && curl --fail "$URL/api/products" \
  && sh -c "$(jq -r .promotion_command release.json)"
```

If one of the checks fails, the script stops and nobody noticed anything. When
traffic is already split between two versions, the `promotion_command` field is
missing, because there is no single version to replace. Handle that case by
stopping too.

For GitHub, you don't have to write this yourself. See
[check a production release and confirm which version is serving](/articles/verify-production-deployment).

## What it costs

The staged version runs one extra instance while you use it, even if your plan
allows only one at a time. You pay for the seconds it runs, like any other
instance. When nobody calls it, it goes to sleep like the rest.

## What we tested

We ran these commands on production on December 23, 2026, with a small Node.js
24 app:

- The staged deployment took 37 seconds. Six of six public requests stayed on
  the old version, and the preview URL answered with the new one.
- Promotion moved traffic from 0% to 100%, and the next request got the new
  version.
- Promotion with an outdated `--if-serving` value was refused.
- The rollback took 4.9 seconds.
- We read `preview_url` and `promotion_command` from the JSON output of a second
  staged deployment.

We didn't run the script above from start to finish as one file.

## How the options compare

| Option                          | How you try the new version              | Good to know                                           |
| ------------------------------- | ---------------------------------------- | ------------------------------------------------------ |
| Gregale `--no-traffic`          | Its own URL, or a name you choose        | Containers and functions; you promote with one command |
| Google Cloud Run                | `--no-traffic --tag` gives it a tag URL  | The closest match if you are already on Google Cloud   |
| Vercel staged production        | The deployment's unique URL              | Best fit for Next.js; also uses production variables   |
| Two servers and a load balancer | A second address you set up yourself     | Works anywhere; you run and pay for both               |
| Feature flag                    | Turn the feature on for your own account | Tests one feature, not a new runtime or dependency     |

Checked on December 23, 2026.

**Choose a feature flag when** the change is one feature and the release itself
is not the risk. **Choose Cloud Run when** the rest of your system is on Google
Cloud. The two approaches also work well together.

## Check it yourself

1. Deploy a small change with `--no-traffic`.
2. Call your normal address a few times. You should see the old version only.
3. Call the preview URL. You should see the new one.
4. Promote with a wrong `--if-serving` value and check that it is refused.
5. Promote for real, then roll back once, so you know how long it takes.

## Sources

Gregale facts come from the run above and
[the guide to deploying without traffic](/docs/rollouts-dark-deploy). Others,
checked December 23, 2026:
[Cloud Run rollouts and traffic](https://cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration),
[Vercel: promoting a deployment](https://vercel.com/docs/deployments/promoting-a-deployment).

## Related

- [Check a release and confirm which version is serving](/articles/verify-production-deployment)
- [Canary deployments with automatic rollback](/articles/canary-deploys)
- [Test a release with a copy of real traffic](/articles/shadow-test-release-traffic-mirroring)
