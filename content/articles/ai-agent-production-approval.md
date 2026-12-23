**Let the coding agent open a pull request and let the host build the preview.
Require a person to approve the production job.** The agent needs permission
to push its branch and open the PR. It can share the preview URL and commit
without a production deploy key.

On Gregale, the GitHub App can build the preview while GitHub Actions waits for
a human reviewer before deploying to production. Two settings matter.
**Bot-authored PRs skip previews by default**, and **an agent key asks for
billing approval only by default**. Check the [preview policy](/docs/pr-preview-settings)
and [agent approval settings](/docs/agent-approval-settings) separately.

## How to deploy a preview and require human approval for production

1. **Set up the production job first.** Have a maintainer create a GitHub
   environment named `production`, add a required human reviewer, prevent
   self-review and restrict deployments to protected release branches.
   Set the deploy job's `environment` to `production`. The name alone
   creates no review requirement. [GitHub limits required reviewers](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments)
   to public repositories on Free, Pro and Team.
2. **Give production a single deployment path.** The Gregale GitHub App
   normally deploys pushes to the production branch immediately. Have a
   maintainer [hand production to GitHub Actions](/docs/github-deploy-after-ci)
   using `gregale github setup`. Confirm `production_trigger: actions` and
   review the generated workflow before allowing pushes. The GitHub App
   still builds PR previews. Check release tags, manual runs and other
   workflows too. Each production job must require review.
3. **Keep the agent on a feature branch.** Require human review of changes
   to the production branch and its workflow files. Dismiss stale reviews on
   new commits. The agent can push an eligible same-repository PR and report
   the [Gregale preview check](/docs/pr-preview-github-status) without access
   to the production job or production credentials. Keep the production
   deploy credential in the protected environment and out of PR workflows.
4. **Review the exact change.** Match the PR head to the preview check,
   open the preview and test the changed behavior. After merge, compare the
   production job's commit and diff with the reviewed change. Squashing or
   merging can create a different SHA. Approve that job only when you know
   what it will ship. A new change needs a new review.

A PR review authorizes a merge. A required environment reviewer authorizes a
deployment job. If a merge alone should never start production, protect
both steps. A passing test suite cannot approve a release.

## How do I know the preview matches the latest commit?

Suppose PR #42 for `shop-api` moves from `a5e129b` to `f72c410`. The URL
`https://pr-42-shop-api.gregale.app` stays the same. If the live preview
still reports `a5e129b`, wait. These abbreviated commits are examples.

For a GitHub-managed app preview, a reviewer or read-only CI job can
[wait for the current head](/docs/pr-preview-ci). Run this from a checkout
of the PR branch at its latest commit. Use the full PR head SHA in CI.

```sh
HEAD_SHA=$(git rev-parse HEAD)
gregale preview wait pr-42-shop-api --commit "$HEAD_SHA" --timeout 15m
```

