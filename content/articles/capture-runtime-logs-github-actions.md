A failed smoke test rarely needs a full log stream. Capture runtime logs from
the instance that handled the test and only for the time the test ran. Gregale's
bounded log API returns JSON with a coverage receipt, so GitHub Actions can
tell the difference between no matching logs and a window it couldn't read.

The short-lived GitHub credential for this workflow is an **operator-enabled
pilot**. The API, gateway, and worker must support bounded windows, and the
staging app must already be bound to the repository. This example was exercised
locally with a simulated exchange and log response. The GitHub-to-Gregale OIDC
exchange has not been verified on hosted Gregale.

[Download the staging starter](/examples/ci-instance-log-window.zip). It includes
a Python HTTP app, a manual workflow, and the log collector. Use an app and a
repository intended only for synthetic tests; the demo route exposes its serving
instance ID and deliberately accepts an option that returns HTTP 500.

## 1. Record the instance that actually served your test

Warm the test app before starting the timer. Set a unique marker on one smoke
request and write exactly that marker in the handler. Have the handler return
the current `X-Faas-Instance-Id` it sees on that request. Don't pick a replica
from a list or use an instance value captured at startup: another replica or a
restored instance may have handled the request. The starter returns the ID and
writes its marker on both the successful and deliberate HTTP 500 paths.

Record UTC `start` before the request. After the response, allow three seconds
before setting `end`: the host can timestamp stdout after the HTTP response.
This short allowance is not a delivery guarantee. Query an interval that has
already ended, no longer than one hour. `start` is inclusive and `end` is exclusive.

## 2. Give the workflow log access, not deploy access

Bind your staging app to the repository first. Ask a Gregale operator to verify
pilot rollout and set `required_claims.gregale_log_window_workflow_ref` on an
existing GitHub trust policy to the exact workflow and branch, for example
`owner/repo/.github/workflows/acceptance.yml@refs/heads/main`. Don't change the
base policy's `workflow_ref` or add the log audience to the base policy. If the
base policy already pins `workflow_ref`, that existing pin and the log pin must
match the same exact workflow and branch.
The selected branch must already be a deploy branch for the staging app; the
log bearer itself still cannot deploy.

Copy the starter into the staging app's repository. Set repository variables
`GREGALE_STAGING_APP` and `GREGALE_STAGING_ORIGIN` to your disposable app's
slug and HTTPS origin. GitHub only makes a manual workflow available if its file exists on the
default branch. The starter expects `main` to be the default and permitted
deploy branch. Dispatch the included workflow from that branch.
The job requests `id-token: write` to mint a GitHub assertion with audience
`gregale-ci-logs`; it does not require a saved Gregale deployment secret. The
collector sends the assertion to `POST /v1/auth/oidc/exchange` with provider
`github`, the staging app slug, and capability `log-window-read`. The returned
app-bound bearer expires within five minutes or earlier if the GitHub assertion
expires. It can't deploy, tail logs, read archives, or read other apps.
Pull-request jobs can't exchange for it.

## 3. Save a bounded receipt, even when the smoke test fails

Use `GET /v1/apps/{slug}/logs` with `window=1`, `instance`, `start`, `end`, and
optionally `limit` (1 to 500). Don't combine this with tail, archive, or other
filters. The starter **fails the job after collecting** the receipt when you
select the intentional HTTP 500. It saves only the synthetic marker and
coverage metadata to a three-day artifact. Unrelated log lines, assertions,
and bearers do not go into the artifact.

| What you see                    | What it means                                                                                                               |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `complete: true` and the marker | The retained window contained the line from your test.                                                                      |
| `complete: true` but no marker  | The read found no marker. Check the instance, time bounds, and whether the handler emitted it.                              |
| `complete: false`               | Don't pass the test on this evidence. Inspect the receipt reason: the ring may have gaps, hit a cap, or become unavailable. |

The API reads the **retained live ring**, not an archive. It doesn't wake an
app. A stopped instance or a window crossing a ring replacement can return an
incomplete receipt. Even a complete result isn't proof every byte the app wrote
was captured. If you need older logs, use your normal authorized archive path
separately rather than granting the CI job a wider credential.

See [Read logs](/docs/logs) for log modes and
[Deploy from GitHub Actions without an API key](/articles/deploy-from-github-actions-without-api-key)
for the separate deployment flow.
