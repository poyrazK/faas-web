#!/usr/bin/env bash
set -euo pipefail
umask 077
MODE=${1:-run}
[[ "$MODE" == run || ( "$MODE" == cleanup && $# == 2 ) ]] || {
  echo 'Usage: bash drill.sh [run | cleanup /path/to/receipt-directory]' >&2
  exit 2
}
export GREGALE_TOKEN="${FAAS_TOKEN:?Set FAAS_TOKEN to your disposable workspace token}"
export GREGALE_API_URL=https://api.gregale.dev FAAS_API=https://api.gregale.dev
g() { gregale --non-interactive --json "$@"; }
problem() { printf '%s\n' "$*" >&2; }
api() {
  curl --disable -sS --max-time 15 -o "$3" -w '%{http_code}' \
    --request "$1" -H "Authorization: Bearer $FAAS_TOKEN" "$FAAS_API$2" "${@:4}"
}
valid_slug() { [[ "$1" =~ ^demo-log-alert-[a-f0-9]{16}$ ]]; }
app_receipt_id() {
  jq -er --arg slug "$APP" '
    select(.slug == $slug and .visibility == "public")
    | .id | select(type == "string" and test("^[a-zA-Z0-9_-]+$"))
  ' "$STATE/app.json"
}
same_app() {
  jq -e --arg id "$APP_ID" --arg slug "$APP" '.id == $id and .slug == $slug' "$STATE/app-current.json" >/dev/null
}
# On a lost create-rule response, recover only the single matching rule on our
# receipt-confirmed app. Never use a name-only match or an account-wide rule.
find_rule() {
  jq -c --arg app "$APP_ID" --arg name "$RULE_NAME" --arg url "$URL/alerts" '
    if type != "array" then error("Invalid rules response") else
      map(select(.app_id == $app and .name == $name and .webhook_url == $url
        and .metric == "log_error_lines" and .action == "webhook" and .comparison == "gte"
        and .threshold == 3 and .window_spec == "5m"))
    end
  ' "$1"
}
cleanup() {
  local code matches rule_id count rule_ok=1
  [[ -f "$STATE/slug" ]] || return 0
  IFS= read -r APP < "$STATE/slug" || return 1
  valid_slug "$APP" || { problem 'Invalid app intent; no changes made.'; return 1; }
  code="$(api GET "/v1/apps/$APP" "$STATE/app-current.json")" || return 1
  if [[ "$code" == 404 ]]; then
    [[ ! -f "$STATE/rule-pending" ]] || {
      problem 'App not found with this credential; exact rule removal was not confirmed.'
      return 1
    }
    printf 'App %s not found with this credential (HTTP 404).\n' "$APP"
    return 0
  fi
  [[ "$code" == 200 ]] || { problem "App lookup returned HTTP $code; not deleting."; return 1; }
  [[ -f "$STATE/app-http" && "$(cat "$STATE/app-http")" == 201 ]] &&
    APP_ID="$(app_receipt_id)" && same_app || {
      problem "No matching HTTP 201 app receipt for $APP; inspect it manually. Nothing deleted."
      return 1
    }
  if [[ -f "$STATE/rule-pending" ]]; then
    IFS= read -r URL < "$STATE/url" || return 1
    RULE_NAME="Synthetic report errors: $APP"
    rule_ok=0
    if [[ "$URL" == "https://$APP.gregale.app" || "$URL" == "https://$APP.gregale.dev" ]]; then
      if [[ -s "$STATE/rule-id" ]]; then
        IFS= read -r rule_id < "$STATE/rule-id" || rule_id=''
      elif code="$(api GET "/v1/apps/$APP/alerts" "$STATE/rules-cleanup.json")" &&
        [[ "$code" == 200 ]] && matches="$(find_rule "$STATE/rules-cleanup.json")"; then
        count="$(jq -r 'length' <<< "$matches")"
        if [[ "$count" == 1 ]]; then rule_id="$(jq -r '.[0].id' <<< "$matches")"; fi
      fi
      if [[ "${rule_id:-}" =~ ^[a-zA-Z0-9_-]+$ ]]; then
        # A recorded id came from a response validated against this app.
        # Recovered ids also have the exact app, rule and destination match above.
        printf '%s\n' "$rule_id" > "$STATE/rule-id"
        if code="$(api DELETE "/v1/apps/$APP/alerts/$rule_id" "$STATE/rule-delete.json")" &&
          [[ "$code" == 204 || "$code" == 404 ]]; then
          rm -f "$STATE/rule-pending"
          rule_ok=1
        fi
      fi
    fi
    [[ "$rule_ok" == 1 ]] || problem 'Rule removal unconfirmed. Continuing with exact disposable app cleanup.'
  fi
  code="$(api GET "/v1/apps/$APP" "$STATE/app-current.json")" || return 1
  if [[ "$code" != 404 ]]; then
    [[ "$code" == 200 ]] && same_app || { problem 'App identity could not be rechecked; not deleting.'; return 1; }
    if ! api DELETE "/v1/apps/$APP" "$STATE/app-delete.json" > "$STATE/app-delete-http"; then
      problem 'App delete response lost; checking whether the app is still present.'
    fi
    code="$(api GET "/v1/apps/$APP" "$STATE/app-current.json")" || return 1
  fi
  [[ "$code" == 404 ]] || { problem "App cleanup not confirmed (lookup HTTP $code)."; return 1; }
  printf 'Disposable app %s no longer resolves in the API (HTTP 404).\n' "$APP"
  [[ "$rule_ok" == 1 ]]
}
if [[ "$MODE" == cleanup ]]; then
  STATE=${2:?Pass the saved receipt directory}
  [[ -d "$STATE" && -f "$STATE/slug" ]] || { problem 'Invalid receipt directory.'; exit 2; }
  cleanup
  exit
fi

[[ $# -le 1 ]] || exit 2
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
STATE="$(mktemp -d "${TMPDIR:-/tmp}/gregale-log-alert.XXXXXXXX")"
printf 'Recovery directory: %s\n' "$STATE"
on_exit() {
  local result=$?
  trap - EXIT
  trap '' INT TERM
  if ! cleanup; then
    problem "Cleanup not fully verified. Keep $STATE and rerun 'bash drill.sh cleanup' with that directory and the same test credential."
    [[ "$result" != 0 ]] || result=1
  fi
  exit "$result"
}
trap on_exit EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
APP="demo-log-alert-$(openssl rand -hex 8)"
valid_slug "$APP"
printf '%s\n' "$APP" > "$STATE/slug"
api POST /v1/apps "$STATE/app.json" -H 'Content-Type: application/json' \
  --data-binary "$(jq -cn --arg slug "$APP" '{slug:$slug,type:"app",visibility:"public"}')" > "$STATE/app-http"
[[ "$(cat "$STATE/app-http")" == 201 ]] || { problem "App creation returned HTTP $(cat "$STATE/app-http"); no deploy started."; exit 1; }
APP_ID="$(app_receipt_id)"
printf 'App: %s (%s)\n' "$APP" "$APP_ID"
[[ "$(api GET "/v1/apps/$APP" "$STATE/app-current.json")" == 200 ]] && same_app || exit 1
DEMO_TOKEN="$(openssl rand -hex 32)"
ALERT_SECRET="$(openssl rand -hex 32)"
printf 'DEMO_TOKEN=%s\nALERT_SECRET=%s\n' "$DEMO_TOKEN" "$ALERT_SECRET" |
  g env set --app "$APP" --from-stdin >/dev/null
g app update "$APP" --visibility public --public-auth open --no-require-authn >/dev/null
DEPLOYMENT="$(g deploy --name "$APP" --source=worktree --no-wait --yes |
  jq -er --arg app "$APP_ID" 'select(.app_id == $app) | .id')"
URL="$(g release wait "$DEPLOYMENT" --app "$APP" --timeout 5m |
  jq -er --arg id "$DEPLOYMENT" 'select(.id == $id and .status == "live") | .hosting_receipt.app_url')"
[[ "$URL" == "https://$APP.gregale.app" || "$URL" == "https://$APP.gregale.dev" ]]
printf '%s\n' "$URL" > "$STATE/url"
probe() { curl --disable -fsS --max-time 10 -H "Authorization: Bearer $DEMO_TOKEN" "$@"; }
ready() {
  curl --disable -fsS --max-time 10 "$URL/ready" | jq -e '.ok == true' >/dev/null
}
ready
RULE_NAME="Synthetic report errors: $APP"
touch "$STATE/rule-pending"
printf '%s\n' "$ALERT_SECRET" |
  g alert create --app "$APP" --name "$RULE_NAME" \
    --metric log_error_lines --comparison gte --threshold 3 --window-spec 5m \
    --action webhook --webhook-url "$URL/alerts" --webhook-secret-stdin > "$STATE/rule.json"
RULE="$(jq -er --arg app "$APP_ID" --arg name "$RULE_NAME" '
  select(.app_id == $app and .name == $name and .metric == "log_error_lines")
  | .id | select(type == "string" and test("^[a-zA-Z0-9_-]+$"))
' "$STATE/rule.json")"
printf '%s\n' "$RULE" > "$STATE/rule-id"
printf 'Rule: %s\n' "$RULE"
get() {
  local code
  code="$(api GET "$1" "$2")" || return 1
  [[ "$code" == 200 ]] || { problem "Verification read returned HTTP $code."; return 1; }
}
rule_path="/v1/apps/$APP/alerts/$RULE"
probe --data '' "$URL/emit/warn" | jq -e '.emitted == 1 and .level == "warn"' >/dev/null
probe --data '' "$URL/emit/info" | jq -e '.emitted == 4 and .level == "info"' >/dev/null
CONTROL_AT="$(date -u +%Y-%m-%dT%H:%M:%S)"
# Allow time for metrics collection before requiring a post-control evaluation.
sleep 90
control=false
for ((i=0; i<12; i++)); do
  get "$rule_path" "$STATE/control-rule.json"
  control="$(jq -cr --arg id "$RULE" --arg since "$CONTROL_AT" '
    if .id != $id then error("Unexpected rule response") else
      .state == "ok" and ((.last_evaluated_at // "") | .[0:19]) > $since
    end
  ' "$STATE/control-rule.json")"
  [[ "$control" != true ]] || break
  sleep 5
done
[[ "$control" == true ]] || { problem 'Timed out waiting for the post-control evaluation.'; exit 1; }
get "$rule_path/deliveries" "$STATE/control-deliveries.json"
jq -e '. == []' "$STATE/control-deliveries.json" >/dev/null
probe "$URL/receipts" | jq -e '.receipts == []' >/dev/null
ready
printf 'Warning and info control: evaluated OK, no automatic deliveries.\n'

probe --data '' "$URL/emit/error" | jq -e '.emitted == 4 and .level == "error"' >/dev/null
matched=''
for ((i=0; i<30; i++)); do
  ready
  probe "$URL/receipts" > "$STATE/receipts.json"
  get "$rule_path/deliveries" "$STATE/deliveries.json"
  matched="$(jq -cr --arg rule "$RULE" --arg app "$APP_ID" --slurpfile ledger "$STATE/deliveries.json" '
    if (.receipts | type) != "array" or ($ledger[0] | type) != "array"
    then error("Invalid receipt or delivery response") else
      [.receipts[] | select(.rule_id == $rule and .event == "alert.fired" and .observed >= 3)
       | . as $r | select(any($ledger[0][]; .id == $r.id and .rule_id == $rule and .app_id == $app
         and .status == "delivered" and .last_status_code == 200
         and .observed_value == $r.observed and .is_test == false))] | first // empty
    end
  ' "$STATE/receipts.json")"
  [[ -z "$matched" ]] || break
  sleep 5
done
[[ -n "$matched" ]] || { problem 'Timed out waiting for a matching signed receipt and delivered HTTP 200 ledger row.'; exit 1; }
printf 'Verified automatic delivery: %s\n' "$matched"
