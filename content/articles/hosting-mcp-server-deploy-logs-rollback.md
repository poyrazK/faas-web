**Three hosting platforms have an MCP server that can do all three jobs: Gregale, Vercel and
Dokploy.** An AI agent that is connected to one of them can deploy your app, read its logs and go
back to an earlier release. The servers of Render, Railway, Fly.io, DigitalOcean, Heroku, Google
Cloud Run and Netlify can deploy, but have no tool for going back.

We make Gregale. On December 31, 2026 we shipped two versions of a small app through its MCP tools.
The second had a mistake in it on purpose:

| Step                                        |  Time | Tool                                              |
| ------------------------------------------- | ----: | ------------------------------------------------- |
| Show what would be deployed                 | 1.8 s | `gregale_plan_upload_deploy`                      |
| Send it                                     | 4.2 s | `gregale_apply_upload_deploy`                     |
| Wait until it's ready, with no visitors yet |  36 s | `gregale_wait_deployment`                         |
| Ask the new version for a page              | 0.8 s | `gregale_verify_application_response`             |
| Give it all visitors                        | 0.9 s | `gregale_promote_deployment`                      |
| Find the error in the logs                  | 0.3 s | `gregale_get_logs`                                |
| Plan the way back, then go                  | 2.7 s | `gregale_plan_rollback`, `gregale_apply_rollback` |

**Our check missed the mistake.** We had broken the page `/orders`, and the check looked only at the
start page, which was fine. So the bad version went live, and six visitors got an error. The logs
named the line, and the way back took under three seconds. One request after that still reached
the bad version. Tell your agent to check the page that it changed, and not only the start page.

## What each server can do

| Platform                      | Go back                                                 | Deploy                                                                   | Read logs                                              | Address                                 |
| ----------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------ | --------------------------------------- |
| **Gregale**                   | `gregale_plan_rollback`, then `gregale_apply_rollback`  | `gregale_plan_upload_deploy` or `gregale_plan_source_deploy`, then apply | `gregale_get_logs`                                     | `https://api.gregale.dev/mcp` (preview) |
| **Vercel**                    | `request_rollback`                                      | `create_deployment`, `deploy_to_vercel`                                  | `get_runtime_logs`, `get_deployment_build_logs`        | `https://mcp.vercel.com`                |
| **Dokploy**                   | `rollback-rollback`, when you keep images in a registry | `application-deploy`                                                     | `application-readLogs`                                 | Next to your own Dokploy                |
| **Fly.io**                    | No tool                                                 | `deploy_app`, `launch_app`                                               | `get_app_logs`, `get_deployment_logs`                  | `https://mcp.fly.io`                    |
| **Render**                    | No tool                                                 | `trigger_deploy`                                                         | `list_logs`                                            | `https://mcp.render.com/mcp`            |
| **Railway**                   | No tool                                                 | `redeploy`, `accept-deploy`                                              | Through its agent tool; `get_logs` on the local server | `https://mcp.railway.com`               |
| **DigitalOcean App Platform** | No tool                                                 | `apps-create-app-from-spec`, `apps-update`                               | `apps-get-logs`                                        | `https://mcp.digitalocean.com/mcp`      |
| **Heroku**                    | No tool                                                 | `deploy_to_heroku`                                                       | `get_app_logs`                                         | On your computer (`@heroku/mcp-server`) |
| **Google Cloud Run**          | No tool                                                 | `deploy_service_from_image` and two more                                 | In Google's separate logging server                    | `https://run.googleapis.com/mcp`        |
| **Netlify**                   | No tool that we found                                   | In its deploy tools                                                      | No tool for app logs that we could confirm             | `@netlify/mcp`                          |
| **Cloudflare**                | Through code that the agent writes                      | Through code that the agent writes                                       | In its separate observability server                   | `https://mcp.cloudflare.com/mcp`        |

We read each vendor's documentation and published source on December 31, 2026. The names are their own.

"No tool" doesn't mean that the platform can't go back. All of them can, in the dashboard, the CLI or
the API. It means that an agent with only the MCP server has to ask you. On Fly.io, an agent can also
deploy an older image again.

This list gets old quickly. When we looked on November 26, 2026, Fly.io's server had no tool for
deploying at all.

## Before you give an agent write access

**Who says yes?** Vercel's server can do whatever your own user can do, and Vercel asks you to turn on
a confirmation in your AI client. Railway marks dangerous tools, so that a good client asks first. On
Gregale you choose when you connect. "Inspect only" can look and not touch: in our test, a read-only
connection didn't even have the tools for deploying. "Deploy and manage apps" can deploy, promote and go
back without asking again. If each release needs a person, see
[how to require an approval](/articles/ai-agent-production-approval), and
[all the rules you can set for coding agents](/solutions/ai-coding-agent-guardrails).

**Who sees the new version first?** On Gregale, nobody. A new version of a running app gets no visitors
until the agent promotes it. That gap is where a check belongs.

**What doesn't come back?** A rollback brings back old code. A change to the database stays, on every
platform in the table. See [going back after a bad migration](/articles/rollback-code-and-database).

**What else did the agent change?** Settings, variables and new resources aren't part of a release.
Gregale lists them with what an undo would do (`gregale_plan_undo`), and
[takes them back](/articles/undo-ai-agent-changes) when you agree.

## Connect an agent to Gregale

In Claude Code:

```sh
claude mcp add --transport http gregale https://api.gregale.dev/mcp
```

ChatGPT and claude.ai take the same address as a connector. There are
[steps for Codex, Cursor and VS Code](/integrations) too, and for
[Antigravity](/articles/antigravity-ide-mcp-server-deploy). You sign in with the browser. Without a
login, the server answers `401`.

In a pipeline there is no browser. There, an agent uses its own key, and a person approves each deploy:

```sh
gregale key create ci-agent --scopes agent,deploy:write --approvals all
```

We measured with the server that is part of the CLI (`gregale mcp serve`). It has the same tools as
the hosted one, and we didn't measure the hosted one separately.

Do you want to publish tools for your own users instead? That is another job:
[remote MCP hosting and permissions for each tool](/articles/mcp-server-hosting#per-tool-permissions-for-a-remote-mcp-server).

## Sources

[Vercel](https://vercel.com/docs/agent-resources/vercel-mcp/tools),
[Dokploy tools](https://github.com/Dokploy/mcp/blob/main/TOOLS.md) and
[rollbacks](https://docs.dokploy.com/docs/core/applications/rollbacks),
[Fly.io](https://mcp.fly.io/),
[Render](https://render.com/docs/mcp-server),
[Railway](https://docs.railway.com/ai/mcp-server),
[DigitalOcean](https://github.com/digitalocean-labs/mcp-digitalocean),
[Heroku](https://github.com/heroku/heroku-mcp-server),
[Cloud Run](https://docs.cloud.google.com/run/docs/use-cloud-run-mcp),
[Netlify](https://github.com/netlify/netlify-mcp),
[Cloudflare](https://github.com/cloudflare/mcp).

## Related

- [Which cloud suits AI coding agents](/articles/best-cloud-for-ai-coding-agents)
- [Limit what an agent can add to your bill](/articles/ai-agent-hosting-budget)
- [Docs: connect an agent to Gregale](/docs/agents#connect-an-agent-to-gregale)
