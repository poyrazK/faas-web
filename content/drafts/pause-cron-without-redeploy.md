# Pause a cron job without redeploying your app

> **Draft. Not for publication.** The commands below are documented behavior. Publish only after the exact pause and resume drill passes on Gregale.

Disable the schedule, not the app. On Gregale, run `gregale cron update CRON_ID --disable` to pause an HTTP cron. An active request can finish, but queued runs that have not started are cancelled when they come due. Re-enable the same cron when you are ready. It starts from the next scheduled time, rather than immediately replaying the times you missed. There is no new deployment.

Use this during a maintenance window when a reconciliation or report should stop making new requests, but the serving app and its current release should stay put.

## Check the cron, then disable it

Pick the existing rule by app and verify its ID, schedule, timezone and target path. An app can have more than one cron.

```sh
gregale cron list --app my-api
gregale cron get CRON_ID
gregale release traffic status my-api
gregale cron update CRON_ID --disable
gregale cron get CRON_ID
```

Check that `enabled` is false. This does not stop a handler that has already started. If your maintenance requires **no** more writes, wait for any current run to finish before starting it. A disabled rule still counts toward your plan's cron limit. If you manage the schedule in `gregale.yaml`, check the effective rule after applying any source config changes.

Do not mistake a scheduler suspension for an intentional pause. `suspended_reason` can explain why an enabled rule is not running. For example, if the cron was suspended because there was no live deployment, a successful deploy can lift that suspension. It does not re-enable a rule you manually disabled. See [cron run troubleshooting](/articles/why-cron-job-did-not-run) for the other causes.

## Resume without backfill

```sh
gregale cron update CRON_ID --enable
gregale cron get CRON_ID
gregale cron runs CRON_ID
gregale release traffic status my-api
```

Wait for a **scheduled** run. For a 02:00 UTC nightly job re-enabled at 10:00 UTC, the next fire is at 02:00 UTC tomorrow. Monitoring a successful manual run can check the handler, but it cannot show that the scheduler resumed or that it didn't replay the paused window. If your application must reconcile missed dates, design a separate, explicitly initiated backfill with an idempotency key per date.

## Reproduce the pause and resume

The companion example serves a synthetic reconciliation route on one disposable, internal-only app. A one-minute UTC schedule gives a short test window. The handler sleeps for 22 seconds after emitting an invocation-specific start marker; it does not modify anything. Do not copy the delay or one-minute cadence into a production worker.

With an authorized disposable Hobby, Pro or Scale workspace, run the following from the example directory. It needs the [Gregale CLI](/docs/install), Bash, Python 3, jq and curl. Supply `GREGALE_TOKEN` through the environment and keep your clock synchronized. The script uploads only the fixture files. It does not use an existing app, create a database, or call `cron run`.

```sh
receipt="$HOME/pause-cron-demo-$(date +%s)"
bash run-demo.sh "$receipt"
```

Use a new path outside the upload source. The runner stores the candidate
and accepted resource IDs privately, before moving to the next setup step.
It does not store your access key.

A passing drill requires all of these:

- The app logged that the exact invocation began, its receipt was still dispatching, and disable was acknowledged before that handler finished successfully. The run list's start time alone records scheduler admission, not handler execution.
- The rule stayed disabled for two scheduled ticks with no new runs in its history. After it was enabled, exactly one new invocation appeared in the observed window, from the first fresh scheduled minute.
- The same deployment stayed at 100% in the before, paused and after checks. The public endpoint was denied before and after; the test only exercised a scheduler-owned invocation.

The runner removes the exact tracked cron and app on exit and verifies that
they are gone. After an interruption or an incomplete cleanup, use the same
directory and the original key, or one with the same access in that account:

```sh
python3 resources.py cleanup "$receipt"
```

A 404 alone does not prove deletion. Cleanup also requires its saved delete
acknowledgement. If only the cron is uncertain, cleanup removes the separately
verified app so its schedules are suspended. It reports that cron deletion
remains unverified, preserves the receipt, and exits nonzero. Do not restore
the app until any remaining cron has been reconciled. If the app's own create
response was lost, cleanup stops without guessing ownership; reconcile the
candidate in the workspace before any manual deletion.

## Frequently asked questions

**Can I pause a cron without deleting it?** Yes. Disable the rule and keep its ID, schedule, timezone and path. Enable the same ID to resume.

**Will paused runs catch up when I enable the cron?** No. A disabled HTTP cron's schedule restarts from the next scheduled time. This is different from a temporary scheduler outage or a budget hold on an enabled rule.

**Does pausing the schedule cancel the current request?** No. A handler that is already running may finish. Work that has not started is cancelled when due. Use the [cron reference](/docs/crons) for details.
