**If your cron job did not run on Gregale, check its scheduled occurrences before checking application logs.** A scheduled occurrence says what the scheduler decided about a particular time. Run history says what happened to an execution that started. An overlap skip is not a failed app request, and a failed request is not proof that the schedule was missed.

| What you see                                                   | Where to look                                         | What to do next                                                                                                             |
| -------------------------------------------------------------- | ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| No execution at the expected time                              | `gregale cron get`, then `gregale cron occurrences`   | Check the expression, timezone, whether the cron is enabled, and any recorded skip or hold.                                 |
| A scheduled time was skipped while the previous run was active | `gregale cron occurrences`                            | Check how long the earlier work takes. Raise the interval or keep skipping overlapping work if running twice is unsafe.     |
| An execution reports an HTTP error or timeout                  | `gregale cron runs`                                   | Check the handler for the configured path and inspect the app logs. Gregale sends `POST`, not `GET`.                        |
| The handler works now, but a scheduled run is still missing    | `gregale cron run ID --wait` for a safe one-off check | A manual run doesn't move the schedule or prove an earlier occurrence ran. Use a domain-specific backfill for missing work. |

## Check the schedule before retrying the job

Start with the exact cron ID so you don't inspect a different schedule for the same app.

```bash
gregale cron list --app my-api
gregale cron get "$CRON_ID"
gregale cron occurrences "$CRON_ID" --limit 10
gregale cron runs "$CRON_ID"
```

Look at the timestamps in the schedule's timezone. Use occurrence history for the scheduler's decision, run history for the outcome, and the invocation ID to connect an execution to your own logs. Don't expect a skipped time to produce an app log entry. After downtime, Gregale can run the latest missed occurrence instead of replaying the entire backlog. Check the schedule policy and decide whether your application needs to backfill the missing work.

## Find the run that blocked an overlap

The example also schedules an 85-second command once a minute with `--skip-if-running`. Command crons require app Tasks in the workspace. Let the first occurrence start, then look at the decision for the next minute:

```bash
gregale cron occurrences "$COMMAND_CRON_ID" --limit 10
```

A `skipped_overlap` row explains why the scheduled time did not start another task. Its `blocking_occurrence_id` points to the earlier occurrence. Inspect that occurrence for the task ID. The script checks that the skipped row has no app-task ID, then disables the temporary command schedule. A failed app execution looks different: it has a run with an outcome and an error, as in the HTTP example below.

## The cron runs, but the app answers 404

This happens after a rollback. Gregale rolls back the code, not the cron, so a
schedule can still call a route that only the newer release had. `gregale cron runs
CRON_ID` then shows `application returned HTTP 404`.

If the older release has a route that does the same work, point the same cron at it:

```bash
gregale cron update "$CRON_ID" --path /jobs/v1
gregale cron occurrences "$CRON_ID"
```

Wait for the next scheduled time and check that it completes. If the older release
can't do the work, pause the cron. A retry doesn't help, because the route is still
missing. You can replay the case with [this drill](/examples/cron-rollback-404.zip): one
app, two releases and one cron.

## Make a job fail, then verify the fix

[Download the stateless Python starter](/examples/cron-run-history.zip). The same files are on GitHub as [gregale-dev/cron-job-not-running](https://github.com/gregale-dev/cron-job-not-running). It has no database, credentials, or external dependencies at runtime. Use the [Gregale CLI](/docs/install), Bash, `jq`, `curl`, and `openssl`. Export a test-workspace `GREGALE_TOKEN` that can create, deploy, inspect, and delete a disposable app and its schedules. From the extracted folder:

```bash
bash run-demo.sh
```

The script creates a new private app with a randomized name, deploys the starter, and creates a cron pointed at `POST /jobs/fail`. The route deliberately returns HTTP 500 only for cron invocations. A manual run with `--wait` reports the failure; `cron runs` records what the app returned. The script then points the same cron to `/jobs/ok` and verifies that a second manual run succeeds. The job isn't made safe by retrying: the same request now goes to a healthy handler.

A manual run is useful for testing a fix, but treat it as a real invocation. A timed-out CLI wait does not tell you the job never ran. Check run history before retrying a job that emails customers, imports data, or charges a card. Give the job a durable business key for the period or batch it processes so that backfills don't repeat work.

## Retry only what can succeed

An outage may clear, but a broken record stays broken. A handler can tell the scheduler
which one it was. Return `X-Gregale-Outcome-Code: upstream_unavailable` or
`X-Gregale-Outcome-Code: invalid_record`, and give the cron rules for both in
`failure-rules.json`:

```json
{
  "version": 1,
  "rules": [
    { "outcome_codes": ["upstream_unavailable"], "action": "retry" },
    { "outcome_codes": ["invalid_record"], "action": "fail_partition" }
  ],
  "unmatched_failure": "fail_partition",
  "uncertain_outcome": "hold"
}
```

```bash
gregale cron create --app my-importer --schedule '0 2 * * *' --timezone UTC \
  --path /imports/nightly \
  --schedule-policy '{"version":1,"overlap":"skip","missed_runs":"skip"}' \
  --failure-rules "$(cat failure-rules.json)"
```

A retry keeps the same invocation ID, so count attempts there and not the rows in the
history. If a write may have gone through before the reply was lost, check it before you
repeat it. [Download the example](/examples/cron-outcome-retry.zip) to see both outcomes.
When every try has failed, [find the failed work and run it again](/features/failed-work).

## How other platforms compare

| Platform                   | Overlaps, skipped runs and run history                                                                                                                                                         |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Gregale**                | Occurrence history records the scheduler's decision for each scheduled time, including `skipped_overlap` with the blocking occurrence; run history records what the app returned               |
| **Render**                 | At most one run of a cron job is active: the next scheduled run waits for it, an active run is stopped after 12 hours, and the Runs page keeps history and logs per run                        |
| **Railway**                | The next run is skipped while the previous execution is still `Active`; runs must be at least 5 minutes apart and can start a few minutes late                                                 |
| **Vercel**                 | Cron Jobs can start a second run while the first is still going and don't retry a failed one; Schedules, in beta, add per-schedule history and skip a run they can't deliver before it expires |
| **Heroku**                 | Scheduler may rarely skip a job or run it twice; each run appears in the logs as a `scheduler.X` dyno                                                                                          |
| **Google Cloud Scheduler** | Retry attempts default to 0, so a failed attempt waits for the next scheduled time; retries that run past the next time can cause it to be skipped                                             |

Checked against each vendor's public documentation on December 6, 2026:
[Render cron jobs](https://render.com/docs/cronjobs),
[Railway cron jobs](https://docs.railway.com/reference/cron-jobs),
[Vercel: managing cron jobs](https://vercel.com/docs/cron-jobs/manage-cron-jobs),
[Vercel Schedules concepts](https://vercel.com/docs/schedules/concepts),
[Heroku Scheduler](https://devcenter.heroku.com/articles/scheduler),
[Cloud Scheduler: retry jobs](https://cloud.google.com/scheduler/docs/configuring/retry-jobs).

## Monitor what's missing, not just what's failing

A failure alert catches executions that return errors. A [missed-cron alert](/articles/alert-when-cron-job-stops-running) tells you when scheduled times pass without a success, including times when there is no new execution error. Pair them for jobs where missing output is as serious as a failed run.

For limits by plan and what a run history looks like, see [scheduled tasks on Gregale](/features/scheduled-tasks). Also see [schedule policies and run history](/docs/crons#history-and-alerts), [alert configuration](/docs/alerts#missed-cron-runs), and [hosting scheduled jobs](/articles/run-script-on-schedule-cron-hosting-compared).
