# Gregale cron pause and resume drill

This creates one private, randomly named test app and one UTC HTTP cron in
an authorized disposable Gregale workspace. It does not create a database,
read production data, or change another app. The Python fixture logs the
invocation ID, waits 22 seconds and returns start/finish timestamps. An
anonymous public request should never reach it.

## Test locally

```sh
PYTHONDONTWRITEBYTECODE=1 python3 -m unittest discover -v
bash -n run-demo.sh
```

Local tests exercise the handler and reject incomplete or misleading
evidence, including interruption during a simulated build and cleanup recovery.
They do not run a real scheduler.

## Run on Gregale

Use a Hobby, Pro or Scale workspace with HTTP crons enabled, free app/cron
capacity, a scoped test key able to deploy and administer that test app,
and a synchronized system clock. Install the Gregale CLI, Bash, curl,
jq and Python 3. Export the key securely as `GREGALE_TOKEN`.

```sh
receipt="$HOME/pause-cron-demo-$(date +%s)"
bash run-demo.sh "$receipt"
```

Choose a new path outside the checkout. The script creates that directory
privately and saves only the resource IDs and create phase, not your key. The
script reserves a fresh app and makes it internal-only before deploying only
the two fixture files. It never
manually fires the cron. The explicit schedule policy records the nominal
schedule time on the newer scheduler path. Its overlap and missed-run
choices preserve the normal legacy behavior; missed ticks while manually
disabled still do not backfill. After the handler is proved active, the script
disables the cron and observes two five-field schedule ticks while
disabled. It then enables the same rule and checks the nominal time and
completed app-owned outcome of the first fresh tick against the paused
history. Multiple new run IDs fail the check. It also checks the exact
serving release is unchanged. If the runtime start log arrives too late,
or timestamps are ambiguous, the script fails instead of claiming success.

## Recover cleanup after cancellation

The runner tries to remove the exact tracked cron and app and verify both
are gone, including after Ctrl-C. If the process was killed or cleanup
couldn't finish, rerun cleanup with the same private directory and the
original key, or an equivalent key with the same access in that account:

```sh
python3 resources.py cleanup "$receipt"
```

Cleanup refuses concurrent access and stops on identity mismatches. A 404
alone does not prove deletion; the receipt must already contain the successful
delete acknowledgement. If the cron create response was lost, or the cron
returns an unacknowledged 404, cleanup still removes the independently verified
app. That suspends any schedules on it, but does not prove the cron was deleted.
The command reports this partial outcome, keeps the receipt, and exits nonzero.
Do not restore the app until any remaining cron has been reconciled.

If the app create response was lost, no app ownership is established. Reconcile
that create in the workspace before manually deleting any newly proven test app.
Never infer ownership from a candidate slug or remove a pre-existing rule to
make room.
