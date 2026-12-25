**Gregale automatically creates preview environments for eligible pull requests.**
Connect a GitHub repository and eligible pull requests get a live copy of the app
at `https://pr-<number>-<app>.gregale.app`, rebuilt on eligible pushes and torn down
after the pull request closes. There is no CI workflow to write and no DNS or
certificate to set up. When the app depends on other services in the project,
the preview runs the pull request's version of those too. Pull-request
previews are generally available on every plan, including Free.

Gregale skips bot-authored PRs by default. If a coding agent opens the PR,
check its eligibility and compare the live build with the latest commit.
[Keep previews automatic and require human approval for production](/articles/ai-agent-production-approval).

Hosting a Compose project? [Set up and test multi-service Docker Compose PR previews](/articles/docker-compose-pr-preview-environments).

## How it works

1. **Open a pull request.** The Gregale GitHub App builds the pull request's
   head for the app the repository deploys, plus the services it declares it
   depends on.
2. **Get a URL and a status.** The preview answers at
   `https://pr-<number>-<app>.gregale.app`. Gregale keeps one comment on the
   pull request up to date with the URL, the commit and links to logs, reports
   a `gregale-preview` check that stays in progress until every service is
   live at that commit, and records each preview in GitHub's Deployments
   timeline.
3. **Push again.** The preview rebuilds at the new head when a push changes
   files that affect the build. Changes only to paths you mark as ignored,
   such as docs, skip the rebuild.
4. **Close or merge.** The preview keeps serving for 24 hours so reviewers can
   look one last time, then it is torn down. Previews also expire after a
   time to live: 7 days by default, settable from 1 hour to 30 days.

A preview is an ordinary Gregale app: it wakes on its first request and
pauses when nobody is using it. Your CI can wait for it to be live at the
pull request's head and run tests against it. Exchange the job's GitHub OIDC
token for a read-only preview token, so no key is stored where pull requests
can read it:

```bash
GREGALE_TOKEN=$BEARER gregale preview wait "pr-$PR_NUMBER-shop-api" --commit "$HEAD_SHA" --timeout 15m
```

## How can a coding agent get a PR preview URL without production credentials?

Read the preview URL from the **Gregale GitHub App's comment on the pull request**. The agent only needs GitHub read access to the PR and its checks. It does not need a Gregale deploy key, an owner login, or access to production secrets. A repository owner must have already connected Gregale and enabled previews. A private preview still needs its normal authorized access: finding its URL does not grant access to the app.

