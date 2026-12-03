> **Draft verification note:** The hosted drill captured a v1 500 and verified v2 on the stable URL. The installed CLI reported that the production debugger is not enabled for the test workspace. The exact HTTP request lookup was unavailable, so the log correlation below is not yet verified on Gregale. Do not publish this guide until the complete drill passes.

**Start with the request ID, not the latest deployment.** A 500 may have come from a revision that no longer serves traffic. On Gregale, look up that exact request in HTTP logs, read the recorded deployment ID, and then filter that deployment's runtime logs for the same request.

## 1. Capture the failed request

For a failing request you can reproduce safely, save its response headers. Use the public `X-Faas-Request-Id` from that response. You do not need to capture the payload, cookies, or an Authorization header to identify it.

```bash
curl -sS -D headers.txt -o /dev/null "$APP_URL/demo/report"
awk 'tolower($1)=="x-faas-request-id:" {gsub(/\r/,"",$2);print $2}' headers.txt
```

Record the app, approximate UTC time and route alongside that ID. Don't rerun a request that charges a card or writes production data just to get a new ID. Use the original response or your client's existing logs.

## 2. Identify the deployment that served it

```bash
gregale --json logs "$APP" --source http --request "$REQUEST_ID"
```

Confirm the returned row has the request ID, method, route and status you expect. Use its `deployment_id`, not the ID of the release currently on the app. If there is no matching row, double-check the app, retained time window and your [plan's log access](/docs/logs). An empty or unavailable result does not tell you which release served the request.

The HTTP row proves what the platform observed. It doesn't always tell you why the request failed. An error at the edge or during startup may not have run a handler. For an application error, find the structured log line from the exact deployment:

```bash
gregale logs "$APP" --deployment "$DEPLOYMENT_ID" --since 30m --grep "$REQUEST_ID"
```

Set a window that covers the incident. This works when the app logs that ID alongside the error. The starter reads the gateway's forwarded request ID and logs only the ID, revision and a synthetic error marker. Don't log sensitive request content, and don't infer a root cause if an app line is missing.

## Run the two-release drill

[Download the stateless Python starter](/examples/request-id-deployment-logs.zip). Use the [Gregale CLI](/docs/install), Bash, curl, jq and OpenSSL with an isolated Gregale workspace that has HTTP and deployment-scoped logs (Hobby or above) and the production debugger enabled. Export a `GREGALE_TOKEN` for test deploys and log reads, then run:

```bash
bash run-demo.sh
```

The script uses one public, disposable app with synthetic responses. It captures an app-owned 500 from v1, deploys v2 and verifies that v2 serves the stable URL. Only then does it look up the original request ID. The proof is a 500 event tied to v1 and a matching runtime line, not another 500 from the latest deployment. The script removes the verified test app on exit. It doesn't create a database or need an external observability account.

For related workflows, see [reading logs](/docs/logs), [request and trace propagation](/docs/trace-propagation), and [verifying which version is running in production](/articles/verify-production-deployment).
