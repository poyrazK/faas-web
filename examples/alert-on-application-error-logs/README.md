# Alert on application error logs

A disposable Node container with a healthy endpoint, token-protected
synthetic log emitters, and a signed Gregale alert receiver. Follow the
[guide](https://gregale.dev/articles/alert-on-application-error-logs) in your
own test workspace on Hobby or above. Do not attach this demo to an existing app.

The single warning warms the runtime counters without counting as an error.
Use separate random secrets for the test endpoints and the alert signature.
The receiver deduplicates by delivery ID only within one process. Its small
in-memory buffer is for the demo, not production; use durable deduplication
and queueing in a real receiver. Run `bash drill.sh` with a deploy-capable `FAAS_TOKEN` for a disposable
workspace. The drill automatically attempts to remove the rule and app.
If interrupted, rerun `bash drill.sh cleanup /path/to/recovery-directory`
with the original directory it printed and the same test credential.
