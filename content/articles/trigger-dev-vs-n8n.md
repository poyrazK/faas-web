**Pick Trigger.dev when the automation is part of your product and developers
own it. It runs versioned code, and a run that has started keeps its version
when you deploy. Pick n8n when people who don't write code must build and change
the flow, or when most of the work is connecting apps that n8n already knows.
100,000 short runs a month cost about $10 on Trigger.dev. n8n Cloud sells them
only as a custom plan.**

| Webhook, slow API call, retry         | Trigger.dev                   | n8n                                          |
| ------------------------------------- | ----------------------------- | -------------------------------------------- |
| The flow is                           | TypeScript in your repository | A visual flow in n8n's database              |
| Retry a failed call                   | Retry settings on the task    | "Retry On Fail" on the node                  |
| You deploy during a run               | The run keeps its version     | You publish a new version of the flow        |
| Undo a bad change                     | Promote the previous version  | Restore a version: 24 hours, 5 days on Pro   |
| Review and tests before release       | Your pull requests            | Git and environments need Business or higher |
| 10,000 runs a month                   | $10, usage included           | 50 euros (Pro)                               |
| 100,000 runs a month                  | $10, usage included           | Custom plan, or host it yourself             |
| May customers use it inside your app? | Yes, Apache 2.0               | Your own internal use only, without a deal   |

## What we compared

Prices and documentation from 22 December 2026. The workload is one customer
event: a webhook arrives, the flow calls an API that takes 2 seconds, retries
when it fails, and saves the result.

We ran this in **n8n 2.50.18** in queue mode on a laptop, with 60 orders and an
API that sometimes failed. n8n 3 is out and needs Docker, which we didn't have,
so check the results on the version you use. We did **not** run Trigger.dev.
What we say about it comes from its docs.

## Why the owner decides it

### Code versions and flow versions

A Trigger.dev deploy creates a version. Each run is locked to the version it
started with, and tasks it waits for use the same one. If a release is bad, you
promote the earlier version, and new runs use that. A replay uses the latest
version, so a customer's failed run can be repeated with the fixed code.

In n8n, the flow is a record that people edit. You can publish and restore
versions, but the Community and Starter editions keep only the last 24 hours.
Cloud Pro keeps five days, and Enterprise keeps all. On a failed run, n8n asks
whether to retry with the original flow or the saved one. That's handy for one
run, and slow for 300.

For a flow that touches customers, export it to Git yourself after each change,
or pay for a plan with Git.

### Retries work in both, crashes less so in n8n

n8n's node retry did its job: with three tries, two failures followed by a
success finished the run. Three failures ended it. When we killed a worker
during the API call, the run was marked **crashed**, and n8n didn't start it
again. The API had done its work, and the next node never ran.

Trigger.dev's retries cover a failed attempt too: the task starts again from the
top. Break long tasks into smaller ones, or a retry repeats the finished calls.

With both, pass the event ID as an idempotency key to the slow API.

### Waiting and limits

Trigger.dev doesn't bill waits longer than 5 seconds. You can have 20 runs at
once on Free, 50 on Hobby and 200 on Pro. n8n Cloud allows 5 at once on Starter
and up to 50 on Pro. A customer import that starts 500 flows waits in line on
either one.

## Price for each successful run

| Runs a month | Trigger.dev, 2 s of compute  | n8n Cloud                   | n8n on your own server            |
| ------------ | ---------------------------- | --------------------------- | --------------------------------- |
| 2,500        | $0.23, free credits cover it | 20 euros, or 0.8 cents each | About $31 a month, plus your time |
| 10,000       | $0.93, on the $10 plan       | 50 euros, or 0.5 cents each | Same server                       |
| 100,000      | $9.26, on the $10 plan       | Custom                      | Same server, perhaps a worker     |

The Trigger.dev figures use the small machine at $0.0000338 a second and
$0.000025 a run. Compute is billed while your task waits for the API's answer,
so a 60-second API call costs 22 times more for each run. If 2% of runs fail for
good, divide the bill by 98% of the runs.

n8n counts one execution, however many steps it has and however long it takes.
For slow, many-step flows at low volume, that is a good deal. The $31 is a
server with 2 GB for $25 and a small Postgres for $6 on Render.

Self-hosted Trigger.dev is possible, without warm starts, automatic scaling and
checkpoints.

## Which to pick

| Your automation                                 | Pick                                   |
| ----------------------------------------------- | -------------------------------------- |
| Runs for every customer signup or order         | Trigger.dev                            |
| Must pass code review and tests                 | Trigger.dev                            |
| Connects your CRM, Slack and a spreadsheet      | n8n                                    |
| Operations staff change it each week            | n8n                                    |
| Customers build their own flows in your product | Neither as is; ask n8n about embedding |
| A few hundred long flows a month                | n8n                                    |

Many teams use both: product events in code, office work in n8n.

## Verify it

Build your real flow in both. Start 100 runs, change the flow halfway and see
which version each run used. Then kill the worker during the API call, and count
the runs that finished without help.

## On Gregale

Gregale (we run it) fits when the automation is code that belongs to an app you
host there. Its code-first workflows have retries, waits and no fee per step.
They're a preview on Hobby and above, so Trigger.dev is the more proven choice
for background tasks today. There is no visual editor, so it doesn't replace
n8n.

Related: [Trigger.dev alternatives](/articles/trigger-dev-alternatives), [n8n
hosting compared](/articles/n8n-hosting-managed-vs-self-hosted) and [fix the
n8n Cloud webhook timeout](/articles/fix-n8n-cloud-webhook-timeout-524).

Sources: our n8n test; Trigger.dev on
[versions](https://trigger.dev/docs/versioning),
[deploys](https://trigger.dev/docs/deployment/overview),
[limits](https://trigger.dev/docs/limits),
[self-hosting](https://trigger.dev/docs/self-hosting/overview) and
[prices](https://trigger.dev/pricing); n8n on
[history](https://docs.n8n.io/build/manage-workflows/view-change-history),
[retries](https://docs.n8n.io/build/understand-workflows/understand-executions/view-all-executions), its
[license](https://docs.n8n.io/n8n-community-license) and
[prices](https://n8n.io/pricing/); [Render
prices](https://render.com/pricing). Checked 22 December 2026.
