**To find out who changed production, a person or an AI agent, give the agent
its own key and read two logs: the agent's activity log and the account's
audit log.** If the agent uses your login, every change looks like yours, and
no log can separate you later.

| Question                                 | Where to look on Gregale (we make it)                           | Kept for                      |
| ---------------------------------------- | --------------------------------------------------------------- | ----------------------------- |
| What did this agent change, and why?     | `gregale mcp connection activity CONNECTION_ID`                 | 7 days                        |
| What is it waiting for now?              | `gregale mcp connection status CONNECTION_ID`                   | Requests expire in 30 minutes |
| What happened in the account?            | `gregale audit list`                                            | 90 days                       |
| What happened to one app or one release? | `gregale audit list --app my-api`                               | 90 days                       |
| Is there proof after an app is deleted?  | `GET /v1/audit-log`                                             | Stays after deletion          |
| Which requests reached the app?          | `GET /v1/apps/{slug}/audit/requests` (off until you turn it on) | 30 days                       |

## How do I see what an AI agent did?

Give the agent a key of its own, and ask it to say why:

```sh
gregale key create shop-agent --agent --projects shop --approvals delete,production
gregale --agent-reason "raise memory, the import runs out of it" app update my-api --ram 512
```

Then read what it did:

```sh
gregale mcp connection list
gregale mcp connection activity CONNECTION_ID
```

This is a real entry from our test. Only the ids are shortened:

```text
TIME                  METHOD  STATUS  APPROVAL  PATH
2026-12-23T17:29:30Z  POST    201     -         /v1/crons
                      reason: "test run for the approval guide"
```

Each entry has the time, the request, the result, the approval it went through
and the agent's reason. A dash means the change didn't need one. The reason is the agent's own words, so read it as a
hint and not as proof. Request bodies are never kept.

Reads aren't listed, and neither are requests that were refused or still wait
for a person. Look at `status` for the waiting ones.

## How do I search the account's audit log?

```sh
gregale audit list --since 24h
gregale audit list --app my-api
gregale audit list --kind-prefix release.     # freezes, schedules, overrides
gregale audit list --kind-prefix key.         # keys created and revoked
gregale audit list --kind-prefix agent.approval.   # what a person approved for an agent
gregale audit get EVENT_ID                    # everything stored for one event
```

It lists sign-ins, keys created and revoked, apps created and deleted,
databases, crons, freezes and more. The log is read-only, kept for 90 days and
part of every plan. One call returns up to 100 events with no next page, so
narrow the filters to reach older ones. `gregale audit get` only looks through
your 200 newest events.

**The two logs answer different questions.** In our test, the audit log named
the exact key that deleted an app and the key that created a freeze. For the
cron job the agent created, it recorded the cron but not the key. The agent's
activity log had that part. So for "which agent did this", start with the
activity log.

## Who started this deployment?

Look for the event `deploy.requested`, and match both the app ID and the deployment ID. The newest event isn't
always the right one: a later promotion or rollback has its own entry, and maybe another person behind it.

| Question                    | Where to look                                             |
| --------------------------- | --------------------------------------------------------- |
| Who asked for this release? | Workspace Activity, `deploy.requested`                    |
| Who moved traffic later?    | `GET /v1/deployments/{id}/audit`, if it recorded an event |
| Which version was serving?  | `gregale release traffic status my-api`                   |

Our [read-only script](/examples/deployment-requester.zip) finds the exact event, or says that it can't:

```sh
python3 find_requester.py --org WORKSPACE_SLUG \
  --app-id APP_UUID --deployment-id DEPLOYMENT_UUID
```

Read the answer with care. A key's label names the key, not the person who used it. The name on a Git commit
isn't proof either. If the exact event is missing, write "unknown". In our test, the script found the key that asked
for a release, and promoting the release later didn't change that entry. The deployment's own audit list was
empty, so we couldn't show who had promoted it.

## What stays after something is deleted?

`GET /v1/audit-log` reads a separate log that doesn't depend on the app or key
still being there. Use it when you must show what happened to something that is
gone. It needs a signed-in session with two-factor authentication or a key
with `apps:read`, and it only returns your own account's rows. An id from
another account gets the same `404` as an id that never existed.

The `/v1/audit-events` endpoint is the live list that `gregale audit list`
reads.

