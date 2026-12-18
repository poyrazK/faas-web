# Create and follow a pull-request preview

Once a repository is [connected to an app](github-connect-repository.md), every
pull request into a bound branch gets its own preview at
`https://pr-<number>-<app>.gregale.app`. Gregale builds it on push, without any
CI configuration. This guide shows which app a pull request previews, how to
create and wait for a preview from the CLI, and how to follow a push until its
preview is ready.

## Promote a verified repository preview

Run `gregale promote`, pass the GitHub repository URL, or paste the exact
private preview or review URL. If several verified attempts match, choose
one by its commit and deployment. A pull request preview is ineligible.
Use a default branch preview in a personal workspace with traffic controls.

1. Check the repository, branch, commit and app. Gregale checks production
   configuration separately. Enter any missing values in the private owner
   form, then return to the review.
2. Approve **Stage at 0% traffic**. Gregale builds the reviewed source with
   production configuration and checks that new deployment directly.
3. Choose **Review public activation**. Check the public URL, production
   deployment and commit. Only the separate activation approval makes the
   app public and routes 100% of production traffic to it.
4. Check the attributed public response. If the check fails while this
   release still controls routing, Gregale restores private visibility and
   zero traffic. The CLI offers a separate review for future GitHub pushes.

Use `gregale resume` for an accepted stage or activation in your recent
reviews. To find it on the dashboard, choose **Resume a preview**, select the
original deployment and choose **Resume production**. Discovery never
replays activation. `gregale --json promote` inspects the next review without
submitting or probing a deployment. Use the CLI or dashboard to approve.

## Start or resume a private FastAPI preview

Use `gregale_plan_first_git_preview` in hosted MCP to review a connected
GitHub repository or open pull request. Pass `repository_url` for the
default branch or `pull_request` for one PR. Show the owner the pinned
commit, source directory, GET path, missing keys and quota before applying.
Only after approval, use `gregale_continue_first_git_preview` with the
reviewed `operation_id` and `apply: true`.

After reconnecting, use `gregale_list_first_git_previews` with the optional
`source` URL. Match the commit and deployment. Ask the owner to select one
when multiple attempts match. Continue with just `operation_id` to verify the
private response. An HTTP success counts only for the selected deployment.
A newer GitHub head does not change the release you verified.

```sh
gregale start https://github.com/acme/api --source-root api --check-path /ready
gregale resume
gregale resume https://github.com/acme/api
```

The CLI asks before deploying. In JSON mode `start` returns the review.
Use `gregale preview first run --resume OPERATION_ID --yes` after approval.
When `gregale --json resume` returns several `items` it exits nonzero and
does no work on any of them. Choose an ID and run
`gregale preview first run --resume OPERATION_ID` to check that deployment.

The personal workspace shows up to 20 recent reviews. Unsubmitted reviews
expire after 15 minutes. Accepted operations remain resumable for another
24 hours unless the preview closes earlier. Keep the operation ID if you
need to find it after newer reviews push it off the list. A repository URL
selects default branch reviews only. Use the exact PR URL for a pull request.

## Which app a pull request previews

A pull request previews the production app bound to its repository. When the
repository binds apps on several production branches, the app whose production
branch is the PR's base branch wins; otherwise the project's production app is
used, whatever branch the PR targets. Any production branch works (`main`,
`master`, `trunk`, ...).

The preview includes the bound workload and its declared transitive
`depends_on` workloads. Under the `project` service policy, every callable
project service joins it. See
[Reach other services from a PR preview](pr-preview-service-calls.md).

The preview URL is `https://pr-{N}-{slug}.gregale.app`, where `{N}` is the
pull request number and `{slug}` is the production app's slug. The number stays
the same across pushes and reopens, and the platform's wildcard certificate
covers it, so there is no DNS or certificate work.

## Create a preview from the CLI

Queue a preview without keeping the terminal attached to the build, then
resume by preview slug when a later step needs the usable URL:

