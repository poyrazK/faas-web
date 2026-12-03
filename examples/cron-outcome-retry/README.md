# Retry a temporary cron failure, not an invalid record

Requirements: Bash, curl, jq, openssl and a current Gregale CLI. Export
GREGALE_TOKEN for a disposable Gregale workspace with deploy and cron permissions.

Run `bash run-demo.sh`. The example creates a temporary internal-only app and
two short-lived schedules. Both handlers return HTTP 200 as a delivery
receipt. Their X-Gregale-Outcome-Code values differ. A temporary upstream
outage asks for a retry; invalid input stops that occurrence. The script
tracks real scheduled occurrences and the attempts on the same invocation ID.
The upstream stays down in this example; there are no actual orders, imports,
database writes or third-party calls. The script disables the schedules and
verifies app removal on exit.
