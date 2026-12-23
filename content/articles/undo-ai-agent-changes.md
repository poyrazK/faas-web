**To undo what an AI coding agent changed in production, roll back the deploy, then put back everything the rollback doesn't cover: configuration, scaling, scheduled jobs, domains and the database.** A platform rollback mostly restores code. Heroku's `heroku rollback` copies the old release's slug and config vars, but not add-on provisioning or any data stored in add-ons; Vercel's Instant Rollback serves a previous build without the environment variable changes made since. A bad migration needs its own fix: a down migration or a point-in-time database restore. Gregale records every write an agent makes for 7 days and can reverse them with one command.

## Undo it by hand, on any stack

1. **List what the agent did.** Read the agent's session transcript, `git log`, and the platform's release or audit log. Write down every change outside the code: variables, scaling, crons, domains, and anything created or deleted.
2. **Roll back the deploy.** `heroku rollback`, Vercel Instant Rollback (Hobby can go back one deployment; Pro and Enterprise to any eligible one), or redeploy the last good commit.
3. **Put back what the rollback skipped.** On Heroku, add-ons stay as they are; on Vercel, the old build runs with the environment it was built with. Everything else on your list you change back by hand.
4. **Reverse the database.** If the agent ran a migration, apply a down migration or restore the database to just before it ran. Prisma, for example, generates a down migration with `migrate diff` and applies it with `db execute`; that reverts the schema, not the data the migration changed.

## Undo on Gregale

Gregale keeps every write an agent makes for 7 days, and
`gregale mcp connection undo` lists the agent's changes newest first, says
what undoing each will do, and reverses them once you confirm. That covers
more than code: settings, scaling, variables, traffic splits, and the apps,
crons, domains and databases the agent created or deleted.

```sh
gregale mcp connection list                        # find the agent's id
gregale mcp connection undo <id> --plan            # show what undo would do, change nothing
gregale mcp connection undo <id>                   # the last 24 hours
gregale mcp connection undo <id> --since 2h
gregale mcp connection undo <id> --entry <activity-id>
```

### What undo puts back

- **Deploys and rollbacks.** A deployment the agent started is cancelled
  while it builds; once it serves, the app goes back to the deployment that
  served before it.
- **Promotions and traffic changes.** Live deployments get back the exact
  traffic split they had.
- **App settings and scaling**, such as `min_instances`, `ram_mb`,
  `idle_timeout_s`, egress and CORS settings.
- **Variables** of the app and of its project's environments.
- **Things the agent created**, such as apps, crons, domains and Postgres
  databases, are removed. An app is parked and can be restored for 7 days; a
  database can be undeleted for 7 days.
- **Things the agent deleted come back**: an app or database within its
  7-day restore window, a cron or custom domain created again as it was.

Undo runs through the same API as any other change, with your access, so it
is validated the same way.

### What it can't undo

The plan says so, and why, before anything changes: a secret the agent set or
removed (Gregale keeps no copy of a replaced secret, so set it again), an
app's first deploy, an individual canary step, a parked app, and a deleted bucket. If a
person changed a resource after the agent did, undo leaves it alone unless
you pass `--force`, so it never overwrites someone's later fix.

Undo doesn't touch the rows in your database, and it doesn't reverse a schema
migration. For that, make a copy of the database as it was one minute before
the change, look at it, and copy back what is missing:

```sh
gregale postgres branch orders orders-before --from 2026-12-23T15:09:27Z --ttl 2h
```

The live database keeps running while you check.
[The full steps, with the script we tested](/articles/undo-bad-delete-postgres-point-in-time-restore).

### See what an agent did first

```sh
gregale mcp connection status              # every agent: pending approvals, cost, what undo can reverse
gregale mcp connection activity <id>       # each write: when, method, path, status, approval, reason
```

The activity log keeps each write request for 7 days with the approval it
went through and the reason the agent gave. Request bodies are never kept.

### What we tested

On December 23, 2026 an agent with its own key created a cron job on a small test
app. The plan listed it as `will undo`. It listed a parked app and two source
uploads as `cannot undo`. Then we undid the one entry:

```text
  undone          2026-12-23T17:29:30Z  Created cron 3dd51bef-…
Undid 1 change(s); 0 failed.
```

The cron job was gone, and a second plan said `already undone`. When the agent
tried the same command, it was refused, because its key was limited to one
project. In [another test](/articles/coding-agent-builds-and-ships-feature) we
undid an agent's deploy in about a second.

## How the options compare

| Option                            | Code                              | Variables and config                                          | Database                                                            | Other resources                                      |
| --------------------------------- | --------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------- | ---------------------------------------------------- |
| **Heroku rollback**               | The old slug or image             | Config vars roll back                                         | State in add-ons is not rolled back                                 | Add-on provisioning stays as it is                   |
| **Vercel Instant Rollback**       | A previous build                  | Environment variable edits made since aren't applied          | Not touched                                                         | The target deployment's cron definitions come back   |
| **Prisma down migration**         | Not touched                       | Not touched                                                   | Schema reverted; data changes stay                                  | Not touched                                          |
| **Gregale `mcp connection undo`** | The deployment that served before | App and environment variables, settings, scaling; not secrets | Databases the agent created or deleted (7 days); not rows or schema | Apps, crons and domains the agent created or deleted |

## Sources

Vendor behavior checked against their documentation on December 1, 2026:
[Heroku releases and rollback](https://devcenter.heroku.com/articles/releases),
[Vercel Instant Rollback](https://vercel.com/docs/instant-rollback),
[Prisma down migrations](https://www.prisma.io/docs/orm/prisma-migrate/workflows/generating-down-migrations).

## Related

- [Get back rows after a bad delete, without a full restore](/articles/undo-bad-delete-postgres-point-in-time-restore)
- [Find out who changed production: a person, a key or an agent](/articles/immutable-paas-audit-log-ai-coding-agents)
- [Freeze deploys after a rollback](/articles/deploy-freezes-release-approvals-schedules)
- [Require approval before an AI coding agent changes production](/articles/ai-agent-production-approval)
- [Canary deploys that roll back a bad release automatically](/articles/canary-deploys)
- [Roll back an agent's code, prompt and model together](/articles/roll-back-ai-agent-code-prompt-model)
- [Hosting platforms with an MCP server that deploys, reads logs and rolls back](/articles/hosting-mcp-server-deploy-logs-rollback)
- Reference: [Undo what an agent changed](/docs/agents#undo-what-an-agent-changed)
- [A coding agent ships a feature, and we undo it](/articles/coding-agent-builds-and-ships-feature)
