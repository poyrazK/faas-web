#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
: "${GREGALE_TOKEN:?Export a key for a disposable Gregale workspace}"
export GREGALE_API=https://api.gregale.dev
for cmd in gregale curl jq openssl; do command -v "$cmd" >/dev/null; done
umask 077
tmp=$(mktemp -d)
export XDG_STATE_HOME="$tmp/state"
slug=dot-cron-rollback-$(openssl rand -hex 7)
id=
create_sent=0
cron=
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
        if [[ -n "$cron" ]]; then g cron update "$cron" --disable >"$tmp/cron-stop" 2>"$tmp/cron-stop-err" || true; fi
        g app delete "$slug" --yes >"$tmp/delete" 2>"$tmp/delete-err" || true
        if ! g app get "$slug" >"$tmp/app" 2>"$tmp/err" && jq -e '.status==404' "$tmp/err" >/dev/null; then gone=1; fi
      fi
    elif jq -e '.status==404' "$tmp/err" >/dev/null; then gone=1; fi
    if [[ $gone == 1 ]]; then echo 'Cleanup verified: app gone'
    else echo "Cleanup unverified: $slug ($id)" >&2; [[ $rc != 0 ]] || rc=1; fi
  elif [[ "$create_sent" == 1 ]]; then
    printf 'Cleanup unverified: creation sent for %s but no confirmed app ID; no deletion attempted.\n' "$slug" >&2
    [[ $rc != 0 ]] || rc=1
  fi
  rm -rf "$tmp"
  exit "$rc"
}
trap cleanup EXIT
trap 'printf "Demo stopped near line %s.\n" "$LINENO" >&2' ERR
trap 'exit 130' INT
trap 'exit 143' TERM
printf 'Reserving synthetic app candidate %s\n' "$slug"
create_sent=1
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
cp -R app "$tmp/app-source"
deploy(){
  private || return 1
  printf '%s\n' "$1" >"$tmp/app-source/release.txt"
  g deploy --name "$slug" --path "$tmp/app-source" --source=worktree --rollout immediate --wait --yes >"$tmp/deploy"
  jq -er --arg id "$id" 'select(.app_id==$id and .status=="live")|.id|'"$uuid" "$tmp/deploy"
}
serving(){
  g release traffic status "$slug" | jq -e --arg id "$1" \
    '[.deployments[]|select(.traffic_percent>0)|[.id,.traffic_percent]] == [[$id,100]]' >/dev/null
}
v1=$(deploy v1)
serving "$v1"
v2=$(deploy v2)
[[ "$v1" != "$v2" ]]
serving "$v2"
private
policy='{"version":1,"overlap":"skip","missed_runs":"skip"}'
g cron create --app "$slug" --schedule '* * * * *' --timezone UTC --path /jobs/v2 \
  --schedule-policy "$policy" >"$tmp/cron"
cron=$(jq -er --arg id "$id" 'select(.app_id==$id and .path=="/jobs/v2" and .enabled)|.id|'"$uuid" "$tmp/cron")
current_path(){
  g cron info "$cron" | jq -e --arg id "$cron" --arg app "$id" --arg path "$1" '
    .id==$id and .app_id==$app and .enabled==true and .path==$path and .schedule=="* * * * *"
  ' >/dev/null
}
invocation(){
  local inv=$1 status
  status=$(curl -q -sS --max-time 25 --config - --output "$tmp/inv" --write-out '%{http_code}' \
    "$GREGALE_API/v1/invocations/$inv" <<AUTH
header = "Authorization: Bearer $GREGALE_TOKEN"
AUTH
)
  [[ "$status" == 200 ]]
}
wait_run(){
  local after=$1 path=$2 state=$3 version=$4 deadline=$((SECONDS+145)) inv
  while (( SECONDS < deadline )); do
    g cron occurrences "$cron" --limit 10 >"$tmp/occ"
    for inv in $(jq -r --argjson after "$after" --arg state "$state" '
      .occurrences[]? | select(.invocation_id!=null and
        ((.scheduled_for|sub("\\.[0-9]+Z$"; "Z")|fromdateiso8601)>$after)) |
      .invocation_id
    ' "$tmp/occ"); do
      jq -en --arg i "$inv" '$i|'"$uuid" >/dev/null
      invocation "$inv"
      if jq -e --arg id "$id" --arg inv "$inv" --arg path "$path" --arg state "$state" --arg version "$version" '
        .id==$inv and .app_id==$id and .source=="cron" and .method=="POST" and .path==$path and .state==$state and .completed_at!=null and
        (if $state=="failed" then (
           (.last_error // "" | split("application returned HTTP 404: ")) as $parts |
           ($parts | length)==2 and
           ($parts[1] | fromjson? | .fixture=="cron-rollback-404" and .release==$version and .path==$path)
         )
         else .result.fixture=="cron-rollback-404" and .result.release==$version and .result.path==$path end)
      ' "$tmp/inv" >/dev/null; then
        jq -c --arg inv "$inv" '.occurrences[] | select(.invocation_id==$inv) | {id,scheduled_for,status,invocation_id}' "$tmp/occ"
        jq -c '{id,source,path,state,completed_at,last_error,result}' "$tmp/inv"
        return
      fi
    done
    sleep 4
  done
  printf 'Missing fresh scheduled %s receipt for %s\n' "$state" "$path" >&2
  jq -c '.occurrences[]? | {status,reason,scheduled_for,invocation_id}' "$tmp/occ" >&2
  return 1
}
current_path /jobs/v2
echo 'Phase 1: v2 serves the scheduled route.'
wait_run "$(date -u +%s)" /jobs/v2 completed v2
serving "$v2"
private
g rollback "$slug" --to "$v1" --expected-current "$v2" --wait --reason 'synthetic cron rollback drill' >"$tmp/rollback"
serving "$v1"
current_path /jobs/v2
echo 'Phase 2: v1 is live but the same cron still points to the newer route.'
wait_run "$(date -u +%s)" /jobs/v2 failed v1
serving "$v1"
private
g cron update "$cron" --path /jobs/v1 >"$tmp/update"
current_path /jobs/v1
echo 'Phase 3: updating only the schedule path restores execution on v1.'
wait_run "$(date -u +%s)" /jobs/v1 completed v1
serving "$v1"
echo 'PASS: same cron, scheduled success → 404 after rollback → scheduled success without redeploy.'
