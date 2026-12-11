**To stop an AI coding agent from changing production without asking you first, put an approval step on every path it can reach production through: the agent's own tool permissions, your deploy pipeline, and the credentials it holds.** On most stacks those are three separate settings: ask-before-run rules in the agent (Claude Code's `ask` and `deny` permission rules, for example), a required reviewer on the production environment in CI (GitHub Actions environments), and a credential too narrow to make the change by itself. On Gregale the last one is built into the platform: an agent key has to get a person's approval before any risky production call, whichever tool makes it, while reads stay ungated.

## The usual setup, on any stack

1. **Rules in the agent.** Claude Code reads `allow`, `ask` and `deny` permission rules from its settings files and applies them in this order: deny, then ask, then allow. An `ask` rule makes it stop and confirm before a matching command runs; a `deny` rule blocks it:

   ```json
   {
     "permissions": {
       "ask": ["Bash(git push *)", "Bash(kubectl apply *)"],
       "deny": ["Bash(aws *)", "Bash(terraform destroy *)"]
     }
   }
   ```

   Other coding agents have their own equivalents. The rules live in each developer's client configuration and apply to that one agent.

2. **A required reviewer on the production environment.** In GitHub Actions, a job that targets an environment with required reviewers waits until one of up to six listed people or teams approves it, and you can stop whoever triggered the run from approving their own deploy. On GitHub Free, Pro and Team plans, required reviewers work only in public repositories.

3. **A credential that can't do it alone.** Give the agent a token that can open pull requests and read logs but not deploy or delete, so production changes have to go through the reviewed pipeline.

## What those layers leave open

Each layer guards one path. The agent's rules don't apply when the same token is used from another tool or a script. A CI reviewer only sees jobs that reference the environment, so a direct API call with a deploy token skips it. A token narrow enough to be safe also can't roll back a bad release on its own. And on most hosting platforms there is no setting in between: a token can do whatever the account can, including deleting a database or rotating a secret.

## Built-in approval on Gregale

An agent key, or an agent connected to Gregale's hosted MCP server, must get your approval before it deletes something, deploys or rolls back a production app, creates or rotates credentials, or changes billing. The request stops with a review link; you open it, see exactly what the agent will send, and approve or deny. Reads and previews are not gated, so the agent keeps working at full speed there.

### How the approval works

1. **The agent makes the request against Gregale.** Gregale's control-plane API answers `428 approval_required` with a single-use review link instead of running the mutation.
2. **The agent shows you the Gregale review link.** `gregale` prints it with the error, while `gregale --wait-for-approval <command>` or the hosted MCP tool `gregale_wait_for_approval` pauses and waits for your decision.
3. **You decide, signed in to Gregale.** Gregale's dashboard review page shows the exact HTTP method, path, and request body. Only the member who connected the agent, or an owner or admin of its organization, can approve from a signed-in Gregale dashboard session (never with an API key); delete, production, credentials, or billing approvals require a sign-in within the last 15 minutes.
4. **The agent repeats the exact Gregale request once.** It cannot swap in a different payload, and the Gregale approval request expires after 30 minutes.
5. **A denial or timeout sticks.** If the agent retries a denied or expired action within 30 minutes, Gregale rejects it with `403 approval_denied` (with your reason) or `410 approval_expired` instead of issuing a new link, forcing the agent to stop and ask.

The agent can say why it is asking (the `Gregale-Agent-Reason` header, or
`--agent-reason` on the CLI). The reason shows on the review page, in the
approval email and in the agent's activity log. It is the agent's own words:
what you approve is still the exact request shown.

### What counts as risky

| Category      | Examples                                                                                           |
| ------------- | -------------------------------------------------------------------------------------------------- |
| `production`  | Deploying, promoting or rolling back a production app; changing its variables, secrets or settings |
| `delete`      | Deleting apps, databases, buckets, crons or domains                                                |
| `credentials` | Creating or rotating keys and secrets; attaching a debugger to a developer environment             |
| `billing`     | Plan and billing changes                                                                           |

Choose the categories when you create the key; the default is all of them:

```sh
gregale key create coding-agent --agent                         # every category asks
gregale key create ci-agent --scopes agent,deploy:write --approvals delete,billing
```

Only an agent key asks: a key without the `agent` scope does whatever its
scopes allow, so don't give a coding agent one. An organization can require
categories for every agent acting in it with
`gregale org agent policy set --approvals`.

### When nobody is watching

Subscribe an account webhook and send approval requests where your team
already works:

```sh
gregale webhook account add --target-url https://example.com/approvals \
  --event agent.approval.requested --event agent.approval.denied
```

Each event names the request, the key, the category, the method and path,
and, for a new request, its review link. It never includes the request body.

## How the options compare

| Setup                                                   | Covers every risky API call                            | Stops a payload swap after review         | Covers deletes and secrets                             | Setup                                                 |
| ------------------------------------------------------- | ------------------------------------------------------ | ----------------------------------------- | ------------------------------------------------------ | ----------------------------------------------------- |
| **Agent permission rules** (Claude Code `ask` / `deny`) | Only commands that agent runs                          | No                                        | Only commands the rules name                           | Per developer, per agent                              |
| **Required reviewers** (GitHub Actions environments)    | Only jobs that reference the environment               | N/A                                       | No: a direct API call with the token skips CI          | Workflow YAML; private repos not on Free, Pro or Team |
| **Least-privilege token**                               | Yes, by not allowing them                              | N/A                                       | Yes, by not allowing them                              | IAM roles; the agent can't roll back either           |
| **Custom LangGraph / Temporal wrapper**                 | Only calls routed through your middleware              | Custom implementation required            | Only tools your code wraps                             | Self-hosted state and UI                              |
| **Gregale agent keys**                                  | Yes, enforced by the platform: `428 approval_required` | Yes, the exact signed request (`30m` TTL) | Yes (`production`, `delete`, `credentials`, `billing`) | Built in (`gregale key create --agent`)               |

## Sources

Vendor behavior checked against their documentation on December 1, 2026:
[Claude Code permissions](https://code.claude.com/docs/en/permissions),
[GitHub Actions deployments and environments](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments).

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
