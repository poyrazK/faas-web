Your API can return HTTP 200 while its report worker fails every time. An uptime check tells you the API answered; it does not tell you the work succeeded. On Gregale, use `log_error_lines` to alert when your app writes too many runtime error logs in a time window, without forwarding all your logs to a separate monitoring service.

| Signal             | Use it to detect                                                   |
| ------------------ | ------------------------------------------------------------------ |
| Uptime check       | The API is unreachable or fails a health check.                    |
| HTTP error rate    | Requests are returning errors.                                     |
| Runtime error logs | A background operation fails even though the API is still healthy. |

## Set up an error-log alert on Gregale

Use a disposable Hobby-or-higher test workspace, the Gregale CLI, Bash, curl, jq, and OpenSSL. [Download the runnable starter](/examples/alert-on-application-error-logs.zip) and run the commands from the extracted directory. The sample makes a new public app for the webhook callback. Open ingress only on the new test app, not on an existing service. Its log controls and receipt endpoint require a private demo token. Do not add those controls to a real API.

```bash
set -euo pipefail
export GREGALE_TOKEN="${FAAS_TOKEN:?Set a test workspace token}"
export GREGALE_API_URL=https://api.gregale.dev FAAS_API=https://api.gregale.dev
g() { gregale --non-interactive --json "$@"; }
APP="demo-log-alert-$(openssl rand -hex 8)"
APP_ID="$(bash create-app.sh "$APP")"
printf 'Test app: %s (%s)\n' "$APP" "$APP_ID"
DEMO_TOKEN="$(openssl rand -hex 32)"
ALERT_SECRET="$(openssl rand -hex 32)"
printf 'DEMO_TOKEN=%s\nALERT_SECRET=%s\n' "$DEMO_TOKEN" "$ALERT_SECRET" |
  g env set --app "$APP" --from-stdin >/dev/null
g app get "$APP" |
  jq -e --arg id "$APP_ID" --arg name "$APP" '.id == $id and .slug == $name'
g app update "$APP" --visibility public --public-auth open --no-require-authn
DEPLOYMENT="$(g deploy --name "$APP" --source=worktree --no-wait --yes |
  jq -er --arg app "$APP_ID" 'select(.app_id == $app) | .id')"
URL="$(g release wait "$DEPLOYMENT" --app "$APP" --timeout 5m |
  jq -er --arg id "$DEPLOYMENT" 'select(.id == $id and .status == "live")
    | .hosting_receipt.app_url')"
[[ "$URL" == "https://$APP.gregale.app" || "$URL" == "https://$APP.gregale.dev" ]]
curl -fsS --max-time 20 "$URL/ready"
```

Create a webhook-only rule. This drill fires on **at least three** error lines in five minutes. The threshold is a test setting, not a recommendation for a busy production service.

```bash
RULE="$(printf '%s\n' "$ALERT_SECRET" |
  g alert create --app "$APP" --name "Synthetic report errors" \
    --metric log_error_lines --comparison gte --threshold 3 --window-spec 5m \
    --action webhook --webhook-url "$URL/alerts" --webhook-secret-stdin |
  jq -er '.id')"
printf 'Test rule: %s\n' "$RULE"
```

## Prove that only error-level records count

Send one warning first to initialize the runtime counters at zero errors. Then send four info-level records. Their message contains the word “error,” but the JSON field is `"level":"info"`. Give the evaluator time to see the baseline; check the rule’s last evaluation and confirm there are no automatic deliveries. Use the app’s own `/ready` endpoint, not the edge health route, to check that the app itself still returns 200.

```bash
probe() {
  curl -fsS --max-time 20 -H "Authorization: Bearer $DEMO_TOKEN" "$@"
}
probe --data '' "$URL/emit/warn"
probe --data '' "$URL/emit/info"
CONTROL_AT="$(date -u +%Y-%m-%dT%H:%M:%S)"
sleep 90
g alert list --app "$APP" | jq -e --arg rule "$RULE" --arg since "$CONTROL_AT" '
  (if type == "array" then . else .rules end) |
  any(.[]; .id == $rule and .state == "ok"
    and ((.last_evaluated_at // "") | .[0:19]) >= $since)
'
g alert deliveries "$RULE" --app "$APP" | jq -e 'type == "array" and length == 0'
probe "$URL/receipts" | jq -e '.receipts == []'
curl -fsS --max-time 20 "$URL/ready"
```

If the control has not been evaluated yet, wait and repeat the reads before continuing. Then send four JSON error records for a synthetic report failure. Keep checking health and delivery history until the alert arrives. Do not use a test-delivery button as evidence that runtime logs fired the rule.

```bash
probe --data '' "$URL/emit/error"
curl -fsS --max-time 20 "$URL/ready"
g alert deliveries "$RULE" --app "$APP"
probe "$URL/receipts" |
  jq -e --arg rule "$RULE" '.receipts[] | select(.event == "alert.fired"
    and .rule_id == $rule and .observed >= 3)'
```

A matching receipt shows the receiver accepted a signed `alert.fired` for this rule. Match its ID and observed value to a real delivery with HTTP 200 in the ledger. The reported counter increase can differ from the number of lines you emitted; the condition is whether it crossed the threshold. If the result is empty, wait for evaluation and repeat the read commands only. Use `gregale logs "$APP" --level error` to inspect what the app wrote and the alert delivery ledger to distinguish an unevaluated rule from a failed webhook.

## What we verified on Gregale

We deployed the starter to a disposable app. After the warning and four info lines, the evaluated rule was OK and had no deliveries. After four structured error lines, the receiver verified the signature and recorded an automatic `alert.fired` with an observed value of four. The app’s own `/ready` endpoint returned HTTP 200 at the checks before and after the error burst. The drill used a direct webhook receiver, not Slack, PagerDuty, or email.

## Keep the receiver safe and clean up

The starter checks the HMAC against the raw request body, checks the signed timestamp and the envelope’s delivery ID, then reads the event from `payload` and deduplicates by delivery ID in memory. For production, use a durable idempotency store and hand off slow notification work before returning 2xx. See the [signature and retry contract](/docs/alerts#configure-an-alert). Never put secrets in a webhook URL or print them in app logs. The built-in [notification channels](/docs/alerts#notification-channels) are an alternative when you want Slack, PagerDuty, or email without running a receiver.

Before deleting anything, check that the app identifier matches the recorded disposable app. If you lost the rule ID, inspect the rules on that exact app and identify the matching name, metric, and destination before deleting it.

```bash
g app get "$APP" |
  jq -e --arg id "$APP_ID" --arg name "$APP" '.id == $id and .slug == $name'
g alert delete "$RULE" --app "$APP"
g app delete "$APP" --yes
```

## What this does not tell you

An error-log rule is not a report delivery guarantee. If the job never starts or emits a failure only as info, there may be no error-level line. For schedules that go silent, [alert on missed cron runs](/articles/alert-when-cron-job-stops-running). This rule counts app-wide runtime lines, not unique requests or distinct errors. Filtering on specific messages or routes is a different [log-search alert](/docs/alerts#log-search-alerts), where that preview is enabled.
