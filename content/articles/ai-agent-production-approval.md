**Let the coding agent open a pull request and let the host build the preview.
Require a person to approve the production job.** The agent needs permission
to push its branch and open the PR. It doesn't need a production deploy key.
If the agent also calls your host's API or CLI, add a second check there,
because a review in CI doesn't cover a direct call.

| You want a person to approve    | Put the check here                                        | What it misses                                            |
| ------------------------------- | --------------------------------------------------------- | --------------------------------------------------------- |
| The code                        | Pull request review on a protected branch                 | Anything the agent does outside Git                       |
| The production deploy           | A required reviewer on the CI job, or a pipeline approval | A direct call with a deploy key                           |
| Each risky call the agent makes | The host's API, on the agent's own key                    | Calls to other services with other keys                   |
| Commands on your own machine    | The agent's permission rules                              | The same change made from another tool, CI or a cloud run |

On Gregale (we make it), the GitHub App can build the preview while GitHub
Actions waits for a human reviewer. Two settings matter. **Bot-authored PRs
skip previews by default**, and **an agent key asks for billing approval only
by default**. Check the [preview policy](/docs/pr-preview-settings) and
[agent approval settings](/docs/agent-approval-settings) separately.

## How to add an approval step before AI-generated code is deployed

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

The part of the workflow that makes GitHub wait is one line:

```yaml
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: production # waits for a reviewer set on this environment
    steps:
      - uses: actions/checkout@v4
      # your deploy step
```

A PR review authorizes a merge. A required environment reviewer authorizes a
deployment job. If a merge alone should never start production, protect
both steps. A passing test suite cannot approve a release.

## Which AI development platforms require approval before deploying?

Few do it by default. Lovable's agent asks before it publishes. On most hosts
you turn a setting on, or you build the approval in CI.