**Check the commit, not just the URL.** A PR preview URL stays the same when you push a new commit. Treat a successful [Gregale check](/docs/pr-preview-github-status) as a readiness signal, not proof of what the URL serves: a docs-only change on an [ignored path](/docs/pr-preview-settings#which-changes-rebuild-a-preview) can pass the new check without replacing the previous build. Even an HTTP 200 is not enough on its own.

### Verify what the preview is serving

Use this read-only example with a public, synthetic preview whose code you trust. First, add an app-owned GET route that returns only the PR number and the serving commit. For Express, register this before any catch-all route. Prefer the [serving deployment's FAAS_COMMIT_SHA](/docs/trace-propagation#deployment-identity) to the PR's moving head:

```js
app.get('/__preview', (_req, res) => {
  const { GREGALE_PREVIEW, GREGALE_PR_NUMBER, FAAS_COMMIT_SHA } = process.env;
  if (GREGALE_PREVIEW !== '1' || !GREGALE_PR_NUMBER || !FAAS_COMMIT_SHA) {
    return res.sendStatus(404);
  }
  return res.set('Cache-Control', 'no-store').json({
    pr_number: GREGALE_PR_NUMBER,
    commit_sha: FAAS_COMMIT_SHA,
  });
});
```

The example uses an authenticated GitHub CLI with read access to the PR and checks. For a public repository, the same GitHub REST reads can also be made without a token. Set the expected repo, PR, and base branch. Set the parent app slug from the [binding for that base branch](/docs/pr-preview-create#which-app-a-pull-request-previews) and copy the URL from the trusted PR comment for that app. After a retarget, confirm the new base and its app binding before reusing the URL. Set `CHECK_APP` to the installed GitHub App's slug from the trusted check details or your repository owner, not from arbitrary PR text. The GitHub credential goes only to GitHub. The preview request sends no credentials and does not follow redirects.

```bash
#!/usr/bin/env bash
set -euo pipefail

REPO=acme/shop-api
PR=42
BASE=main
APP=shop-api
CHECK_APP=replace-with-trusted-github-app-slug
PREVIEW_URL=https://pr-42-shop-api.gregale.app

fail() { printf '%s\n' "$*" >&2; exit 1; }

[[ "$PR" =~ ^[1-9][0-9]*$ && "$APP" =~ ^[a-z0-9][a-z0-9-]*$ ]] ||
  fail "Invalid PR number or parent app slug"
[[ "$PREVIEW_URL" == "https://pr-$PR-$APP.gregale.dev" ||
   "$PREVIEW_URL" == "https://pr-$PR-$APP.gregale.app" ]] ||
  fail "The preview URL does not match this PR and app"

head_sha() {
  gh api --hostname github.com "repos/$REPO/pulls/$PR" |
    jq -er --arg repo "$REPO" --arg base "$BASE" '
      select(.state == "open" and .base.repo.full_name == $repo and .base.ref == $base
        and .head.repo.full_name == $repo)
      | .head.sha | select(type == "string" and test("^[0-9a-f]{40}$"))'
}

SHA="$(head_sha)" || fail "Could not read an open same-repository PR targeting $BASE"
gh api --hostname github.com "repos/$REPO/commits/$SHA/check-runs?filter=latest&check_name=gregale-preview" |
  jq -e --arg sha "$SHA" --arg app "$CHECK_APP" '
    any(.check_runs[];
      .name == "gregale-preview" and .app.slug == $app and .head_sha == $sha
      and .status == "completed" and .conclusion == "success")' >/dev/null ||
  fail "The trusted preview check has not passed for this commit"

BODY="$(mktemp)"
trap 'rm -f "$BODY"' EXIT
STATUS="$(curl -q --proto '=https' -sS --max-time 15 \
  -o "$BODY" -w '%{http_code}' "$PREVIEW_URL/__preview")" ||
  fail "The preview could not be reached"
[[ "$STATUS" == 200 ]] || fail "The preview route did not return HTTP 200"
jq -es --arg pr "$PR" --arg sha "$SHA" '
  length == 1 and (.[0] | type == "object" and .pr_number == $pr and .commit_sha == $sha)
' "$BODY" >/dev/null ||
  fail "The preview is serving a different PR or commit"
[[ "$(head_sha)" == "$SHA" ]] || fail "The PR head, base, or open status changed while checking the preview"

jq -cn --arg url "$PREVIEW_URL" --arg pr "$PR" --arg base "$BASE" --arg sha "$SHA" \
  '{preview_url:$url, pr_number:$pr, base_ref:$base, commit_sha:$sha,
    github_preview_check:"success", app_report_matches:true, platform_preview_receipt_checked:false}'
```

Report the **preview URL, PR number, base branch, and full SHA** together. Say that the trusted GitHub check passed and the app reported a matching SHA. The route runs the PR's code, so the response is app-reported evidence, not independent proof when that code is untrusted. For platform-confirmed per-PR status, use the [Gregale preview environment receipt](/docs/pr-preview-ci) with an authorized preview-read credential and compare its head SHA and readiness. If you can't read the receipt, report that limitation rather than calling the deployment platform-confirmed.

This is a point-in-time check, not a pin: the URL can move after another push. Do not use it to authorize a write. If an agent needs to make a test write, keep production data out of the preview and [check the expected PR and SHA in the same request as the write](/articles/connect-vercel-preview-to-backend-pr).

If the check is missing, neutral, or failed, read the trusted PR check or comment for the reason. If the URL responds on a different SHA, call it stale and stop; never fall back to the production URL. For private previews, preserve their access gates. For [CI without a stored deployment key](/docs/pr-preview-ci#wait-in-github-actions-without-a-stored-key), GitHub OIDC can obtain a preview-read bearer for status. That bearer is not an application credential.

## Test a copy without opening a PR

A preview lives as long as the pull request. For a test that needs a copy for a
few minutes, with its own empty database, use a scenario: [test a real deployed
copy of your app](/articles/test-real-deployed-copy-with-own-database).

## Safe by default

A preview runs code nobody has reviewed yet, so Gregale keeps it away from
production:

- **No production configuration.** Production environment values are not
  copied into previews, and managed database and storage credentials are
  never given to them. Give previews test values in the production app's
  `pr-preview` scope:
  `gregale env set --app shop-api --env pr-preview STRIPE_KEY=sk_test_…`.
- **No calls into production.** A preview reaches the pull request's own
  previews of other services. Calls to production services are refused unless
  you opt in for services that are safe to call.
- **Same front door as production.** Previews keep the production app's
  access gates (password, API keys, IP allowlists and edge rules), so a
  private API stays private.
- **No untrusted pull requests.** Pull requests from forks are skipped, and so
  are pull requests opened by bots such as Dependabot unless you turn them
  on. Draft pull requests get previews by default.
- **Not indexed.** Previews tell search engines not to index them.

## How many previews each plan includes

Each open pull request with a preview uses one PR preview environment,
however many services it runs: Free includes 1, Hobby 2, Pro 5 and Scale 20.
A closed pull request frees its environment straight away, even during its
24-hour grace period.

## How other platforms compare

| Platform             | Previews built in                                                                                         | What a preview includes                                                              | What you set up                               |
| -------------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | --------------------------------------------- |
| **Gregale**          | Yes, on every plan including Free                                                                         | The app and the services it declares it depends on, at the pull request's head       | Connect the repository                        |
| **Heroku**           | Review apps, with Heroku Pipelines and the GitHub integration                                             | An app per pull request, billed like a normal app while it exists                    | A pipeline and the GitHub integration         |
| **Render**           | Preview environments need a Render Pro workspace or higher; single-service previews are a separate option | A copy of the whole Blueprint, services and datastores                               | `previews.generation` in `render.yaml`        |
| **Railway**          | PR environments: a temporary environment per pull request, deleted when it is merged or closed            | A temporary environment for the project; only pull requests from team members deploy | Turn them on in the project settings          |
| **Fly.io**           | Not built in. Fly.io's GitHub Action creates a review app per pull request                                | An app at `pr-<number>-<owner>-<repo>.fly.dev`                                       | A workflow file and a Fly.io API token secret |
| **Google Cloud Run** | Not built in. Revision tags give a deployed revision its own URL                                          | Whatever your pipeline deploys                                                       | A CI pipeline that builds, tags and cleans up |

Checked against each vendor's own documentation on November 24, 2026:
[Heroku review apps](https://devcenter.heroku.com/articles/github-integration-review-apps),
[Render preview environments](https://render.com/docs/preview-environments),
[Railway environments](https://docs.railway.com/environments),
[Fly.io review apps guide](https://fly.io/docs/blueprints/review-apps-guide/),
[Cloud Run traffic migration and tags](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration).

## Set it up

```bash
gregale github connect                          # install the Gregale GitHub App
gregale github link shop-api --repo acme/shop-api
```

Pushes to the production branch now deploy the app. Pull-request previews are
on by default. The project's GitHub deployment policy
sets how long previews live and which paths, such as `docs/**`, skip a
rebuild. See [Deploy from GitHub](/docs/deploy-from-github) and
[PR preview environments](/docs/preview-environments).

## Preview a stacked pull request

An eligible same-repository PR can get its own preview even when its target
is another feature branch. For example, with only `main` bound, opening
`feature-b → feature-a` uses the production app's binding and builds
`feature-b`'s PR head. You do not need to bind `feature-a` to production. If
the target already has its own binding, Gregale uses that one instead.

This describes what happens when you open the PR. After retargeting a PR or
merging a lower PR in a stack, check the preview's reported commit before
reusing its URL. See [how Gregale picks the preview's parent app](/docs/preview-environments).

For limits by plan and a pull request we tested, see [pull request previews on Gregale](/features/pull-request-previews).

To click through each preview automatically, see [how to run Playwright on every pull request](/articles/run-playwright-on-every-pull-request-real-backend).

For an open source project, you can also [add a deploy button to the README](/articles/add-deploy-button-to-github-readme).
