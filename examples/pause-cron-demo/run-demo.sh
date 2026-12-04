#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
: "${GREGALE_TOKEN:?Export a key for a disposable Gregale workspace}"
export GREGALE_API_URL=https://api.gregale.dev
GREGALE_API="$GREGALE_API_URL"
[[ "$GREGALE_TOKEN" =~ ^[A-Za-z0-9_.-]+$ ]] || { echo "Invalid token format" >&2; exit 1; }
for cmd in gregale curl jq openssl python3; do command -v "$cmd" >/dev/null; done
umask 077
tmp=$(mktemp -d)
export XDG_STATE_HOME="$tmp/state" XDG_CONFIG_HOME="$tmp/config"
slug=dot-pause-cron-$(openssl rand -hex 7)
id=
cron=
uuid='strings | select(test("^[0-9a-f]{32}$|^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$"))'
g(){ gregale --non-interactive --json "$@"; }
clock(){ python3 -c 'import time; print(time.time())'; }
same_app(){ g app get "$slug" | jq -e --arg id "$id" --arg slug "$slug" '.id==$id and .slug==$slug' >/dev/null; }
cleanup(){
  local rc=$? gone=0
  trap - EXIT
  trap '' INT TERM
  set +e
  if [[ -n "$id" ]]; then
    if g app get "$slug" >"$tmp/app" 2>"$tmp/err"; then
      if jq -e --arg id "$id" --arg slug "$slug" '.id==$id and .slug==$slug' "$tmp/app" >/dev/null; then
        if [[ -n "$cron" ]] && { cron_state true || cron_state false; }; then
          g cron update "$cron" --disable >"$tmp/cron-stop" 2>"$tmp/cron-stop-err" || true
        fi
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
cron_state(){
  g cron get "$cron" | jq -e --arg cron "$cron" --arg app "$id" --argjson enabled "$1" '
    .id==$cron and .app_id==$app and .kind=="http" and .path=="/reconcile" and
    .schedule=="* * * * *" and .timezone=="UTC" and .enabled==$enabled
  ' >/dev/null
}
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
mkdir "$tmp/app-source"
cp app/Dockerfile app/app.py "$tmp/app-source/"
g deploy --name "$slug" --path "$tmp/app-source" --source=worktree --rollout immediate --wait --yes >"$tmp/deploy"
jq -e --arg id "$id" '.app_id==$id and .status=="live"' "$tmp/deploy" >/dev/null
deploy=$(jq -er '.id|'"$uuid" "$tmp/deploy")
serving(){
  g release traffic status "$slug" | jq -e --arg id "$deploy" \
    '[.deployments[]|select(.traffic_percent>0)|[.id,.traffic_percent]] == [[$id,100]]' >/dev/null
}
serving
private
url=$(jq -er --arg url "https://$slug.gregale.app" '.app_url|select(.==$url or .==($url+"/"))' "$tmp/deploy")
url=${url%/}
denied(){
  local status
  status=$(curl -q -sS --max-time 25 --retry 2 --retry-all-errors --retry-max-time 30 \
    --request POST --output "$tmp/public" --write-out '%{http_code}' "$url/reconcile")
  if [[ "$status" != 403 ]] || ! jq -e '
    .status==403 and (.code=="forbidden" or .code=="insufficient_scope") and (.title|ascii_downcase|contains("internal-only")) and .fixture==null
    ' "$tmp/public" >/dev/null; then
    printf 'Expected an internal-only 403; got HTTP %s\n' "$status" >&2
    jq -c '{status,code,title,detail,fixture}' "$tmp/public" >&2 || true
    return 1
  fi
  echo 'Anonymous POST /reconcile -> HTTP 403 (internal-only access)'
}
denied
private
# The quick cadence is for this synthetic drill, not a recommended nightly schedule.
# Explicit, default-equivalent policy selects the scheduler path that records
# the nominal tick even for a successful HTTP cron.
g cron create --app "$slug" --schedule '* * * * *' --timezone UTC --path /reconcile \
  --schedule-policy '{"version":1,"overlap":"allow","missed_runs":"coalesce_latest"}' >"$tmp/cron"
cron=$(jq -er --arg id "$id" '
  select(.app_id==$id and .kind=="http" and .schedule=="* * * * *" and .timezone=="UTC" and .path=="/reconcile" and .enabled==true)
  |.id|'"$uuid" "$tmp/cron")
history(){
  g cron runs "$cron" --limit 20 | jq -e 'select(.runs|type=="array")' >"$1"
}
detail(){
  local status
  jq -en --arg id "$1" '$id|'"$uuid" >/dev/null
  status=$(curl -q -sS --max-time 15 --config - --output "$2" --write-out '%{http_code}' \
    "$GREGALE_API/v1/invocations/$1" <<AUTH
header = "Authorization: Bearer $GREGALE_TOKEN"
AUTH
)
  [[ "$status" == 200 ]]
  jq -e --arg iid "$1" --arg app "$id" \
    '.id==$iid and .app_id==$app and .source=="cron" and .method=="POST" and .path=="/reconcile"' "$2" >/dev/null
}
echo 'Waiting for an app-owned start marker from a real scheduler tick.'
deadline=$((SECONDS+150))
started=
while (( SECONDS < deadline )); do
  g logs "$slug" --since 3m --grep pause-cron-start >"$tmp/start"
  if [[ "$(wc -c <"$tmp/start")" -lt 150000 ]]; then
    started=$(grep -Eo 'pause-cron-start id=([a-f0-9]{32}|[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12})' "$tmp/start" |
      sed 's/pause-cron-start id=//' | sort -u || true)
  fi
  # If logs are too slow or ambiguous, do not claim an in-flight drain.
  if [[ -n "$started" && "$started" != *$'\n'* ]]; then
    detail "$started" "$tmp/started"
    if jq -e '.state=="dispatching" and .completed_at==null' "$tmp/started" >/dev/null; then
      break
    fi
    started=
  fi
  sleep 1
done
[[ -n "$started" ]] || { echo "No unambiguous in-flight marker; not verified." >&2; exit 1; }
pause_sent=$(clock)
g cron update "$cron" --disable >"$tmp/disable"
pause_ack=$(clock)
cron_state false
serving
deadline=$((SECONDS+45))
while (( SECONDS < deadline )); do
  detail "$started" "$tmp/before"
  if jq -e '.state=="completed"' "$tmp/before" >/dev/null; then break; fi
  sleep 2
done
jq -e '.state=="completed" and .result.fixture=="pause-cron-demo"' "$tmp/before" >/dev/null
history "$tmp/pause-start"
# A short and fixed demo, not an open-ended watcher. Hold beyond the second missed
# tick and allow a few seconds for scheduling/reads before taking the next snapshot.
hold=$(python3 -c 'import math,sys,time; print(max(0, math.ceil((int(float(sys.argv[1]))//60+2)*60 + 8 - time.time())))' "$pause_ack")
[[ "$hold" -le 130 ]]
sleep "$hold"
cron_state false
serving
history "$tmp/paused"
jq -en --slurpfile start "$tmp/pause-start" --slurpfile paused "$tmp/paused" --arg id "$started" '
  ([$start[0].runs[].id]|sort)==([$paused[0].runs[].id]|sort) and
  ([$paused[0].runs[]|select(.id==$id and .outcome=="success" and .completed_at!=null)]|length==1)
' >/dev/null
resume_sent=$(clock)
g cron update "$cron" --enable >"$tmp/enable"
resume_ack=$(clock)
cron_state true
deadline=$((SECONDS+105))
new=
while (( SECONDS < deadline )); do
  history "$tmp/resumed"
  new=$(jq -rn --slurpfile old "$tmp/paused" --slurpfile new "$tmp/resumed" '
    ([$old[0].runs[].id]) as $known | $new[0].runs[] | select(.id as $id | $known | index($id) | not) |
    select(.outcome=="success" and .completed_at!=null) | .id
  ')
  [[ -z "$new" ]] || break
  sleep 3
done
[[ -n "$new" && "$new" != *$'\n'* ]]
detail "$new" "$tmp/after"
# Some versions expose the exact nominal scheduled tick only in occurrences.
if ! jq -e '.scheduled_at|type=="string"' "$tmp/after" >/dev/null; then
  g cron occurrences "$cron" --limit 20 >"$tmp/occurrences"
  nominal=$(jq -er --arg id "${new//-/}" '
    [.occurrences[]|select((.invocation_id // ""|gsub("-";""))==$id) | .scheduled_for]
    | select(length==1) | .[0]
  ' "$tmp/occurrences") || { echo "No nominal schedule evidence for resumed invocation; not verified." >&2; exit 1; }
  jq --arg nominal "$nominal" '.scheduled_at=$nominal' "$tmp/after" >"$tmp/after-expanded"
  mv "$tmp/after-expanded" "$tmp/after"
fi
python3 evidence.py "$tmp/before" "$tmp/after" "$pause_sent" "$pause_ack" "$resume_sent" "$resume_ack" "$tmp/paused" "$tmp/resumed"
serving
private
denied
printf 'PASS: cron %s retained, serving deployment %s stayed at 100%%.\n' "$cron" "$deploy"
