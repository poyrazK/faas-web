**When an AI agent has changed things in production that it should have left alone, Gregale
puts them back with one command.** It keeps a list of every change an agent makes for 7 days:
settings, scaling, schedules, domains, databases and traffic. You see the list first. Nothing
happens until you say yes.

We played this through on December 26, 2026. A test agent got its own key for a project with
three services, and the job to "make checkout faster". Less than two minutes later it had
changed four things:

| What the agent did                                          | How it was put back                                          |
| ----------------------------------------------------------- | ------------------------------------------------------------ |
| Gave `billing` four times the memory, 512 MB                | `undo`: 128 MB again                                         |
| Kept `auth` running all day, about 95 GB-hours a month      | `undo`: it sleeps again when nobody needs it                 |
| Added a job that runs every 5 minutes                       | `undo`: gone                                                 |
| Released its own version of `billing` with `gregale deploy` | **Not covered by `undo`.** `gregale rollback`, in 21 seconds |

One `undo` took 0.8 seconds for the first three. After the rollback we compared everything with
our notes from before. It was the same.

## Undo what the agent did

```bash
gregale mcp connection list                 # find the agent's id
gregale mcp connection undo AGENT_ID --plan # show the list, change nothing
gregale mcp connection undo AGENT_ID        # put it back, after you confirm
```

This is what our plan looked like:

```text
will undo    Created cron b4f18ffe-…
will undo    Changed settings of app auth: min_instances
will undo    Changed settings of app billing: ram_mb
cannot undo  POST /v1/uploads/612bc121…/commit
             Gregale cannot undo this kind of change yet
```

Without anything else it looks at the last 24 hours. `--since 2h` makes that shorter, and
`--entry ID` picks a single change.

## Check the release yourself

The last line of that list is the release. **A version that an agent uploads from a folder with
`gregale deploy` isn't on the undo list yet.** It keeps serving until you go back:

```bash
gregale rollback billing
```

Look at the plan for lines with `cannot undo`, and do those by hand. It works better when the
agent releases in two steps: `gregale deploy --no-traffic`, then
`gregale release traffic promote`. The second step is on the undo list. On December 23 we
[undid one of those](/articles/coding-agent-builds-and-ships-feature) in about a second. It's
also the safer habit, because the agent can try the new version before customers get it.

## What it puts back, and what it can't

| Put back                                                          | Not put back                                                      |
| ----------------------------------------------------------------- | ----------------------------------------------------------------- |
| Memory, scaling, sleep times and other app settings               | A release from a folder: use `gregale rollback`                   |
| Readable variables                                                | A secret. Gregale keeps no copy of the old value, so set it again |
| Which version gets how many visitors                              | The rows in your database                                         |
| Apps, schedules, domains and databases the agent created: removed | A database migration                                              |
| Apps, schedules, domains and databases the agent deleted: back    | A deleted bucket, and an app that the agent put to sleep          |

If a person changed the same thing after the agent, `undo` leaves it alone. It never overwrites
somebody's fix unless you add `--force`.

For lost rows, make a copy of the database from one minute before and take back what is
missing:

```bash
gregale postgres branch orders orders-before --from 2026-12-26T18:23:00Z --ttl 2h
```

[All the steps, with the script we tested](/articles/undo-bad-delete-postgres-point-in-time-restore).

## Let the agent break less

Our test agent also tried three things that its key didn't allow:

| What it tried                     | What it got                                       |
| --------------------------------- | ------------------------------------------------- |
| Change a variable                 | Refused: the key has no right to change variables |
| Change an app outside its project | "Not found", as if the app didn't exist           |
| Delete `auth`                     | Refused: another service still depends on it      |

You get the first two with one command:

```bash
gregale key create coding-agent --agent --projects shop
```

Add `--approvals delete,production`, and Gregale asks a person before the agent deletes
something or touches a production app. When the work is done, take the key away with
`gregale key delete KEY_ID`. If you forget, it stops working by itself after 90 days.

Want to see what an agent did, without undoing it?

```bash
gregale mcp connection activity AGENT_ID
```

It lists every change with its time, its result and the reason the agent gave. The three
refused tries are in there too.

## Undo it by hand, on any platform

1. **Write down what the agent did.** Read its session, `git log` and the platform's own log.
   Look for changes outside the code: variables, scaling, schedules, domains.
2. **Go back to the last good release.**
3. **Put back what the rollback skipped.** On most platforms that is everything outside the
   code.
4. **Repair the database.** Run a down migration, or restore the data from just before.

Here is what the usual tools cover:

| Tool                              | Code                                                        | Variables and settings                             | Database                                                        | Everything else                                   |
| --------------------------------- | ----------------------------------------------------------- | -------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------- |
| **Gregale `mcp connection undo`** | A promoted release. For a folder release `gregale rollback` | Settings, scaling, readable variables; not secrets | Databases the agent created or deleted; not rows or a migration | Apps, schedules and domains it created or deleted |
| **Heroku rollback**               | The old release                                             | Config vars go back                                | Data in add-ons stays as it is                                  | Add-ons stay as they are                          |
| **Vercel Instant Rollback**       | An earlier build                                            | Later changes to variables don't apply             | Not touched                                                     | The schedules of that earlier version come back   |
| **Prisma down migration**         | Not touched                                                 | Not touched                                        | The tables go back; changed data doesn't                        | Not touched                                       |

Checked on December 26, 2026:
[Heroku releases](https://devcenter.heroku.com/articles/releases),
[Vercel Instant Rollback](https://vercel.com/docs/instant-rollback),
[Prisma down migrations](https://www.prisma.io/docs/orm/v7/prisma-migrate/workflows/generating-down-migrations).

## What it costs

Nothing extra. Agent keys, the list of changes and `undo` are part of every plan, Free included.
They are in beta. See [pricing](/pricing).

## Related

- [Ask a person before an AI agent changes production](/articles/ai-agent-production-approval)
- [A coding agent ships a feature, and we undo it](/articles/coding-agent-builds-and-ships-feature)
- [Find out who changed production: a person, a key or an agent](/articles/immutable-paas-audit-log-ai-coding-agents)
- [Get back rows after a bad delete](/articles/undo-bad-delete-postgres-point-in-time-restore)
- [Releases that go back by themselves](/articles/canary-deploys)
- [Roll back an agent's code, prompt and model together](/articles/roll-back-ai-agent-code-prompt-model)
- Reference: [Undo changes made by an AI coding agent](/docs/agent-undo) and
  [give a coding agent its own key](/docs/agent-api-key)
