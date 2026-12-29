**On Gregale, every production release is a canary.** The new version first gets 1% of your
visitors. It gets more only while it works as well as the old one. If it starts to fail,
Gregale sends everybody back to the old version by itself. You don't set up a pipeline, a
load balancer or a monitoring tool. It is what `gregale deploy` does, on every plan. The
feature is in beta.

We released a good version and a broken one on December 26, 2026, and kept requests coming
the whole time:

| Release                                           | What Gregale did                                                    | What visitors got                                      |
| ------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------ |
| A good version                                    | Moved it from 1% to 100% in 4 minutes 16 seconds                    | 210 of 210 requests were answered                      |
| A version with a broken checkout, health check OK | Stopped it after 59 seconds at 1%. The old version kept its traffic | 200 of 200 checkout requests, all from the old version |

At 1%, about two of those 200 requests could have hit the broken version. In our run none
did.

## Why the health check didn't matter

The broken version started normally. Its health check answered `200`, because only
`/checkout` was broken. A host that looks at the health check alone would have given it all
the traffic.

Gregale compares the two versions instead. This is the reason it wrote down when it stopped
the release:

```text
5xx regression (candidate 50.0%, stable 0.0%; 10/20 vs 0/20 requests;
synthetic probes included)
```

Half of the requests to the new version failed. None of the requests to the old one did.

## Tell Gregale which pages matter

A small app at night has few visitors to compare. So Gregale also sends its own requests to
both versions while a release is moving, twenty a minute. Without a setting they go to `/`.
Choose the pages that would hurt most:

```bash
gregale app my-api --release-probe-paths /,/checkout
gregale deploy
```

You can name up to three. Pick pages that are quick, that only read, and that answer without
a login. This setting is what caught our broken checkout so early. With only `/` to try, the
new version would have looked healthy until a real customer reached the checkout.

## How a release moves

1. **1%, then 10%, 50% and 100%.** The old version serves the rest and stays ready.
2. **Each step needs proof.** It takes at least a minute, and both versions must have
   answered at least 20 requests. More server errors, a crash or a lack of memory stop it.
3. **30 minutes of watching at the end.** Gregale keeps comparing after 100%. A clear rise in
   errors or in response time brings the old version back.

`gregale release summary RELEASE_ID` shows every step and the numbers behind it.

## What sends a release back

| Signal                    | When it counts                                                                                         |
| ------------------------- | ------------------------------------------------------------------------------------------------------ |
| Server errors (5xx)       | The new version fails more often than the old one                                                      |
| Errors right at the start | In the first 5 minutes, at least 5 requests failed, and they were at least half of what it answered    |
| Crash loop                | It had to be restarted twice, and more than twice as often as the old one. This works with no visitors |
| Trouble after 100%        | A clear rise in 5xx errors or in the slowest 5% of requests, within 30 minutes                         |

An old bug doesn't block you. If the old version returned the same error on the same page in
the last 24 hours, Gregale leaves that page out.

## Other ways to release

```bash
gregale deploy --rollout fast        # 5%, 50%, 100%, one minute each
gregale deploy --rollout immediate   # everybody at once, for an urgent fix
gregale deploy --no-traffic          # online, but nobody gets it yet
gregale rollback my-api              # back to the version before, without a build
```

Even with `--rollout immediate`, Gregale watches. On December 22 we released a version that
failed about one request in five that way. It was taken back 78 seconds after the first
error. All settings are in [progressive rollouts](/docs/rollouts), and
[how the default canary decides](/docs/rollouts-automatic-canary) explains each rule.

## Canary, blue-green or rolling?

All three replace the old version without downtime. They differ in how many people meet a
bad one. On December 20, 2026 we released the same broken version three ways on one machine:
four instances, a new version that failed one request in five but passed its health check,
and a check every 15 seconds that rolls back at 5% errors.

| Strategy                            | Failed requests | Instances at peak | Back to normal after the check |
| ----------------------------------- | --------------: | ----------------: | -----------------------------: |
| Canary, 1% → 10% → 50% → 100%       |           12–14 |                 5 |                          0.1 s |
| Rolling, one new instance every 5 s |         350–369 |                 5 |                     9.4–10.1 s |
| Blue-green, everybody at once       |             440 |                 8 |                          0.1 s |

