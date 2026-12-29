**To roll back from GitHub Actions after an external smoke test fails, keep
the deployment ID your job created, test a route that really uses the
app's dependencies with `curl --fail`, and roll back only if that same
deployment is still serving. A plain "roll back to the previous release"
from a late failing job can undo a newer fix that went live in the
meantime. In our tests, a smoke test written without `--fail` passed on a
500, and `--retry` turned an app that failed two requests in three into a
pass.**

```yaml
concurrency: { group: production, cancel-in-progress: false }
jobs:
  deploy:
    runs-on: ubuntu-latest
    permissions: { contents: read, checks: write, id-token: write }
    steps:
      - id: deploy
        uses: poyrazK/faas/.github/actions/deploy@<commit-sha> # v0
        with:
          {
            api-base: 'https://api.gregale.dev',
            app: my-api,
            repo: '${{ github.repository }}',
            ref: '${{ github.sha }}',
            wait: 'true',
          }
      - name: Smoke test from outside
        run: curl --fail --silent --show-error --max-time 10 https://api.example.com/api/orders/smoke
      - name: Roll back our own release only
        if: failure() && steps.deploy.outputs.deployment_id != ''
        env: { GREGALE_TOKEN: '${{ secrets.GREGALE_ROLLBACK_KEY }}' }
        run: |
          curl -fsSL https://get.gregale.dev | sh
          gregale rollback my-api --last-healthy \
            --expected-current "${{ steps.deploy.outputs.deployment_id }}" --wait
```

## What we saw

We pointed curl 8.7.1 at a local Node server on 20 December 2026. `/healthz`
answered 200, `/api/orders` answered 500 as if its database were down,
`/slow` took 15 seconds, and `/flaky` failed two requests in three with a
503:

| Smoke test command                                       | Route       | Exit code | Time   | Verdict          |
| -------------------------------------------------------- | ----------- | --------- | ------ | ---------------- |
| `curl -sS`                                               | /healthz    | 0         | 0.0 s  | Pass             |
| `curl -sS`                                               | /api/orders | 0         | 0.0 s  | Pass on a 500    |
| `curl -fsS`                                              | /api/orders | 22        | 0.0 s  | Fail             |
| `curl -fsS --retry 3`                                    | /api/orders | 22        | 7.1 s  | Fail, late       |
| `curl -fsS --retry 3 --retry-all-errors --retry-delay 1` | /api/orders | 22        | 3.0 s  | Fail             |
| `curl -fsS --max-time 10`                                | /slow       | 28        | 10.0 s | Fail             |
| `curl -fsS --retry 3 --retry-delay 1`                    | /flaky      | 0         | 2.0 s  | Pass, hides 503s |

Without `--fail`, curl exits 0 for any HTTP status it receives, so the
step passed while the app returned 500. The health route passed while the
real route failed. `--retry` treats 500 and 503 as transient: it waited
1, 2 and 4 seconds before giving up on the 500, and it kept trying the
flaky route until one request succeeded.

## Why a rollback step goes wrong

### 1. The smoke test checks the wrong thing

A health route that returns `ok` without touching the database proves the
process started. Smoke-test a read-only route that runs a real query and
calls the dependencies the release changed.

### 2. A late job rolls back someone else's release

GitHub [keeps at most one running and one pending
run](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency)
per concurrency group, and a new pending run cancels the older pending one.
Deploys from a laptop, another workflow or a hotfix skip the group
entirely. If release B went live while job A's smoke test was retrying, job
A's "roll back to the previous release" moves production from B back to
A's bad release.

### 3. The rollback target was never verified

"Previous" means the release before the current one, not the last one known
to work. Two bad deploys in a row make "previous" the first bad one.

## Rollback from CI by platform

Checked 20 December 2026, against the [kubectl rollout undo
reference](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/kubectl_rollout_undo/),
[vercel rollback](https://vercel.com/docs/cli/rollback) and [Render
rollbacks](https://render.com/docs/rollbacks):

| Platform            | Command or API                             | Target                                      | Refuses if a newer release is live |
| ------------------- | ------------------------------------------ | ------------------------------------------- | ---------------------------------- |
| Kubernetes          | `kubectl rollout undo [--to-revision=N]`   | Previous revision, or the one you name      | No                                 |
| Vercel              | `vercel rollback [deployment]`             | Previous production deployment on Hobby     | No                                 |
| Render              | Dashboard or API rollback                  | A recent successful deploy                  | No; it turns off automatic deploys |
| Gregale (we run it) | `gregale rollback --expected-current <id>` | Last verified healthy release, or `--to vN` | Yes                                |

Render's choice to turn off automatic deploys after a rollback stops the
next push from bringing the bug back; turn them on again once the fix is
merged.

## On Gregale

`gregale rollback my-api --last-healthy` picks the most recent release
Gregale saw serving healthy production traffic, not simply the previous
one. `--expected-current` takes the deployment ID or `vN` your job deployed,
and [the server checks it again when it accepts the
rollback](/docs/rollback-to-revision#return-to-the-last-verified-production-release):
if another release took traffic in the meantime, the rollback stops instead
of undoing it. The deploy step writes `deployment_id` to `$GITHUB_OUTPUT`.
The deploy itself uses GitHub's OIDC token, but the rollback step runs the
CLI, so give it an API key with only the `deploy:write` scope
(`gregale key create ci-rollback --scopes deploy:write`) stored as a
repository secret.

A production release of an app already serving traffic also goes out as a
canary by default and rolls back on its own when it returns more 5xx than
the release it replaces, so the smoke test is a second line for what the
platform can't see, such as a third-party callback or a page that renders
blank.

Related: [deploying from GitHub Actions without an API
key](/articles/deploy-from-github-actions-without-api-key),
[verifying a production deployment](/articles/verify-production-deployment),
[canary vs blue-green vs rolling deploys](/articles/canary-deploys#canary-blue-green-or-rolling)
and [going back after a bad migration](/articles/rollback-code-and-database).

Sources: the GitHub, Kubernetes, Vercel and Render docs linked above, and
[Gregale's rollback docs](/docs/rollback-to-revision), checked 20 December 2026. Smoke test results reproduced locally with curl 8.7.1 and Node 26.5.

After a fix, compare the same route before and after: [how to know that your fix worked in production](/articles/know-that-your-fix-worked-in-production).

To let Gregale deploy every push without a workflow of your own, see [deployments on Gregale](/features/deployments).