The `gregale-preview` check covers all selected workloads. Look at its
explanation. An ignored-path update can pass while reusing an earlier build.
If you require a test of changed code, [confirm which build actually ran](/articles/preview-environments#verify-what-the-preview-is-serving).

### Why did the coding agent get a skipped preview?

Gregale checks who **opened** the PR. The project setting
`preview_bot_prs` defaults to `false`. A bot-authored PR can receive a
neutral check even when a person pushed the latest commit. A maintainer
can [review bot eligibility](/docs/pr-preview-settings#draft-and-bot-pull-requests)
for trusted automation. Fork PRs are skipped separately. Treat a skipped
check as missing preview evidence.

## What if the agent also deploys directly?

If the agent only needs previews, keep production access with the
reviewed deployment job. For an agent that must propose changes through
Gregale's API, configure review for those calls too.

| Path                     | What to configure                                                                           | What a person reviews                                        |
| ------------------------ | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| GitHub production job    | Required reviewers on the job's environment                                                 | The deployment run and release commit                        |
| Gregale agent key        | Explicit approval categories, including `production` and `delete`                           | One specific API request                                     |
| Hosted MCP connection    | Check the access granted at connection time and require organization approvals where needed | Operations covered by the organization's required categories |
| Gregale release approval | A rollout policy for production releases                                                    | Whether an in-progress release may advance                   |

### Built-in approval on Gregale

The initial account default covers **billing only**. An agent key inherits
the account setting unless it has its own selection. A maintainer can
require all approval categories when [creating a dedicated agent key](/docs/agent-api-key).

```sh
gregale key create coding-agent --agent --approvals all
```

The available categories are `production`, `delete`, `credentials`,
`billing` and `undo`. Account changes apply to agents that inherit those
settings. An organization can require categories for every agent acting in
it. Reads and PR previews do not require a production approval. A project
deploy can require one even when its environment is named staging.

**Hosted MCP has a separate consent step.** Choosing **Deploy and manage
apps** authorizes covered deploys, promotions and checked rollbacks when
you connect. They can proceed without another review link. Organization
requirements still apply. For a team that needs a person to approve each
production request, [check the organization policy and connection grant](/docs/agent-approval-settings#agents-connected-with-deploy-access)
before delegating.

### How the approval works

1. A covered request returns `428 approval_required` and a review link.
   The requested change waits. The CLI can wait with `--wait-for-approval`.
2. The member who connected the agent, or an organization owner or admin,
   [reviews the request in the dashboard](/docs/agent-approval-requests).
   Check the method, path and body. The agent's reason is context. An API
   key cannot approve the request. Production approval requires a sign-in
   within the last 15 minutes.
3. After approval, the agent repeats the exact request once. The request
   expires after 30 minutes. Stop on `403 approval_denied` or
   `410 approval_expired`.

To alert a reviewer when the agent is unattended, subscribe an account
webhook to `agent.approval.requested`, `agent.approval.approved` and
`agent.approval.denied`. The reviewer still decides in the dashboard.

### Can a release approval keep all users on the old version?

A [Gregale release approval](/docs/release-controls#release-approvals)
normally pauses a rollout after the first canary stage. Some production
traffic can already reach the new version. For an existing app with a
release command, review happens before the command runs. The first
production release has no canary to wait in. If a person must decide
before **any** production change, require approval before the deploy job
starts and review any direct production access separately.

## How the options compare

- **GitHub Actions** applies required reviewers to jobs that reference the
  protected environment. [Configure the environment](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments)
  and [protect the production branch](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches).
- **Vercel** can create previews on branch pushes and deploy merges to the
  production branch through its [Git integration](https://vercel.com/docs/git).
  Check what a merge publishes before relying on a separate CI approval.
- **Gregale** can keep preview builds on its GitHub App while handing
  production to a reviewed job. Its agent approval policy covers requests
  made with a configured agent identity.

## Sources

Gregale publishes this guide. We checked the linked Gregale, GitHub and
Vercel documentation on December 14, 2026. The PR example uses fictional
commits to illustrate the review process.

## Related

- [Runnable starters, MCP servers & IDE plugins on Gregale](/templates)
- [Gregale plugin for Claude Code](https://github.com/gregale-dev/gregale-claude-code-plugin)
- [Gregale plugin for Antigravity IDE](https://github.com/gregale-dev/gregale-antigravity-plugin)
- [Undo what an AI agent changed](/articles/undo-ai-agent-changes)
- [Stop an AI coding agent from running up your cloud bill](/articles/ai-agent-hosting-budget)
- [Let Claude Code deploy to production safely](/articles/claude-code-deploy-production-safely)
- [Hosting platforms with an MCP server that deploys, reads logs and rolls back](/articles/hosting-mcp-server-deploy-logs-rollback)
- Reference: [Approve an agent's risky requests](/docs/agents#approve-an-agents-risky-requests)
- [Immutable PaaS audit logs: tracking human, API key and AI coding-agent actions](/articles/immutable-paas-audit-log-ai-coding-agents)
- [A coding agent ships a feature, and we undo it](/articles/coding-agent-builds-and-ships-feature)
- [Write deploy rules in AGENTS.md](/articles/write-deploy-rules-in-agents-md)
- [Let an agent set up an app without its secrets](/articles/let-coding-agent-set-up-app-without-seeing-secrets)
