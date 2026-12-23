To verify which version is running in production, check two things: **the revision that answers the app’s stable URL** and **how traffic is allocated across revisions**. A green CI run tells you the build passed. A deployment-specific URL tells you the candidate can answer. Neither tells you which version your users are reaching.

[Get the runnable example on GitHub](https://github.com/gregale-dev/verify-production-deployment) · [Download the example](/examples/verify-production-deployment.zip)

## What to record in CI

| Record                                             | What it answers                                                                    |
| -------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Git commit SHA from the checkout you built         | Which source did CI build?                                                         |
| Deployment UUID returned by the host               | Which specific deployment did the platform accept?                                 |
| Exact-revision HTTP response and expected marker   | Did that deployment actually run the code I expected?                              |
| Traffic allocation and a request to the stable URL | Which deployments are eligible to serve users, and which one handled this request? |

Stamp a known build marker into the artifact, and expose it on a small read-only endpoint such as `/version`. For example, write `git rev-parse HEAD` to a marker file from a clean CI checkout before packaging the artifact. Use your normal app access controls and avoid exposing internal metadata unnecessarily. In CI, compare against the commit already checked out, not the current head of a branch that could have advanced. If you deploy from a dirty working tree, the checkout’s Git SHA alone does not identify the artifact.

On Gregale, capture the deploy command’s returned UUID. Avoid using `latest` as a stand-in for production: [the latest deployment](/docs/cli-inspect) can be pending, failed, or staged with no traffic.

## 1. Stage a release at 0% traffic

Run this example from the downloaded directory, using the [Gregale CLI](/docs/install) and `jq`. Pick an unused app name and use a disposable app. The fixture changes only a text marker served by `GET /version`.

```bash
set -euo pipefail
APP='replace-with-a-new-demo-app'
g() { gregale --non-interactive --json "$@"; }

printf 'A\n' > release.txt
A="$(g deploy --name "$APP" --source=worktree | jq -er '.id')"

printf 'B\n' > release.txt
B="$(g deploy --name "$APP" --source=worktree --no-traffic | jq -er '.id')"
test "$A" != "$B"
```

## 2. Verify the exact candidate, then check who is serving

```bash
check_version() {
  g release verify "$1" --app "$APP" --path /version |
    jq -e --arg id "$1" --arg expected "$2" '
      .verified and .deployment_id == $id and .http_status == 200
      and (.body | fromjson) == {release: $expected}'
}

check_version "$B" B
gregale release traffic status "$APP"
```

B should answer with `{"release":"B"}` even though the traffic table shows A at 100% and B at 0%. If you can reach the normal app URL, check its `/version` route too: it should still return A. For a private app, use its normal request authorization. Do not use the candidate’s preview URL for this check.

`release verify` sends an owner-authorized request directly to one deployment. It checks that deployment’s response, not anonymous access, a custom domain, or which version handled a normal request.

## 3. Promote the verified revision and confirm the switch

For this disposable demo, promote B directly. `--if-serving "$A"` refuses the promotion if A is no longer at 100%; on a conflict, inspect the traffic status before deciding what to do next.

```bash
g release traffic promote --app "$APP" --release "$B" --if-serving "$A"
gregale release traffic status "$APP"
check_version "$B" B
```

Confirm B is at 100%, then request the same stable URL again if you can access it. It should now return B. One stable request only shows which revision handled that request; it does not rule out a traffic split. Keep the traffic check in CI alongside the application check.

For a [production deployment with automatic rollback](/solutions/safe-production-deploys), use a [gradual rollout](/docs/rollouts). Gate your promotion on a check that exercises meaningful behavior, not just a generic health response. If a single response marker is all you verify, that is the extent of the proof.

## Hosted test results

We ran the example on one private Gregale app in a Scale account. The owner-authorized probe returned HTTP 200 and `{"release":"B"}` from the exact candidate at 0%. The traffic table switched to B at 100% after guarded promotion. Authenticated requests to the same stable URL returned A before promotion and B afterward.

These are the traffic fields from the CLI response (other fields omitted):

```text
Staged:   [{"revision":1,"traffic_percent":100},{"revision":2,"traffic_percent":0}]
Promoted: [{"revision":1,"traffic_percent":0},{"revision":2,"traffic_percent":100}]
```

The test checked a single route. It did not verify anonymous access, custom-domain routing, or a canary rollout.

For a follow-up check before a real rollout, see [shadow test a release with traffic mirroring](/articles/shadow-test-release-traffic-mirroring). If you need to validate the artifact itself rather than its response, see [verify a container image before rollback](/articles/verify-container-image-before-rollback).

For a browser regression a 200 alone won’t reveal, see [how to test a Vite tab opened before the deploy](/articles/vite-failed-to-fetch-dynamically-imported-module-after-deploy).

If a past request failed, [use its request ID to identify the deployment that served it](/articles/find-which-deployment-caused-a-500) rather than assuming the current revision was responsible.

## How other platforms compare

| Platform             | Testing a production candidate before it takes traffic                                                                                                                       |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Gregale**          | A release can be staged at 0% traffic, called on its exact revision and then promoted; `latest` can be a staged deployment with no traffic                                   |
| **Vercel**           | With auto-assignment of production domains turned off, a production build waits as a staged deployment until you promote it, without a rebuild                               |
| **Google Cloud Run** | `gcloud run deploy --no-traffic --tag TAG` creates a revision that serves no traffic and gives it its own URL for testing                                                    |
| **Heroku**           | Pipelines promote the build artifact tested on a staging app to production, without a rebuild                                                                                |
| **Fly.io**           | The canary strategy boots one Machine with the new release and checks its health before a rolling restart; blue-green moves traffic once all new Machines pass health checks |

Checked against each vendor's public documentation on December 6, 2026:
[Vercel promoting a deployment](https://vercel.com/docs/deployments/promoting-a-deployment),
[Cloud Run rollouts and traffic migration](https://cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration),
[Heroku pipelines](https://devcenter.heroku.com/articles/pipelines),
[Fly.io deploy strategies](https://fly.io/docs/reference/configuration/).
Gregale: [Rollouts](/docs/rollouts).

If the CI connection dropped after an accepted deploy, [resume the same deployment by ID](/articles/resume-deployment-after-cli-timeout) instead of rebuilding it.

If the commit you need was never built, [deploy that specific Git commit by SHA](/articles/deploy-specific-git-commit) before verifying its new deployment ID.

You can also check the new version before it gets any traffic: [test a new version in production before users get it](/articles/test-new-version-in-production-before-users).
