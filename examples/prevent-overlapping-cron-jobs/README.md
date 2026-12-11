# Prevent overlapping cron jobs

Follow the [article’s commands](https://gregale.dev/articles/prevent-overlapping-cron-jobs) from this directory with a disposable Gregale
workspace. This fixture needs Bash, curl, jq, OpenSSL, Python 3 and the Gregale
CLI, plus command crons and app tasks in that workspace. It uses no database.

Create a new internal app with `create-app.sh` and deploy the container first.
Run `python3 plan-window.py` just before creating the cron. Its JSON gives you
three consecutive UTC ticks on one date and a 75-second command with a UTC
cutoff. Use v1 `overlap: "skip"`. Do not fire the cron manually.

Save the app name, app ID, window plan, and cron creation response in the
recovery directory from the article. Use the exact cron's occurrence history
with `python3 verify-occurrences.py OCCURRENCES.json`. The calendar expression
can recur in a future year; the command cutoff is not schedule expiry.
Disable and delete the exact cron, then delete the exact internal app after
any active command finishes. If interrupted, use the saved IDs to clean up
rather than rerunning creation.
