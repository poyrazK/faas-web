# Why a cron returns 404 after rollback

Use Bash, curl, jq, openssl and a current Gregale CLI. Export GREGALE_TOKEN for
a disposable workspace that can deploy apps, schedule HTTP crons and roll back.

Run `bash run-demo.sh`. The script deploys versions v1 and v2 to an internal-only
test app. It observes three fresh scheduled occurrences on the same cron:
success on v2, app HTTP 404 after rolling back to v1, then success after changing
only the cron path. Allow several minutes for deployment and scheduling. The script
does no database work and does not run the cron manually. It disables the cron and
verifies that the disposable app is removed on exit.

If the create request was sent but its receipt is missing, the script reports
cleanup as unverified and prints the generated slug. Inspect it in the test
workspace before deciding what to do. The script never deletes by slug alone.
