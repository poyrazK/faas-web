**Gregale automatically creates preview environments for eligible pull requests.** Your team
opens a link and tries the change in a running copy of the app, before anybody merges it. On
paid plans the copy can have its own copy of the database too, so a new column or a deleted
row never reaches your customers.

We tested that on December 26, 2026, with a small shop and its Postgres database. The pull
request added a sale price to the products:

| What we did                             | The preview                      | Production                |
| --------------------------------------- | -------------------------------- | ------------------------- |
| Opened the pull request                 | Got its own address and database | No change                 |
| Pushed a new sale price                 | Showed it after 18 seconds       | No sale price             |
| Deleted all products in the preview     | An empty shop                    | Both products still there |
| Asked which payment key the app uses    | The test key we had set          | The live key              |
| Copied the database of production again | Fresh data after 7 seconds       | No change                 |

It didn't work at first. Our first preview had no database, because we hadn't switched that on.
The check on the pull request turned red and named the step that failed. The one command that
was missing is in step 2.

## Set it up

### 1. Connect the repository

```bash
gregale github connect                          # install the Gregale GitHub App
gregale github link shop-api --repo acme/shop-api
```

That is all for the app itself. There is no CI file to write. Pushes to your main branch
update production, and each pull request from the same repository gets a preview.

### 2. Decide what happens to the data

A preview gets no database unless you say so. This gives each one a copy of production's data,
made when the preview is made:

```bash
gregale postgres previews set shop-db copy
```

The preview's own migrations run on that copy, so you also see how a migration behaves with
real data. Think about who can open pull requests before you turn this on: their code can read
the copy.

The setting is in preview and needs the Hobby plan or higher. It reaches accounts one by one, so
it may not be on for yours yet. Until then, give previews the address of a test database in step 3.

### 3. Set test keys

Passwords and keys of production never go into a preview. Set test values, which only previews
see:

```bash
gregale env set --app shop-api --env pr-preview STRIPE_KEY=sk_test_...
```

Forget this and the app may not start in the preview. That is the better mistake. A preview
that charges a real card would be the worse one.

## What happens on the pull request

1. **Open it.** Gregale writes one comment with the address and adds a check called
   `gregale-preview`. The check is green when the preview is ready. Go by the check: in our run
   the comment still said "deploying" after that.
2. **Push again.** The preview updates at the same address and keeps its data. Only the
   services whose files changed are built again.
3. **Start over** if a test left a mess:
   `gregale environment branch my-shop pr-42 --reset` copies production once more.
4. **Close or merge it.** The preview stays for 24 hours, for the colleague who looks later,
   and is then deleted with its database.

Nobody has to visit it for it to exist. A preview sleeps like any app on Gregale and wakes
when somebody opens the link.

## Two kinds of previews

|                        | A copy of the environment         | A preview app                     |
| ---------------------- | --------------------------------- | --------------------------------- |
| Plans                  | Hobby, Pro and Scale (beta)       | All, including Free               |
| Address                | `env-….gregale.app`               | `pr-<number>-<app>.gregale.app`   |
| Settings of production | Copied, without keys              | Not copied. You set what it needs |
| Database               | Its own copy, if you switch it on | Give it a test database yourself  |
| Scheduled tasks        | Copied, but switched off          | None                              |

New projects on a paid plan get the first kind. An older project changes over with
`gregale github setup --preview-mode branch`.

Both kinds have three rules in common. A pull request from a fork never runs on your account.
Pull requests from bots are skipped until you allow them. And a preview calls the preview of
another service, not the real one.

More than one service? [Previews for a Docker Compose
project](/articles/docker-compose-pr-preview-environments) runs two changed services together.

## Test a copy without opening a PR

Sometimes there is no pull request yet. This makes the same kind of copy by hand, and deletes
it after two hours:

```bash
gregale environment branch my-shop try-it --ttl 2h
```

In our test it was ready after 10 seconds, with the database. Careful: a copy that you make
yourself **does** get the real keys of production. For a copy that lasts only as long as one
test, see [test a real deployed copy of your
app](/articles/test-real-deployed-copy-with-own-database).

## Preview a stacked pull request

An eligible same-repository PR can get its own preview even when its target is another feature
branch. With only `main` connected, opening `feature-b → feature-a` still builds the head of
`feature-b`. You do not need to bind `feature-a` to production. After you change the target of
a PR, or merge a lower one, check the preview's commit before you use its address again.

## How many previews each plan includes

Each open pull request uses one, no matter how many services run in it: Free includes 1,
Hobby 2, Pro 5 and Scale 20. A closed pull request makes room at once, even while its preview
is still there. While a preview is awake, it uses compute like any other app.

## How other platforms compare

| Platform    | Previews for pull requests                                                        | The database in a preview                                                             |
| ----------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| **Gregale** | On every plan, after you connect the repository                                   | A copy of production's data, if you switch it on (Hobby and higher)                   |
| **Heroku**  | Review apps, with a pipeline and the GitHub connection                            | A new one. Copying the whole database isn't supported, and Heroku advises against it  |
| **Render**  | Preview environments, from the Pro workspace plan, described in `render.yaml`     | A new, empty one that you can fill with sample data                                   |
| **Railway** | A temporary environment per pull request, once you turn it on                     | The docs say that services, variables and settings are copied, and don't mention data |
| **Fly.io**  | You add a GitHub Actions file and a token, and it creates an app per pull request | Up to your own workflow                                                               |

