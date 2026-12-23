**A deploy freeze stops new production releases for a set time and refuses
them with a reason. A release approval lets a release start, then holds it
until a person says yes. A schedule builds the release now and starts it
later.** Use a freeze for "nobody ships on Friday night", an approval for
"someone else must look first", and a schedule for "ship at 02:00 without
staying up".

| You want                               | Use              | On Gregale (we make it)                                                  |
| -------------------------------------- | ---------------- | ------------------------------------------------------------------------ |
| No releases during a sale or a holiday | A freeze         | `gregale release freeze create --for 72h`                                |
| No releases every weekend              | A weekly freeze  | `gregale release freeze create --weekly fri --at 16:00`                  |
| Time to think after a failed release   | A cooldown       | `gregale release freeze create --after-rollback 1h`                      |
| A second person looks at every release | Release approval | `gregale release approval require --approvals 1`                         |
| Release at a quiet hour                | A schedule       | `gregale deploy --at 02:00`                                              |
| An AI agent asks before it deploys     | Agent approval   | [A key with approval categories](/articles/ai-agent-production-approval) |

A rule in a team chat isn't enough. A CI job, a merge or a coding agent
doesn't read the chat. The check has to be where the deploy happens.

## How do I freeze deploys?

```sh
# This app, for two hours, starting now
gregale release freeze create --app my-api --for 2h --reason "incident 4711"

# All your personal apps, Friday 16:00 to Monday 08:00, Istanbul time
gregale release freeze create --all-apps --weekly fri --at 16:00 --for 64h \
  --tz Europe/Istanbul --reason "no weekend releases"

# Every app of the organization, for three days
gregale release freeze create --org acme --for 72h --reason "holiday freeze"
```

Anyone who deploys during the freeze gets `release_frozen` with your reason,
who created it and when it ends. That is true for the CLI, the API, GitHub
pushes and promotions into `production`.

A freeze doesn't block what you need in an incident: rollbacks, rollouts that
already started, previews, other environments, and changes to variables and
secrets.

### How do I ship a fix during a freeze?

Give a reason, and the deploy goes through:

```sh
gregale deploy --override-freeze "hotfix for incident 4711"
```

The override is written to the audit log. A key that can only deploy can't use
it, so a CI job or an agent with `deploy:write` can't talk its way past the
freeze. In an organization, only an owner, an admin or the person who created
the window can.

### Can I freeze an app after a rollback?

Yes. When Gregale rolls a release back on its own, this stops the next deploy
for an hour, so nobody pushes the same bug again in a hurry:

```sh
gregale release freeze create --app my-api --after-rollback 1h \
  --reason "settle after automatic rollbacks"
```

## How do I require approval for a release?

```sh
# Two owners or admins other than the deployer
gregale release approval require --app my-api --approvals 2 --notify releases

# One person, developers included, within four hours
gregale release approval require --app my-api --approvals 1 --approvers developer \
  --timeout 4h --notify releases
```

`--notify` names a Slack or email channel, so the approvers hear about it.

**Know where it waits.** The release starts as usual and waits at its first
canary stage, so a small part of your users can already see it. A release with
a migration waits earlier, before the migration runs. If nobody may see the
change before review, put the check before the deploy job, as in
[human approval for production](/articles/ai-agent-production-approval).

**Only a signed-in person can approve.** An API key, a CI job or the CLI's
own login gets `403 release_approval_session_required`. Anyone allowed to
manage the release can reject it from the CLI, because stopping needs no
second person. After 24 hours without an answer, the release is stopped and
the old version takes its traffic back.

## How do I release at a quiet hour?

```sh
gregale deploy --at 02:00 --release-notify releases
gregale release schedule list
gregale release schedule set v44 --app my-api --at +30m
gregale release schedule cancel v44 --app my-api
```

The build and the checks run now, while you're still at your desk. The new
version then waits with no traffic. Just before the start, Gregale checks
again for a freeze, a missing approval or a newer release.

A schedule doesn't get you around a freeze. A freeze that is active now also
refuses a deploy that is planned for later.

## What about an AI coding agent?

Use both kinds of check. The freeze says "nobody, now". The agent's own
approval says "this one change, only if a person agrees".

