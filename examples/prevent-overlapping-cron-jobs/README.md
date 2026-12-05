# Prevent overlapping cron jobs

Follow the [article’s commands](https://gregale.dev/articles/prevent-overlapping-cron-jobs) from this directory with a disposable Gregale
workspace. This fixture needs Bash, curl, jq, OpenSSL, Python 3 and the Gregale
CLI, plus command crons and app tasks in that workspace. It uses no database.

Create a new internal app with `create-app.sh`, deploy the container, and set an
every-minute command cron with the article's 75-second command and v1
`overlap: "skip"` policy. Do not fire the cron manually.

Save the exact cron's JSON occurrence history and run
`python3 verify-occurrences.py occurrences.json`. Delete the exact cron and app
when done. Wait for any active test command to finish before deleting the app.
