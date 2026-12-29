**When a provider goes down in the middle of a multi-step workflow, resume the failed runs. Don't
start them again. A resume keeps the steps that succeeded, so nobody is charged twice, and continues
at the one that failed.** On Gregale you can check first whether a run can continue, resume one run,
or recover a whole outage at a pace your provider can take. For schedules that were missed, you choose
between skipping them and running the newest one. We
[caused an outage on purpose](#an-outage-from-start-to-finish) to see each step.

## Why this goes wrong without a plan

An hour of downtime at a shipping provider leaves a few hundred orders paid but not shipped. Running
them again from the start charges the cards again. Editing the database by hand to skip the finished
steps works until somebody makes a mistake in row 214. And when the schedules come back, every missed
run may want to start at once.

## Inspect, verify safety, and resume failed workflow runs

Before mutating state, inspect any failed or dead workflow run and check exact recovery eligibility and reopened steps:

```sh
gregale workflow diagnose 00000000-0000-4000-8000-000000000001
gregale workflow resume 00000000-0000-4000-8000-000000000001 \
  --expected-resume-count 0 --idempotency-key invoice-batch-resume-1
```

Use the count that `diagnose` prints. If somebody else resumed the run in the meantime, yours is
refused.

- **Preserves completed work:** Successful steps keep their stored results and batch progress resumes at the failed item, up to `16` resumptions per run, pinned to the original handler deployment rather than new unreviewed code.
- **Safety fences before execution:** Compare-and-swap generation fencing (`expected_resume_count`) stops duplicate concurrent continuations, while typed diagnostic blockers (such as `unsafe_mutation`, `pinned_deployment_unavailable`, or `active_run_quota`) refuse resuming mutations without declared provider idempotency.

## An outage from start to finish

On December 29, 2026 we ran a workflow with four steps: reserve the stock, charge the card, ship,
send the receipt. Then we made the shipping provider answer 503 and placed five orders.

| What we did                                           | What happened                                                               |
| ----------------------------------------------------- | --------------------------------------------------------------------------- |
| Five orders while shipping was down                   | All five runs stopped at "ship" within 6 seconds, after 2 attempts each     |
| Asked `diagnose` about one of them                    | Can be resumed; would run "ship" again and keep "reserve" and "charge"      |
| Resumed it while the provider was still down          | It stopped at "ship" again. Nothing else ran                                |
| Sent the same resume a second time                    | Refused: "Workflow resume conflict"                                         |
| Brought the provider back and recovered four together | All four finished within 2 seconds                                          |
| Counted the calls for the first order                 | "ship" 4 times with 503, then once with 200. **"charge" exactly once**      |
| Deployed new code, then resumed the fifth run         | It finished **on the old code**, while visitors already got the new version |

The recovery took two commands. The first lists the stopped runs with their counts, the second
resumes the ones you name:

```sh
gregale workflow stored recovery-preview --app shop --name ship-order --from ... --until ...
gregale workflow stored recover --app shop --name ship-order \
  --run RUN_1:0 --run RUN_2:0 --run RUN_3:1 --idempotency-key outage-1
```

Two lessons from it:

- **A resume repairs an outage, not a bug.** A run stays on the code it started with. If your own
  step was wrong, deploy the fix and start a new run.
- **Every attempt at a step carries the same idempotency key.** All five calls to "ship" for that
  order had one key. Pass it on to your provider, and an order that was accepted just before the
  connection broke isn't shipped twice.

## Recover missed schedules and batch outages under rate limits

Avoid both lost nightly jobs and post-outage stampedes with bounded schedule catch-up and rate-limited server recovery jobs:

```yaml
trigger:
  type: schedule
  schedule: '0 7 * * *'
  timezone: Europe/Istanbul
  catch_up: latest # skip (default) or run only the newest missed fire
  catch_up_window: 2h # 1m to 24h (default 1h)
```

For large outages across many workflows or retained events, preview candidates and launch a durable server-managed recovery job that continues even after your terminal disconnects:

```sh
gregale workflow stored recovery-preview --app billing --name paid-invoice \
  --from 2026-10-01T00:00:00Z --until 2026-10-02T00:00:00Z
gregale workflow stored recover --app billing --name paid-invoice \
  --run RUN_UUID:2 --idempotency-key outage-batch-1 --plan-out recovery.json
gregale workflow stored recovery create --plan recovery.json --rate 2 --reason "incident recovery"
```

- **Pause, throttle, and retry failed recoveries:** Operators can `pause`, `resume`, `update --rate`, or `cancel` running recovery batches (`24`-hour execution window, `30`-day retention) and subscribe to `event_recovery.execution_finished`, `stored_workflow_failures`, and `stored_workflow_backlog` alerts on Hobby and higher plans.
- **Individual skipped schedule replay:** Preview and replay up to `20` missed occurrences explicitly via `gregale workflow schedule replay --app reports --occurrence-id ...`.

## Stop a slow run from overlapping the next one

A nightly job that takes longer than planned meets its own next start. With `overlap: skip`, the default, the
scheduler doesn't start a second run. It writes down `skipped_overlap` instead:

```yaml
workflows:
  - name: nightly_digest
    trigger:
      type: schedule
      schedule: '0 2 * * *'
      timezone: Europe/Istanbul
      overlap: skip
    code:
      run: nightly_digest
      timeout: 60s
      retry:
        max_attempts: 3
        backoff: exponential
```

We tested it on December 6, 2026 with a start every 5 minutes and a run that took 6:

```text
SCHEDULED FOR         WORKFLOW        STATUS           RUN
2026-12-06T14:00:00Z  nightly_digest  started          94c7a5ce-489d-41ed-a9f6-c15f7e6ec1f0
2026-12-06T13:55:00Z  nightly_digest  skipped_overlap
2026-12-06T13:50:00Z  nightly_digest  started          bcb0f9db-f188-4837-84c3-43736c20841e
```

To run the skipped one later, take its ID from the history and try it first with `--dry-run`:

```bash
gregale workflow schedule history --app APP
gregale workflow schedule replay --app APP --occurrence-id OCCURRENCE_ID --dry-run
gregale workflow schedule replay --app APP --occurrence-id OCCURRENCE_ID
```

While another run is going, the dry run answers `overlap_active`. Ours went through after that run had finished.
A replay uses the current workflow and counts toward your quota. A run that you started by hand also makes the
next scheduled one skip.

## How other platforms compare

| Platform                 | Resuming a failed workflow and catching up missed schedules                                                                                                                                                                                                                           |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Gregale**              | `gregale workflow resume` keeps completed steps and continues at the failed item on the original deployment; a schedule can catch up its newest missed fire within a 1-minute to 24-hour window (skipping is the default), and up to 20 missed occurrences can be replayed explicitly |
| **Temporal**             | A Reset ends a run and starts a new one that continues from a chosen point in its event history; a Schedule's catchup window (one year by default) decides how late a missed action still runs, and Backfill runs skipped ones on purpose                                             |
| **AWS Step Functions**   | Redrive restarts a failed, aborted or timed-out Standard Workflow execution from the step that didn't succeed, with the same input, within 14 days                                                                                                                                    |
| **Cloudflare Workflows** | Steps retry 5 times with exponential backoff by default; `restart()` runs an instance again from the beginning or from a specific step, and each cron match in `schedules` starts a new instance                                                                                      |
| **Vercel**               | Workflows retry failed steps and resume across crashes and deployments; Schedules, in beta, skip a run they can't deliver before its occurrence expires                                                                                                                               |

Checked against each vendor's public documentation on December 6, 2026:
[Temporal Schedules](https://docs.temporal.io/schedule),
[Temporal Reset](https://docs.temporal.io/workflow-execution/event),
[Step Functions redrive](https://docs.aws.amazon.com/step-functions/latest/dg/redrive-executions.html),
[Cloudflare Workflows API](https://developers.cloudflare.com/workflows/build/workers-api/),
[Cloudflare Workflows retries](https://developers.cloudflare.com/workflows/build/sleeping-and-retrying/),
[Cloudflare Workflows triggers](https://developers.cloudflare.com/workflows/build/trigger-workflows/),
[Vercel Workflows](https://vercel.com/docs/workflow),
[Vercel Schedules concepts](https://vercel.com/docs/schedules/concepts).

## Tradeoffs and preview status

Stored workflow execution and recovery workflows are currently preview capabilities on Hobby, Pro, and Scale plans, and recovery preserves original inputs and workflow definitions—so if a run failed due to a bug in the workflow definition itself, fix the definition and start a new run rather than resuming the broken snapshot.

See [Recover stored workflow runs](/docs/stored-workflows-recovery), [Build stored workflows in Gregale](/docs/stored-workflows), [Event-driven workloads](/docs/event-driven), [Write durable workflows that sleep for months without a running VM](/articles/durable-code-workflows-scale-to-zero), and [Gregale pricing](/pricing).