The check saw the problem at the same moment each time. By then the canary had sent 1% of
the traffic to the new version, the rolling deploy had replaced three of four instances, and
blue-green had moved everybody. Going back from a rolling deploy also means starting the old
version again, which takes as long as your app needs to boot.

A canary of 1% needs something that splits requests. Without that, the smallest share is one
copy out of all of them: 20% for an app with four. In Kubernetes, a plain Deployment only does
rolling updates; Argo Rollouts adds canaries with analysis.

## Keep users on the same version during a canary deploy

With a split of 25%, one person can see the new page first and the old page next. If that
matters, send the same ID with every request of that person:

```bash
curl -H 'Gregale-Version-Key: customer-4821' https://my-api.gregale.app/checkout
```

We tested this with 32 made-up customers at 25% and 60%. In that test
no sampled key switched at a fixed split, and everybody who already had the new version kept
it when the share went up. The [test script](/examples/sticky-canary-cohorts.zip) is yours to
run on a throwaway app.
[Keep each user on one version](/articles/keep-user-on-one-version-during-canary) has the
code for a website.

## What a canary can't do

- **Find a rare or silent bug.** One error in a thousand requests, or a wrong total with a
  `200`, needs your own tests.
- **Undo a database change.** The old code comes back, but a changed table stays changed.
  [Restore the database to a second before](/articles/managed-postgres-scale-to-zero-point-in-time-restore)
  if you need that.
- **Be right every time.** In another test that day, Gregale stopped a good release, because
  5 of its first 26 test requests failed while it was starting. We deployed again, and it went
  through.
- **Cover everything you run.** The first deploy of an app, pull request previews, workers and
  jobs start directly.

## How other platforms compare

| Platform             | A small share of visitors first                                         | Goes back by itself when errors rise                                                  |
| -------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| **Gregale**          | Yes, for every production release                                       | Yes                                                                                   |
| **Heroku**           | No. Preboot starts the new dynos first, then switches everybody         | No. `heroku rollback` is a command you run                                            |
| **Render**           | No. Its own guide builds it with Cloudflare weights and a workflow tool | A failed health check keeps the old version. After that, you roll back                |
| **Railway**          | No                                                                      | A failed health check stops the deploy. Later, it restarts copies that stop answering |
| **Fly.io**           | Partly. One new Machine is checked first, then the others follow        | Health checks guard the deploy                                                        |
| **Google Cloud Run** | Yes, you set the percentage for each version                            | You move the traffic back, or build a pipeline that does                              |
| **AWS CodeDeploy**   | Yes, such as 10% first and the rest five minutes later                  | Yes, on alarms that you create                                                        |

Checked against each vendor's public documentation on December 26, 2026:
[Heroku preboot](https://devcenter.heroku.com/articles/preboot),
[Heroku releases](https://devcenter.heroku.com/articles/releases),
[Render](https://render.com/blog/blue-green-deployments-on-render-with-canary-traffic-splitting),
[Railway](https://docs.railway.com/deployments/healthchecks),
[Fly.io](https://fly.io/docs/launch/deploy/),
[Cloud Run](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration),
[AWS CodeDeploy](https://docs.aws.amazon.com/codedeploy/latest/userguide/deployment-configurations.html).

## What it costs

Nothing extra, on Free, Hobby ($10 a month), Pro ($30) and Scale ($99). Gregale's own test
requests keep the app awake during a release. For an app with 256 MB that is about 0.09
GB-RAM-hours. See [pricing](/pricing).

## Related

- [Check a new version yourself before anybody gets it](/articles/test-new-version-in-production-before-users)
- [Confirm which version is live](/articles/verify-production-deployment)
- [Close only the checkout for a while](/articles/checkout-maintenance-without-taking-website-offline)
- [A fixed address for one version](/articles/stable-url-for-one-deployment-alias)
- [Stop new releases for a weekend](/articles/deploy-freezes-release-approvals-schedules)
- [All the checks around a release](/solutions/safe-production-deploys)
