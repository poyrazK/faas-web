#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
: "${GREGALE_TOKEN:?Export a key for a disposable Gregale workspace}"
export GREGALE_API=https://api.gregale.dev
for cmd in gregale curl jq openssl; do command -v "$cmd" >/dev/null; done
umask 077
tmp=$(mktemp -d)
export XDG_STATE_HOME="$tmp/state"
slug=dot-cron-retry-$(openssl rand -hex 7)
id=
transient= permanent=
uuid='strings | select(test("^[0-9a-f]{32}$|^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$"))'
g(){ gregale --non-interactive --json "$@"; }
same_app(){ g app get "$slug" | jq -e --arg id "$id" --arg slug "$slug" '.id==$id and .slug==$slug' >/dev/null; }
cleanup(){
  local rc=$? gone=0
  trap - EXIT
  trap '' INT TERM
  set +e
  if [[ -n "$id" ]]; then
    if g app get "$slug" >"$tmp/app" 2>"$tmp/err"; then
      if jq -e --arg id "$id" --arg slug "$slug" '.id==$id and .slug==$slug' "$tmp/app" >/dev/null; then
        for cron in "$transient" "$permanent"; do
          if [[ -n "$cron" ]]; then g cron update "$cron" --disable >"$tmp/cron-stop" 2>"$tmp/cron-stop-err" || true; fi
        done
        g app delete "$slug" --yes >"$tmp/delete" 2>"$tmp/delete-err" || true
        if ! g app get "$slug" >"$tmp/app" 2>"$tmp/err" && jq -e '.status==404' "$tmp/err" >/dev/null; then gone=1; fi
      fi
    elif jq -e '.status==404' "$tmp/err" >/dev/null; then gone=1; fi
    if [[ $gone == 1 ]]; then echo 'Cleanup verified: app gone'
    else echo "Cleanup unverified: $slug ($id)" >&2; [[ $rc != 0 ]] || rc=1; fi
  fi
  rm -rf "$tmp"
  exit "$rc"
}
trap cleanup EXIT
trap 'printf "Demo stopped near line %s.\n" "$LINENO" >&2' ERR
trap 'exit 130' INT
trap 'exit 143' TERM
printf 'Reserving synthetic app candidate %s\n' "$slug"
status=$(curl -q -sS --max-time 30 --config - --output "$tmp/create" --write-out '%{http_code}' \
  --json "$(jq -nc --arg slug "$slug" '{slug:$slug,type:"app",require_authn:true}')" "$GREGALE_API/v1/apps" <<AUTH
header = "Authorization: Bearer $GREGALE_TOKEN"
AUTH
)
[[ "$status" == 201 ]] || { echo "No fresh app receipt, HTTP $status" >&2; exit 1; }
id=$(jq -er --arg slug "$slug" 'select(.slug==$slug and .require_authn==true)|.id|'"$uuid" "$tmp/create")
printf 'Verified disposable app %s (%s)\n' "$slug" "$id"