## Can I log every request to my app?

Yes, if you turn it on. `GET /v1/apps/{slug}/audit/requests` returns one record
for each finished request, with the verified API consumer and the source
address. It keeps 30 days, and one query covers up to 31 days.

Think about privacy first. A path such as `/users/ada@example.com` can hold
personal data, and it would be stored. It is a bounded list, not an archive for
a regulator.

## How do I find secrets that nobody has changed?

That is a different command with a similar name. `gregale env audit` doesn't
list events. It shows how old your secret values are, without printing them:

```sh
gregale env audit --older-than 90d --fail-on-stale
```

Run it in CI to get a failing job when a secret is older than your limit.

## From "who did it" to "put it back"

1. **Find it.** `gregale mcp connection activity CONNECTION_ID`.
2. **Undo it.** `gregale mcp connection undo CONNECTION_ID --plan` shows what
   can go back, and changes nothing. [What undo covers](/articles/undo-ai-agent-changes).
3. **Ask next time.** Add `--approvals delete,production` to the agent's key, so
   a person sees the change first. [How approvals work](/articles/ai-agent-production-approval).
4. **Stop it for now.** Revoke the key, or
   [freeze releases](/articles/deploy-freezes-release-approvals-schedules).

## What we tested

On December 23, 2026 we gave a test agent its own key and let it work on a
small app. Then we compared the logs:

- The agent's log had its writes, each with the reason it gave.
- The requests that waited for approval weren't in it. They were listed under
  `status`, with their review links.
- When we approved one, the account's audit log got an `agent.approval.approved`
  event with the request, the agent's key and the approval id. The agent's log
  then showed the same id next to the change.
- The account's audit log had the cron, the freeze we created and lifted, the
  scheduled release and the two apps we deleted. The deletions named the key.

We didn't test `/v1/audit-log` or the per-request log in this run. Those parts
come from our
[API description](https://gregale.dev/openapi.yaml).

## How the options compare

| Platform    | Log of changes                                                               | Plan and how long                                                |
| ----------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| **GitHub**  | Organization audit log, for owners                                           | Last 180 days                                                    |
| **Heroku**  | `heroku releases` shows who made each release                                | Not a full log of settings and access                            |
| **Railway** | Audit logs for workspace admins                                              | 48 hours on Free and Hobby, 30 days on Pro, 18 months Enterprise |
| **Render**  | Workspace audit logs                                                         | Pro and higher, at least 90 days                                 |
| **Vercel**  | Activity log on all plans; audit log for owners                              | Audit log on Enterprise; export covers 90 days                   |
| **Gregale** | Agent activity log, account audit log and a log that outlives deleted things | All plans. Agent activity 7 days, account audit log 90 days      |

Checked on December 23, 2026 in each vendor's documentation. On every platform
the log can only name what signed in. A shared token makes all of them less
useful.

## Check it yourself

1. Create a test key with `--agent`, and use it to add a cron job with
   `--agent-reason "audit test"`.
2. Run `gregale mcp connection activity CONNECTION_ID`. The reason should be
   there.
3. Run `gregale audit list --since 10m` and compare.
4. Revoke the key. Then look for `key.revoked`.

## Sources

[Read your account's audit log](/docs/audit-log),
[See what your coding agents did](/docs/agent-activity),
[CLI command tree](/docs/cli-command-tree),
[GitHub audit log](https://docs.github.com/en/organizations/keeping-your-organization-secure/managing-security-settings-for-your-organization/reviewing-the-audit-log-for-your-organization),
[Heroku releases](https://devcenter.heroku.com/articles/releases),
[Railway audit logs](https://docs.railway.com/enterprise/audit-logs),
[Render audit logs](https://render.com/docs/audit-logs),
[Vercel audit log](https://vercel.com/docs/audit-log) and [activity log](https://vercel.com/docs/activity-log).

## Related

- [Teams, roles and the audit log on Gregale](/features/teams)
- [Require human approval before an AI agent changes production](/articles/ai-agent-production-approval)
- [Undo what an AI agent changed](/articles/undo-ai-agent-changes)
- [Deploy freezes, release approvals and schedules](/articles/deploy-freezes-release-approvals-schedules)
- [Give a coding agent its own API key](/docs/agent-api-key)