| Platform             | Asks a person before production?                                                                                               | What to set                                                    |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------- |
| **Lovable**          | Yes. The agent asks before it publishes, unless you choose "Always allow"                                                      | On Enterprise, a policy can also require an admin or owner     |
| **Replit**           | When an admin turns on "Require publish approval"                                                                              | Workspace settings, Advanced, Requests                         |
| **v0**               | A person selects Publish. Required GitHub reviews still apply                                                                  | Team deployment policies                                       |
| **Vercel**           | No approval step in its docs. New builds can wait as staged until someone promotes them, but a CLI or API call can promote too | Turn off "Auto-assign Custom Production Domains"               |
| **Netlify**          | Not for your own team's deploys. A locked deploy keeps new builds off the live site                                            | "Lock to stop auto publishing"                                 |
| **Render**           | No approval step in its docs. Its MCP server can trigger deploys and change variables, but can't delete                        | Turn auto-deploy off, or deploy after CI checks pass           |
| **Railway**          | Staged changes wait for a person in the dashboard. Its MCP server can also accept them, and the client is asked to confirm     | "Wait for CI"; limit who can open an environment on Enterprise |
| **GitHub Actions**   | When you add required reviewers to an environment                                                                              | Private repositories need Enterprise                           |
| **GitLab**           | When you protect the environment and add approval rules                                                                        | Premium and Ultimate                                           |
| **AWS CodePipeline** | When you add a manual approval action                                                                                          | See [the AWS section](#what-if-the-agent-deploys-to-aws)       |
| **Gregale**          | When the agent's key or your organization requires it. Billing changes ask by default                                          | `--approvals production,delete` on the agent's key             |

Checked on December 23, 2026 in each vendor's documentation. "No approval step
in its docs" means we didn't find one on the pages listed under Sources.

A publish button is not the same as an approval. If the agent holds a token
that can publish, it can skip the button. Ask one question about any platform:
**what happens when the agent calls the API directly?**

## What if the agent deploys to AWS?

Give the agent no role that can deploy, and put the approval in the pipeline.
Two setups work well:

- **CodePipeline manual approval.** The pipeline stops at the action until
  someone approves or rejects it. It fails if nobody answers within seven days,
  or within a time you set. It can't go in the source stage.

  ```json
  {
    "name": "ApproveProduction",
    "actionTypeId": {
      "category": "Approval",
      "owner": "AWS",
      "provider": "Manual",
      "version": "1"
    },
    "configuration": {
      "CustomData": "Review the agent's change before it ships",
      "ExternalEntityLink": "https://github.com/acme/shop/pull/42"
    }
  }
  ```

  Approving needs `codepipeline:PutApprovalResult`. Don't give that permission
  to the agent's role, or permission to edit the pipeline.

- **GitHub environment plus an AWS role.** Add required reviewers to the
  `production` environment, then let AWS trust only jobs that run in it:

  ```json
  "Condition": {
    "StringEquals": {
      "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
      "token.actions.githubusercontent.com:sub": "repo:acme/shop:environment:production"
    }
  }
  ```

  A job without that environment can't get the role. Repositories created
  after July 15, 2026 have owner and repository IDs in this value, so check
  what your token really contains.

If the agent uses AWS's own MCP server, IAM can tell those calls apart: AWS
adds the key `aws:ViaAWSMCPService` to them, and a policy can deny deletes when
it is true. It doesn't cover the same agent running the `aws` command in a
shell, so the role itself must be narrow.

Gregale doesn't deploy to AWS. It hosts the app itself, so its approvals cover
only what runs on Gregale.

## How do you stop people clicking through every approval?

Ask only when the action is hard to undo. If a person sees 30 prompts a day,
they stop reading them. Claude Code's own guide says that after the tenth
prompt people approve without reading.

- **Let through:** reading logs, health and settings, running tests, building
  previews, and planning a deploy.
- **Ask:** production deploys, settings of a live app, deletes, new
  credentials and spending.
- **Don't allow at all:** resetting or deleting a production database. Remove
  the access instead of adding a prompt.

On Gregale you choose which kinds of action ask. This key asks for two:

```sh
gregale key create shop-agent --agent --projects shop --approvals delete,production
```

We gave a key like this to a test agent on December 23, 2026 and tried 16
things. Five just worked, seven asked a person and four were refused:

| What the agent tried                                     | Result                                 |
| -------------------------------------------------------- | -------------------------------------- |
| Read health and logs, list variable names                | Allowed. Variable values are not shown |
| Plan a deploy with `--dry-run`                           | Allowed                                |
| Create a cron job                                        | Allowed, and recorded                  |
| Deploy to production                                     | Asked                                  |
| Set a variable, change memory, restart or park the app   | Asked                                  |
| Run a command inside the app                             | Asked                                  |
| Delete an app                                            | Asked                                  |
| Delete the database, or run `DROP TABLE` through the CLI | Refused                                |
| Create an app outside its project                        | Refused                                |
| Delete the cron job it had just created                  | Refused. A person has to do it         |

### Can the agent work normally, with approval only for database resets?

Yes. Keep database access off the agent's key, so a reset is refused and not
just questioned. Then limit the paths around it:

1. **Leave out the Postgres scopes.** A key limited to a project can't manage
   or query databases, so the reset must come from you.
2. **Keep `DATABASE_URL` out of the agent's shell.** An agent with the
   connection string can drop a table with any client, and no host sees it.
3. **Ask before commands and deploys.** A script or a migration can also reset
   data. Both count as `production`.
4. **Let it work on a copy.** Give it a
   [branch of the database](/articles/test-real-deployed-copy-with-own-database)
   that can be thrown away.

## How do you add approval gates and rollback together?

An approval stops a change you can see is wrong. A rollback fixes the one that
looked right. Use both:

1. **Before:** the agent's production request waits for a person.
2. **During:** the new version gets a small share of traffic first, and goes
   back when errors rise. On Gregale this is a
   [canary release](/articles/canary-deploys) (in beta).
3. **After:** one command shows what the agent changed and puts it back. Plan
   first; nothing changes until you confirm:

   ```sh
   gregale mcp connection list
   gregale mcp connection undo CONNECTION_ID --plan
   ```

Undo covers settings, variables, scaling, crons and domains as well as the
deploy. See [what it can and can't put back](/articles/undo-ai-agent-changes).
To block releases for a while, for example during an incident, use a
[deploy freeze](/articles/deploy-freezes-release-approvals-schedules).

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
   Nothing changes yet.
2. The member who connected the agent, or an organization owner or admin,
   [reviews the request in the dashboard](/docs/agent-approval-requests).
   Check the method, path and body. The agent's reason is context. An API
   key cannot approve the request. Production approval requires a sign-in
   within the last 15 minutes.
3. After approval, the agent repeats the exact request once. The request
   expires after 30 minutes. Stop on `403 approval_denied` or
   `410 approval_expired`.

A deploy from a folder is approved without its files on the review page: you
approve one deploy of that app, not a list of changed lines. Review the pull
request or the preview first.

### What happens after you approve?

The agent sends the same request again, and it goes through once. In our test we
approved parking an app. The agent's next try worked, and the one after that
asked again.

**A deploy from a folder doesn't work this way yet.** On December 23, 2026 we
approved a `gregale deploy`, the agent ran it again, and Gregale asked for a
second approval. The app kept running the old version. Until we fix that, use the
key as a stop sign for deploys: the agent shows you the link, and you run the
deploy yourself or approve [the CI job](#how-to-add-an-approval-step-before-ai-generated-code-is-deployed).

**Tell the agent to stop and show you the link.** The CLI has a
`--wait-for-approval` option that should wait for your answer, but with a key
limited to a project it ended at once. So approve first, then let the agent run
the command again.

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

## What we tested

On December 23, 2026 we made a small project with two apps and a database, and
one agent key limited to that project with `--approvals delete,production`. We
ran the commands with that key from a terminal.

- **Nothing changed before an answer.** After all 16 attempts, the app still
  served version 1 with its old settings, and the second app was still there.
- **One approval, one change.** We then approved two requests. Parking the second
  app worked once. The deploy [asked again](#what-happens-after-you-approve) and
  never went out.
- **Undo.** `gregale mcp connection undo` removed the cron job the agent had
  created. It can't undo parking an app yet, and the plan said so.
- **The log.** `gregale mcp connection activity` listed the writes that went
  through, with the reason the agent gave and the approval it used. The refused
  and waiting ones weren't in it; `gregale mcp connection status` listed the
  waiting ones with their links.
- **A freeze on top.** During a [deploy freeze](/articles/deploy-freezes-release-approvals-schedules)
  the agent couldn't lift the freeze or override it without a person either.

We didn't run a coding agent in this test, only its key. We didn't deny a
request, and we didn't test an organization policy, a hosted MCP connection or the other platforms in the
table; those come from documentation.

## Check it yourself

1. Create a key with `--approvals delete,production` for a small test app, and
   give it to your agent as `GREGALE_TOKEN`.
2. Ask the agent to change a variable. Expect `Approval required` and a link.
3. Open your app. It should still run the old value.
4. Deny the request with a reason, and ask the agent to try again. It should
   read your reason and stop.
5. Read `gregale mcp connection activity CONNECTION_ID`. Every write that went
   through is there, with the reason the agent gave.

On another host, do the same with the agent's own token: call the deploy
command directly and see if anything asks you.

## Sources

Gregale publishes this guide. Vendor documentation checked on December 23, 2026:
[GitHub environments](https://docs.github.com/en/actions/reference/deployments-and-environments),
[GitHub OIDC with AWS](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws),
[GitLab deployment approvals](https://docs.gitlab.com/ci/environments/deployment_approvals/),
[CodePipeline approvals](https://docs.aws.amazon.com/codepipeline/latest/userguide/approvals.html) and [limits](https://docs.aws.amazon.com/codepipeline/latest/userguide/limits.html),
[AWS MCP Server and IAM](https://docs.aws.amazon.com/agent-toolkit/latest/userguide/security_iam_service-with-iam.html),
[Lovable publishing](https://docs.lovable.dev/features/publish),
[Replit advanced settings](https://docs.replit.com/teams/advanced-settings.md),
[v0 deployments](https://v0.app/docs/deployments),
[Vercel promotion](https://vercel.com/docs/deployments/promoting-a-deployment) and [MCP tools](https://vercel.com/docs/agent-resources/vercel-mcp/tools),
[Netlify deploys](https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview/),
[Render deploys](https://render.com/docs/deploys) and [MCP server](https://render.com/docs/mcp-server),
[Railway environments](https://docs.railway.com/reference/environments) and [MCP server](https://docs.railway.com/reference/mcp-server),
[Claude Code best practices](https://code.claude.com/docs/en/best-practices).
The PR example uses fictional commits to illustrate the review process.

## Related

- By agent: [Claude Code](/articles/claude-code-deploy-production-safely), [Codex](/articles/codex-deploy-production-safely), [Cursor](/articles/cursor-deploy-production-safely), [Gemini CLI](/articles/gemini-cli-deploy-production-safely)
- [Undo what an AI agent changed](/articles/undo-ai-agent-changes)
- [Deploy freezes, release approvals and scheduled rollouts](/articles/deploy-freezes-release-approvals-schedules)
- [See who changed production: a person, a key or an agent](/articles/immutable-paas-audit-log-ai-coding-agents)
- [Write deploy rules in AGENTS.md](/articles/write-deploy-rules-in-agents-md)
- [Let an agent set up an app without its secrets](/articles/let-coding-agent-set-up-app-without-seeing-secrets)
- [Stop an AI coding agent from running up your cloud bill](/articles/ai-agent-hosting-budget)
- [A coding agent ships a feature, and we undo it](/articles/coding-agent-builds-and-ships-feature)
- [Pause a workflow until a person approves](/articles/workflow-human-approval-step), for approvals inside your own app
- [Hosting platforms with an MCP server that deploys, reads logs and rolls back](/articles/hosting-mcp-server-deploy-logs-rollback)
- [Gregale plugin for Claude Code](https://github.com/gregale-dev/gregale-claude-code-plugin) and [for Antigravity IDE](https://github.com/gregale-dev/gregale-antigravity-plugin)
- Reference: [Approve an agent's risky requests](/docs/agents#approve-an-agents-risky-requests)