```bash
gregale preview create --app checkout --repo acme/checkout \
  --ref feature/shipping --pr-number 42 --no-wait
gregale preview wait pr-42-checkout --open
```

## Wait for the whole preview

For a GitHub-managed PR, `preview get` displays every recorded workload at
the current PR head. `preview wait` succeeds only when the whole set is live;
a live root app alone is not enough. A new push moves the command to the new
head rather than leaving it watching obsolete deployments. Use `--progress`
for per-workload transitions or `--json` for a receipt containing aggregate
readiness, member statuses, the preview URL, expiry, timeout resume command,
and the next diagnostic action. Developer and older PR previews without a
recorded workload set retain app-level behavior.

For recorded PR workload sets, `preview get` also includes each member's
production comparison and its URL, logs, metrics, and configuration links.
Artifact changes are compared only when both deployments are known; configuration
differences are reported as categories such as `runtime`, `routing`, or `policies`.
The comparison never includes secret values. The same per-workload summary is
shown on the root preview's dashboard page.

## Look up a preview by pull request number

From a checkout linked to the root app, inspect a PR by number.

```sh
gregale preview get --pr 42
gregale --json preview get --pr 42 --app shop-api
```

The diagnosis includes the recorded PR head, the failed workload and stage,
an exact deployment logs link, and the next action. Verification is read from
the stored receipt and starts pending on a new head or replacement deployment.
JSON clients can read the same details under `environment.diagnosis`. PR
number lookup uses recorded GitHub app-mode previews.

## Review route changes

`gregale preview report PREVIEW_SLUG` shows captured route changes and the
available policy, performance and lifecycle test evidence. Use
`--format markdown` for a CI summary or `--json` for automation. The
[route report guide](route-change-report.md) describes evidence boundaries and
the optional CI gates.

## Follow a push until its preview is ready

From a GitHub checkout, run `gregale release follow --preview` after pushing a
PR commit. The command reads the checkout's origin and full HEAD SHA and displays
the current branch. The watch waits for a preview of that exact commit to
finish readiness, including any required browser check for its environment. If the
current head reuses an unchanged workload, the watch identifies that head and the
build commit separately. A saved watch for that head keeps its deployment and
build log cursor after another push, even if no HTTP check was recorded.

```sh
gregale release follow --preview
gregale --json release follow --preview --repo owner/repo --commit FULL_SHA --no-wait
```

The first matching deployment is pinned as soon as it can be selected
unambiguously. If several apps, PRs, or builds match, use the displayed choice
with its `--app` and `--deployment`. A timeout or interruption prints a resume
command. JSON output carries the same selectors in `resume`. A new push can
advance the PR while the watch continues to read the selected deployment's build
logs or recorded HTTP check.

Add `--logs` to print build output as it becomes available. A resumed watch
uses its saved deployment ID, build ID, and last printed sequence:

```sh
gregale release follow --preview --logs
gregale release follow --preview --logs --repo owner/repo --commit FULL_SHA \
  --deployment DEPLOYMENT_ID --build-id BUILD_ID --after-seq LAST_SEQ
```

With `--json --logs`, each JSON line includes the build output and its `resume`
checkpoint. The final watch result carries the latest cursor. If the command
ends with logs unavailable, it exits with status 1 and reports
`watch_status: "logs_unavailable"` in JSON. Use the saved cursor to resume the
same build if its logs become available.

When the recorded response check failed, the watch prints a `gregale preview
trace` command if you can read its retained request evidence. JSON includes the
same exact app, deployment, and request ID in `preview.failure_request`. The
command reads the original response status and correlated runtime logs without
sending another request to the preview. See
[Debug a PR preview request](pr-preview-debug.md).

## Related

- [PR preview lifecycle, limits and teardown](pr-preview-lifecycle.md)
- [Choose which pull requests get previews](pr-preview-settings.md)
- [PR preview environments](preview-environments.md)