private(){
  g app get "$slug" | jq -e --arg id "$id" --arg slug "$slug" \
    '.id==$id and .slug==$slug and .public_auth.mode=="internal_only"' >/dev/null
}
same_app
g app update "$slug" --public-auth internal_only >"$tmp/auth"
private
g deploy --name "$slug" --path "$PWD/app" --source=worktree --rollout immediate --wait --yes >"$tmp/deploy"
jq -e --arg id "$id" '.app_id==$id and .status=="live"' "$tmp/deploy" >/dev/null
private
policy='{"version":1,"overlap":"skip","missed_runs":"skip"}'
rules=$(cat failure-rules.json)
schedule='* * * * *'
add_cron(){
  local path=$1
  private
  g cron create --app "$slug" --schedule "$schedule" --timezone UTC --path "$path" \
    --schedule-policy "$policy" --failure-rules "$rules" >"$tmp/cron"
  jq -er --arg id "$id" --arg path "$path" 'select(.app_id==$id and .kind=="http" and .path==$path and .enabled==true)|.id|'"$uuid" "$tmp/cron"
}
invocation(){
  local target=$1 status
  status=$(curl -q -sS --max-time 20 --config - --output "$tmp/inv" --write-out '%{http_code}' \
    "$GREGALE_API/v1/invocations/$target" <<AUTH
header = "Authorization: Bearer $GREGALE_TOKEN"
AUTH
)
  [[ "$status" == 200 ]]
}
first_inv(){
  g cron occurrences "$1" --limit 10 >"$tmp/occ"
  jq -r 'first(.occurrences | reverse[] | .invocation_id | select(.!=null and .!="")) // empty' "$tmp/occ"
}
pick(){
  jq -ce --arg i "$1" '.occurrences[] | select(.invocation_id==$i) | {status,outcome_code,work_decision,invocation_id}' "$tmp/occ"
}
receipt(){
  jq -c '{id,source,path,state,attempts,work_decision,outcome_code,completed_at,last_error}' "$tmp/inv"
}
transient=$(add_cron /imports/upstream-down)
permanent=$(add_cron /imports/bad-record)
echo 'Waiting for scheduled occurrences; no manual replay is sent.'
a= b= observed_retry=0 pass_a=0 pass_b=0
deadline=$((SECONDS+195))
while (( SECONDS < deadline )); do
  if [[ "$pass_a" == 0 ]]; then
    next=$(first_inv "$transient")
    a=${a:-$next}
    if [[ -n "$a" ]]; then
      jq -en --arg i "$a" '$i|'"$uuid" >/dev/null
      pick "$a" >"$tmp/a-occ"
      invocation "$a"
      jq -e --arg i "$a" --arg id "$id" '.id==$i and .app_id==$id and .source=="cron" and .path=="/imports/upstream-down"' "$tmp/inv" >/dev/null
      receipt >"$tmp/a"
      if jq -e '.outcome_code=="upstream_unavailable" and .work_decision.action=="retry"' "$tmp/a-occ" >/dev/null; then
        if [[ "$observed_retry" == 0 ]]; then cat "$tmp/a-occ"; fi
        observed_retry=1
      fi
      if [[ "$observed_retry" == 1 ]] && jq -e '.attempts>=2' "$tmp/a" >/dev/null; then
        printf 'Transient invocation retried: '; cat "$tmp/a"
        pass_a=1
      fi
    fi
  fi
  if [[ "$pass_b" == 0 ]]; then
    next=$(first_inv "$permanent")
    b=${b:-$next}
    if [[ -n "$b" ]]; then
      jq -en --arg i "$b" '$i|'"$uuid" >/dev/null
      pick "$b" >"$tmp/b-occ"
      invocation "$b"
      jq -e --arg i "$b" --arg id "$id" '.id==$i and .app_id==$id and .source=="cron" and .path=="/imports/bad-record"' "$tmp/inv" >/dev/null
      receipt >"$tmp/b"
      if jq -e '.status=="failed" and .outcome_code=="invalid_record" and .work_decision.action=="fail_partition"' "$tmp/b-occ" >/dev/null &&
        jq -e '.state=="failed" and .attempts==1' "$tmp/b" >/dev/null; then
        printf 'Invalid input stopped: '; cat "$tmp/b-occ" "$tmp/b"
        pass_b=1
      fi
    fi
  fi
  if [[ "$pass_a" == 1 && "$pass_b" == 1 ]]; then
    echo 'PASS: retry only the transient outcome; permanent input failure stopped after one attempt.'
    exit 0
  fi
  sleep 2
done
echo "No matching hosted proof: retry=$observed_retry transient=$pass_a permanent=$pass_b" >&2
for f in "$tmp"/{a,b,a-occ,b-occ}; do [[ ! -f "$f" ]] || cat "$f" >&2; done
exit 1
