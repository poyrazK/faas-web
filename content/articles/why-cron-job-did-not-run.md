**Start with the run history: `gregale cron runs CRON_ID`. No row means the time was skipped or the cron is off. A row that says `failed` or `timeout` names the reason. The hard one is a row that says `success` when nothing happened: the app answered, but the work behind the answer never ran.** We broke a cron in twelve ways on a live app to see what each one looks like.

| What you see                         | Most likely cause                                                        | Go to                                                                 |
| ------------------------------------ | ------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| No row at the expected time          | Cron off, wrong timezone, or the run before it was still going           | [No run at all](#no-run-at-all)                                       |
| `failed` with an HTTP status         | Wrong path, `GET` instead of `POST`, CSRF check, or an error in the code | [Twelve broken crons](#twelve-broken-crons-and-what-the-history-said) |
| `timeout`                            | The handler needed more than the time limit                              | [Timeouts](#a-timeout-doesnt-mean-the-work-stopped)                   |
| `success`, but no email, file or row | A redirect, or work that continued after the answer                      | [Success, but nothing happened](#success-but-nothing-happened)        |

## Twelve broken crons, and what the history said

We ran these on Gregale on December 29, 2026, most of them once a minute. A Gregale cron sends a `POST` to a path in your app.

| What we broke                                   | What `gregale cron runs` said                    | The fix                                                                  |
| ----------------------------------------------- | ------------------------------------------------ | ------------------------------------------------------------------------ |
| The path doesn't exist                          | `failed`, `application returned HTTP 404`        | Correct the path: `gregale cron update ID --path /jobs/nightly`          |
| The route only answers `GET`                    | `failed`, `HTTP 405`                             | Add `POST` to the route                                                  |
| The framework wants a CSRF token                | `failed`, `HTTP 403`                             | Exclude the job route from the CSRF check, and check the caller yourself |
| The code throws an error                        | `failed`, `HTTP 500`, with the start of the body | Read the app's log for that minute                                       |
| The handler takes 45 seconds                    | `timeout` after 30 s                             | Raise the limit, or split the work into smaller runs                     |
| The path answers 308 to add a slash             | **`success`**                                    | Use the final path, with the slash                                       |
| The path answers 302 to the login page          | **`success`**                                    | Let the job route through without a login, and check the caller          |
| The handler answers 202 and works on afterwards | **`success`** in 49 ms                           | Finish the work before you answer                                        |
| The run before it is still going                | One run every two minutes, no row for the others | Make the job shorter or the interval longer                              |
| The cron is disabled                            | No rows, and a manual run is refused             | `gregale cron update ID --enable`                                        |
| A schedule with six fields, or `@daily`         | Refused when you create it                       | Use five fields: `0 0 * * *`                                             |
| A date that never comes, `0 0 31 2 *`           | Refused: `never fires`                           | Correct the day or the month                                             |

## Success, but nothing happened

Three of the twelve looked healthy. This is the group that costs days, because no alert goes off.

**Redirects.** Many frameworks send `/jobs/report` to `/jobs/report/`, or send a visitor without a session to `/login`. A browser follows that. A cron doesn't: it got the 308 or the 302, wrote down `success`, and the job route was never called. Test the exact path with the same method, and look for a 3xx:

```bash
curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' -X POST https://my-api.gregale.app/jobs/report
```

**Work after the answer.** Our handler answered `202 Accepted` at once and then did 20 steps, one each second. The history said `success` after 49 ms. The app pauses about a second after its last request, so the work stopped too. Forty-four seconds later, 3 of the 20 steps were done. The rest crept forward only when another request woke the app. The same thing happens on every host that stops an app between requests. Finish the work first, then answer. If you can't, [tell the platform when the app may pause](/docs/scale-to-zero#paused-between-requests).

A good habit covers both: let the job write one row when it finishes, and set an alert on that row's age.

## A timeout doesn't mean the work stopped

A run may take 30 seconds unless you raise the app's request time limit. Our 45-second handler was recorded as `timeout` after 30 seconds, five times in a row. But the app's own log showed that every one of them finished, 47 to 60 seconds after its start. If you run it again after a timeout, the work may happen twice.

We raised the limit, and the next run was a `success` after 45 seconds, without a new deploy:

```bash
gregale app update my-api --request-timeout 120
```

How high you can go depends on your [plan](/docs/plans).

## No run at all

1. **Is it on, and when does it run next?** `gregale cron get ID` shows whether it is enabled, and `gregale cron next --app my-api` prints the next time in the cron's own timezone. The default timezone is UTC.
2. **Do you use a day of the month and a weekday together?** `0 9 1 * 1` doesn't mean "Monday the 1st". Cron runs it on every 1st and also on every Monday. Our preview showed January 1, 2027, a Friday.
3. **Is there a live release?** Without one the cron is suspended, and it starts again with the next deploy that succeeds.
4. **Was the run before it still going?** See below.

### Find the run that blocked an overlap

We scheduled a 90-second job once a minute in three ways:

| Setting                                     | What happened                         | Where you can see it                      |
| ------------------------------------------- | ------------------------------------- | ----------------------------------------- |
| Nothing                                     | A new run every minute, two at a time | `cron runs`                               |
| `--skip-if-running`                         | One run every two minutes             | Nowhere: the skipped minute has no row    |
| `--schedule-policy` with `"overlap":"skip"` | One run every two minutes             | `cron occurrences` says `skipped_overlap` |

So use the policy when you need to explain a gap later:

```bash
gregale cron create --app my-api --schedule '* * * * *' --path /jobs/sync \
  --schedule-policy '{"version":1,"overlap":"skip","missed_runs":"skip"}'
gregale cron occurrences "$CRON_ID" --limit 10
```

```text
scheduled-for         started-at            status           reason
2026-12-29T14:04:00Z  -                     skipped_overlap  an earlier invocation for this cron is still active
2026-12-29T14:03:00Z  2026-12-29T14:03:01Z  succeeded
```

For a cron without a policy, `cron occurrences` stays empty. That doesn't mean that nothing ran.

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

## Test a fix without waiting for the next run

`gregale cron run ID --wait` sends the same request now and waits for the result. It doesn't move the schedule. Treat it as a real run: if the job sends email or charges a card, it will. After a timeout, check the history before you try again.

To practice on an app you can throw away, [download the example](/examples/cron-run-history.zip) or get it [from GitHub](https://github.com/gregale-dev/cron-job-not-running). It makes a job fail with a 500, points the same cron at a route that works, and checks the second run.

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
| **Gregale**                | Run history records what the app returned. With a schedule policy, occurrence history also records every skipped time and why                                                                  |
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
