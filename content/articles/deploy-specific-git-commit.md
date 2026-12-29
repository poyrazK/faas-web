To **deploy a specific Git commit without changing your branch**, give the deploy the commit's SHA. For a public GitHub repository, or a private one that you connected, that is one command:

```bash
gregale deploy --repo OWNER/REPO --ref FULL_COMMIT_SHA --name my-api --no-traffic
```

`--no-traffic` builds the commit and gives it a preview address, while your users keep the current version. You can build a commit that never had a deployment, and nothing moves in Git: no reset, no force-push, no new branch. In the dashboard, the same thing is **Deploy → Review first** with the SHA in **Ref**.

A manual deployment and your branch's auto-deploy rules are separate. On a connected app, deploying a SHA does not change which branch triggers future deployments. The next eligible push can still trigger a new deployment.

## Build an older commit or roll back an existing release?

| What you want                                      | What to use                                                                                                                                           | Time in our test                                |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Build a Git commit that was never deployed         | Deploy by full commit SHA. Gregale builds a new revision from that source.                                                                            | 37 s to a preview, then 1.4 s to switch traffic |
| Return to a previously built and retained revision | Use a [rollback](/docs/rollouts). It reuses the existing deployment instead of rebuilding its Git commit.                                             | 4.2 s                                           |
| Decide which revision is serving now               | Check [production traffic and the exact deployment](/articles/verify-production-deployment). The latest build is not necessarily the serving release. |                                                 |

Neither one undoes a database migration.

## What you can write as the ref

We tried eight kinds of ref against one public repository on December 29, 2026. The dry run (`--dry-run`) reads the source and shows the plan without building anything:

| Ref                                     | Result                                                    |
| --------------------------------------- | --------------------------------------------------------- |
| Full 40-character commit SHA            | Works, and always means the same code                     |
| Short SHA, 7 characters                 | Works, but may stop being unique as the repository grows  |
| Branch name, or `refs/heads/main`       | Works, and means whatever is on the branch at that moment |
| Last commit of an open pull request     | Works                                                     |
| **A commit that exists only in a fork** | **Works, although nobody merged it**                      |
| A SHA that doesn't exist                | Refused: `GitHub could not fetch the requested commit`    |
| A branch that doesn't exist             | Refused: `GitHub returned an invalid source archive`      |

**Be careful with the fork row.** GitHub keeps a repository and its forks in one network, so it hands out a fork's commit under the original repository's name. A SHA proves which code you get. It doesn't prove who wrote it. If a SHA reaches you in a chat or an issue, check first that it is on your branch:

```bash
git fetch origin
git merge-base --is-ancestor "$SHA" origin/main && echo "on main"
```

## An old commit is not an old build

The source is the same as back then. The rest of the build is from today. We took one small Express repository and deployed three of its old commits:

| Commit from   | Node version it asks for | What was used | Result                                                    |
| ------------- | ------------------------ | ------------- | --------------------------------------------------------- |
| January 2023  | `>=14`                   | Node 24.24    | Runs. Express 4.18.2, from the commit's `yarn.lock`       |
| June 2021     | `>=14`                   | Node 24.24    | Runs                                                      |
| December 2019 | `>=10 <11`               | Node 10.24    | Builds, but doesn't start: Gregale needs Node 12 or newer |

So the lock file held the packages in place, and the open range `>=14` moved the app ten major versions of Node forward. If you want to rebuild a release exactly, keep three things in Git: the lock file, an exact runtime version, and base images by digest.

## From the Gregale dashboard

1. Start on an existing app with access to the repository through the [Gregale GitHub App](/docs/deploy-from-github#deploy-from-github). Under **Deploy**, select **Review first**.
2. Paste the full SHA into **Ref** and select **Review**. Compare the resolved **Commit** with the SHA you copied. The review reads the source and pins the app's current release state; it does not start a build or bind the repository.
3. If the action says **Stage at 0%**, you can build and verify the candidate before it receives normal traffic. If it says **Roll out reviewed commit**, the app is a service or worker and this path does not offer a 0% stage. Do not use that action just to inspect the old code.
4. Once the candidate is ready, verify the exact deployment before promoting it. If Gregale says the release changed since review, run a new review rather than blindly retrying.

**Review first** builds the selected code, not the full release configuration from that point in time. It does not import that commit's triggers, workflows, operations, or release command. Workflows and operations remain as configured on the serving release.

Use **Review first** when you want to avoid changing setup on an unbound app. **Build and deploy** on an unbound app may also connect push-to-deploy to the repository's default branch.

## From a clean Git checkout

Use this path when the commit isn't on GitHub, or when you have it in front of you. Gregale builds the committed source you upload from your machine, so it needs no GitHub App. [Download the fixture](/examples/deploy-specific-git-commit.zip) to practice on a disposable app. Its current commit returns `{"version":"main"}` at `/version`; the older commit returns `{"version":"older"}`.

After extracting the ZIP, run this inside the fixture directory with Git, `curl`, `jq`, OpenSSL, and the [Gregale CLI](/docs/install). Export `FAAS_TOKEN` for a disposable workspace with permission to create and deploy apps. Use the same token for the guard and the CLI.

```bash
set -euo pipefail
bash init.sh example-repo

APP="demo-exact-sha-$(openssl rand -hex 8)"
APP_ID="$(bash create-app.sh "$APP")"
test -n "$APP_ID"

cd example-repo
export GREGALE_TOKEN="$FAAS_TOKEN"
export GREGALE_API_URL=https://api.gregale.dev FAAS_API=https://api.gregale.dev
g() { gregale --non-interactive --json "$@"; }

MAIN="$(git rev-parse main)"
OLDER="$(git rev-parse main^)"
CURRENT="$(g deploy --name "$APP" --source=head --yes | jq -er '.id')"

git switch --detach "$OLDER"
test "$(git rev-parse HEAD)" = "$OLDER"
test "$(git rev-parse main)" = "$MAIN"

CANDIDATE="$(g deploy --name "$APP" --source=head --no-traffic --yes | jq -er '.id')"
test "$CANDIDATE" != "$CURRENT"
g release verify "$CANDIDATE" --app "$APP" --path /version |
  jq -e --arg id "$CANDIDATE" '
    .verified and .deployment_id == $id and .http_status == 200
    and (.body | fromjson) == {version: "older"}'
gregale release traffic status "$APP"
```

`create-app.sh` requires a successful creation receipt for a **new internal app** before any deploy. If the name already exists or the response cannot be verified, stop rather than deploying to the name.

`--source=head` uses the checked-out commit, not local edits. Detaching HEAD does not move `main`. On an existing repository, use a temporary detached Git worktree if you want to leave your current checkout alone.

For this fixture, check that the baseline is still at 100% and the candidate is at 0%. To switch the disposable app, run the guarded promotion below. It refuses if the baseline you checked is no longer serving at 100%.

```bash
g release traffic promote --app "$APP" --release "$CANDIDATE" --if-serving "$CURRENT"
gregale release traffic status "$APP"
```

Confirm the candidate gets 100%. If the app has a reachable stable URL, request `/version` through that URL using its normal access controls. An exact-deployment check and a stable URL request answer different questions. Clean up the disposable app when you are done.

**What was tested:** On December 29, 2026 we ran the eight refs and the three old commits against [Render's public Express example](https://github.com/render-examples/express-hello-world) with `gregale deploy --repo`, promoted the 2023 commit and rolled back again. The downloadable fixture ran on a disposable app before that: the commit IDs and version markers matched, and guarded promotion moved the older revision from 0% to 100%. We only dry-ran the commit from the fork. The dashboard steps describe the reviewed-source flow, which we didn't time.
