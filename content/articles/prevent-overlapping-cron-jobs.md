Your five-minute job took seven minutes. Should the next run start anyway? On Gregale, choose `overlap: "skip"` to let the active run finish and skip the next scheduled occurrence. Then check occurrence history: a skipped tick should be recorded as `skipped_overlap`, not silently disappear.

| Policy    | What to choose it for                                                                                                 |
| --------- | --------------------------------------------------------------------------------------------------------------------- |
| `skip`    | The job can pick up fresh work next time and shouldn't run in parallel with itself.                                   |
| `allow`   | Runs process independent work and can overlap safely.                                                                 |
| `replace` | A newer run makes the older one obsolete. Stopping the older run does not undo any side effects it already committed. |

Use `skip` for a poller that can catch up from its saved cursor, not a job that must process each scheduled tick. If every unit of work must run, put the work in a durable queue or store a checkpoint. This policy controls scheduled occurrences of **one cron**. It isn't a lock across separate crons, worker replicas, manual triggers, or other apps. It doesn't give your handler exactly-once writes.

## Make Gregale skip an overlapping scheduled run

This example uses a [command cron](/docs/crons#command-crons-preview) because the run needs to exceed the one-minute demo interval. Command crons are in preview and need app tasks. Check `gregale feature list` and use an isolated test workspace. A short HTTP cron is a different test: don't assume it can stay open across a minute.

[Download and extract the starter](/examples/prevent-overlapping-cron-jobs.zip). Use Bash, curl, jq, OpenSSL, Python 3 and the Gregale CLI. With a test-workspace credential in `FAAS_TOKEN`, create a fresh internal app and deploy its tiny container. The helper refuses to reuse an existing app.

```bash
set -euo pipefail
export GREGALE_TOKEN="$FAAS_TOKEN"
export GREGALE_API_URL=https://api.gregale.dev FAAS_API=https://api.gregale.dev
APP="demo-cron-overlap-$(openssl rand -hex 8)"
APP_ID="$(bash create-app.sh "$APP")"
g() { gregale --non-interactive --json "$@"; }
DEPLOYMENT="$(g deploy --name "$APP" --source=worktree --no-wait --yes |
  jq -er --arg app "$APP_ID" 'select(.app_id == $app) | .id')"
g release wait "$DEPLOYMENT" --app "$APP" --timeout 5m |
  jq -e --arg id "$DEPLOYMENT" '.id == $id and .status == "live"'
g app get "$APP" |
  jq -e --arg app "$APP_ID" '.id == $app and .visibility == "internal"'
```

Once the deployment is live, use a one-minute schedule and a command that runs for 75 seconds. The 110-second command timeout bounds the rehearsal. The missed-run policy here is separate from overlap: it considers the latest eligible missed tick rather than replaying all missed ticks.

```bash
CRON_ID="$(
  g cron create --app "$APP" \
    --schedule '* * * * *' --timezone UTC --shell \
    --command 'sleep 75; printf "overlap-drill-finished\n"' \
    --timeout-seconds 110 \
    --schedule-policy '{"version":1,"overlap":"skip","missed_runs":"coalesce_latest"}' |
    jq -er --arg app "$APP_ID" 'select(.app_id == $app and .kind == "command"
      and .schedule_policy.overlap == "skip") | .id'
)"
```

Use nominal schedule times, not the time you happened to poll. Do not use `cron run` for this test: that starts a manual run instead of observing what the schedule decided.

```bash
g cron occurrences "$CRON_ID" --limit 20 > occurrences.json
if ! python3 verify-occurrences.py occurrences.json; then
  printf '%s\n' 'No complete proof yet. Check the same cron again.'
fi
```

The checker looks for three consecutive one-minute ticks: a successful run that was still active at the next tick, a skipped tick naming that run as its blocker with no task of its own, and a successful later run with a different task ID. Wait for the third tick to finish and re-read the same cron if you checked too early. A missed deadline or a coalesced tick is not proof of overlap protection.

Before cleanup, verify the cron still belongs to the disposable app. Disable and delete that exact cron when done, then remove only the app you created. Disabling a cron stops future ticks, not a command already running. Wait for any active test command to finish before removing the app.

```bash
g cron get "$CRON_ID" |
  jq -e --arg cron "$CRON_ID" --arg app "$APP_ID" '.id == $cron and .app_id == $app'
g cron update "$CRON_ID" --disable
# Check cron runs and wait for any active test command before continuing.
g cron runs "$CRON_ID"
```

Then run `gregale cron delete "$CRON_ID" --yes`. Recheck that `gregale app get "$APP"` still returns your exact `APP_ID` before running `gregale app delete "$APP" --yes`.

## What we verified on Gregale

We deployed the starter's container files to a disposable internal app and ran one command cron on the one-minute UTC schedule. The 14:28 tick finished successfully, after the 14:29 tick was recorded as `skipped_overlap`. That skipped tick named the 14:28 occurrence as its blocker and had no task of its own. The 14:30 tick created a different task and finished successfully. The downloadable checker passed against the hosted occurrence records.

This was a test of one command cron's `skip` policy. We did not test `allow`, `replace`, manual runs, or scheduler downtime.

## What this does not guarantee

A retry, manual trigger or second scheduler can still reach your app. Make writes idempotent using the identity of the work, such as the import window or source record ID. Overlap, missed runs and start deadlines are separate choices in the [scheduling policy](/docs/crons#advanced-scheduling). Use [cron run diagnostics](/articles/why-cron-job-did-not-run) when you need to tell a skip from a delivery failure.