- An agent with a project key can read the freeze with
  `gregale release freeze status --app my-api`, so it can tell you why it
  stopped.
- It can't quietly lift the freeze or skip it. In our test, both
  `release freeze lift` and a deploy with `--override-freeze` stopped and asked
  a person first. Without an admin credential, both are refused anyway.
- Tell it in `AGENTS.md` to stop on `release_frozen` and not to add
  `--override-freeze`. [What to write there](/articles/write-deploy-rules-in-agents-md).

## What we tested

On December 23, 2026 we ran freezes and a schedule on two small test apps:

- **Freeze.** We froze one app for 20 minutes with the reason "checkout sale
  today". Our own deploy, from the account owner's login, was refused with
  "Production releases are frozen", the reason and the end time. It exited with
  code 5, and the app still answered with version 1.
- **Agent key.** An agent key limited to the project, with approvals for
  deletes and production, could read the freeze and its reason. Lifting it and
  overriding it both returned a review link, and nothing changed.
- **Lift.** `gregale release freeze lift` ended it at once.
- **Schedule.** We deployed version 2 with `--at +3m`. It was built within 40
  seconds and waited, and every request still got version 1. At the planned
  minute it started, with 1% of the traffic, and had all of it four minutes
  later.

We didn't test release approvals, weekly freezes, `--after-rollback` or an
organization freeze in this run. Those parts come from
[our documentation](/docs/release-controls).

## How the options compare

| Tool                 | Freeze window                                                                                               | Approval                                     |
| -------------------- | ----------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| **GitHub Actions**   | No calendar in its environments page. A wait timer delays a job by up to 30 days                            | Required reviewers on an environment         |
| **GitLab**           | You set periods, and jobs get `CI_DEPLOY_FREEZE`. The job must check it; the period doesn't block by itself | Deployment approvals on Premium and Ultimate |
| **AWS CodePipeline** | A `DeploymentWindow` rule sets when a stage may run, as a cron expression                                   | A manual approval action                     |
| **Vercel**           | None in the pages we read. You can stop automatic promotion and promote by hand                             | None in the pages we read                    |
| **Gregale**          | One time, weekly or after a rollback; enforced for every way to release                                     | Per release, by one or more signed-in people |

Checked on December 23, 2026. If all your releases already go through one
GitLab or AWS pipeline, use the window there. A freeze on the host matters
when there is more than one way to deploy.

## Limits

- Release approvals work for apps that answer requests, in production. A
  worker or a job has no canary stage to wait in.
- With approvals on, a release that skips the canary
  (`--rollout immediate`) is refused.
- The first production release of an app has nothing to wait behind.
- During a security incident Gregale itself can pause new releases
  (`503 platform_release_paused`). Running apps and rollbacks keep working.

## Check it yourself

1. Freeze a test app for 10 minutes: `gregale release freeze create --app my-test --for 10m --reason test`.
2. Deploy it. Expect a refusal with your reason, and the old version still live.
3. Lift the freeze with the id from `gregale release freeze list`, and deploy again.

## Sources

[Release approvals, freezes and schedules](/docs/release-controls),
[GitHub deployments and environments](https://docs.github.com/en/actions/reference/deployments-and-environments),
[GitLab deploy freeze](https://docs.gitlab.com/user/project/releases/#prevent-unintentional-releases-by-setting-a-deploy-freeze),
[GitLab deployment approvals](https://docs.gitlab.com/ci/environments/deployment_approvals/),
[CodePipeline DeploymentWindow rule](https://docs.aws.amazon.com/codepipeline/latest/userguide/rule-reference-DeploymentWindow.html),
[Vercel promotion](https://vercel.com/docs/deployments/promoting-a-deployment).

## Related

- [Require human approval before an AI agent changes production](/articles/ai-agent-production-approval)
- [Canary deploys that roll back a bad release automatically](/articles/canary-deploys)
- [See who changed production: a person, a key or an agent](/articles/immutable-paas-audit-log-ai-coding-agents)
- [Undo what an AI agent changed](/articles/undo-ai-agent-changes)
- [Rollouts](/docs/rollouts)
