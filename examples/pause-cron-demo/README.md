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
evidence. They do not run a real scheduler.

## Run on Gregale

Use a Hobby, Pro or Scale workspace with HTTP crons enabled, free app/cron
capacity, a scoped test key able to deploy and administer that test app,
and a synchronized system clock. Install the Gregale CLI, Bash, curl,
jq, OpenSSL and Python 3. Export the key securely as `GREGALE_TOKEN`.

```sh
bash run-demo.sh
```

The script reserves an app with a fresh create receipt and configures it
internal-only before deploying only the two fixture files. It never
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

The script stops and verifies deletion of the app on exit. If the initial
create request did not return an ID, or cleanup did not verify, inspect
the printed app candidate, verify ownership and remove only the verified
disposable app. Never disable or delete a pre-existing rule to make room.