If your front end is on Vercel, keep its previews and [connect them to the
backend's](/articles/connect-vercel-preview-to-backend-pr).

Checked against each vendor's public documentation on December 26, 2026:
[Heroku](https://devcenter.heroku.com/articles/github-integration-review-apps),
[Render](https://render.com/docs/preview-environments),
[Railway](https://docs.railway.com/environments),
[Fly.io](https://fly.io/docs/blueprints/review-apps-guide/).

## How can a coding agent get a PR preview URL without production credentials?

Read the preview URL from the **Gregale GitHub App's comment on the pull request**. The agent only needs GitHub read access to the PR and its checks. It does not need a Gregale deploy key, an owner login, or access to production secrets. A repository owner must have already connected Gregale and enabled previews. A private preview still needs its normal authorized access: finding its URL does not grant access to the app.

**Check the commit, not just the URL.** A PR preview URL stays the same when you push a new commit. Treat a successful [Gregale check](/docs/pr-preview-github-status) as a readiness signal, not proof of what the URL serves: a docs-only change on an [ignored path](/docs/pr-preview-settings#which-changes-rebuild-a-preview) can pass the new check without replacing the previous build. Even an HTTP 200 is not enough on its own.

### Verify what the preview is serving

The example below is for a preview app, the kind with a `pr-<number>-…` address. It compares the
commit, `FAAS_COMMIT_SHA`, because our app saw that value in every kind of preview. In a copy of the
environment, compare it with the commit in the comment.

An earlier version of this example also used `GREGALE_PREVIEW` and `GREGALE_PR_NUMBER`. When we tried
again on December 31, 2026, the preview of an app without a project had neither, so the check always
failed there.

Use this read-only example with a public, synthetic preview whose code you trust. First, add an app-owned GET route that returns only the serving commit. For Express, register this before any catch-all route. Prefer the [serving deployment's FAAS_COMMIT_SHA](/docs/trace-propagation#deployment-identity) to the PR's moving head:

```js
app.get('/__preview', (_req, res) => {
  const { FAAS_COMMIT_SHA } = process.env;
  if (!FAAS_COMMIT_SHA) return res.sendStatus(404);
  return res.set('Cache-Control', 'no-store').json({ commit_sha: FAAS_COMMIT_SHA });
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
gh api --hostname github.com "repos/$REPO/commits/$SHA/check-runs?filter=latest&per_page=100" |
  jq -e --arg sha "$SHA" --arg app "$CHECK_APP" '
    any(.check_runs[];
      (.name | startswith("gregale-preview")) and .app.slug == $app and .head_sha == $sha
      and .status == "completed" and .conclusion == "success")' >/dev/null ||
  fail "The trusted preview check has not passed for this commit"

BODY="$(mktemp)"
trap 'rm -f "$BODY"' EXIT
STATUS="$(curl -q --proto '=https' -sS --max-time 15 \
  -o "$BODY" -w '%{http_code}' "$PREVIEW_URL/__preview")" ||
  fail "The preview could not be reached"
[[ "$STATUS" == 200 ]] || fail "The preview route did not return HTTP 200"
jq -es --arg sha "$SHA" '
  length == 1 and (.[0] | type == "object" and .commit_sha == $sha)
' "$BODY" >/dev/null ||
  fail "The preview is serving a different commit"
[[ "$(head_sha)" == "$SHA" ]] || fail "The PR head, base, or open status changed while checking the preview"

jq -cn --arg url "$PREVIEW_URL" --arg pr "$PR" --arg base "$BASE" --arg sha "$SHA" \
  '{preview_url:$url, pr_number:$pr, base_ref:$base, commit_sha:$sha,
    github_preview_check:"success", app_report_matches:true, platform_preview_receipt_checked:false}'
```

Report the **preview URL, PR number, base branch, and full SHA** together. Say that the trusted GitHub check passed and the app reported a matching SHA. The route runs the PR's code, so the response is app-reported evidence, not independent proof when that code is untrusted. For platform-confirmed per-PR status, use the [Gregale preview environment receipt](/docs/pr-preview-ci) with an authorized preview-read credential and compare its head SHA and readiness. If you can't read the receipt, report that limitation rather than calling the deployment platform-confirmed.

This is a point-in-time check, not a pin: the URL can move after another push. Do not use it to authorize a write. If an agent needs to make a test write, keep production data out of the preview and [check the expected commit in the same request as the write](/articles/connect-vercel-preview-to-backend-pr).

If the check is missing, neutral, or failed, read the trusted PR check or comment for the reason. If the URL responds on a different SHA, call it stale and stop; never fall back to the production URL. For private previews, preserve their access gates. For [CI without a stored deployment key](/docs/pr-preview-ci#wait-in-github-actions-without-a-stored-key), GitHub OIDC can obtain a preview-read bearer for status. That bearer is not an application credential.

## Next steps

- [Click through every preview automatically](/articles/run-playwright-on-every-pull-request-real-backend)
  with Playwright
- [Let an agent open pull requests, and keep the last word
  yourself](/articles/ai-agent-production-approval)
- [Pull request previews on Gregale](/features/pull-request-previews), and [every
  setting](/docs/preview-environments)
- [Add a deploy button to your README](/articles/add-deploy-button-to-github-readme)
- [What each plan includes](/pricing)
