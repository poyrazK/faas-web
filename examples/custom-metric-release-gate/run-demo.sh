#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
: "${GREGALE_TOKEN:?Export a key for a disposable Gregale workspace}"
export GREGALE_API=https://api.gregale.dev
for cmd in gregale curl jq openssl; do command -v "$cmd" >/dev/null; done
umask 077
tmp=$(mktemp -d)
slug=dot-checkout-gate-$(openssl rand -hex 7)
id=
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
  --json "$(jq -nc --arg slug "$slug" '{slug:$slug,type:"app",require_authn:false}')" "$GREGALE_API/v1/apps" <<AUTH
header = "Authorization: Bearer $GREGALE_TOKEN"
AUTH
)
[[ "$status" == 201 ]] || { echo "No fresh app receipt, HTTP $status" >&2; exit 1; }
id=$(jq -er --arg slug "$slug" 'select(.slug==$slug and .require_authn==false)|.id|'"$uuid" "$tmp/create")
printf 'Verified disposable app %s (%s)\n' "$slug" "$id"


api(){
  local method=$1 path=$2 expected=$3 body=${4:-} code
  local extra=()
  if [[ -n "$body" ]]; then extra=(--json "$body"); fi
  code=$(curl -q -sS --max-time 25 --config - --request "$method" "${extra[@]}" \
    --output "$tmp/api" --write-out '%{http_code}' "$GREGALE_API$path" <<AUTH
header = "Authorization: Bearer $GREGALE_TOKEN"
AUTH
  )
  if [[ "$code" != "$expected" ]]; then
    echo "$method $path: HTTP $code (wanted $expected)" >&2
    jq -c '{status,code,title,detail}' "$tmp/api" >&2 || true
    return 1
  fi
}
same_app
metric=demo_checkout_recorded
gate=checkout-recorded
api POST "/v1/apps/$slug/release-gates" 201 \
  '{"name":"checkout-recorded","kind":"custom_metric","metric":"demo_checkout_recorded","comparison":"below","threshold":0.5,"min_samples":3}'
jq -e --arg gate "$gate" --arg metric "$metric" \
  '.name==$gate and .kind=="custom_metric" and .metric==$metric and .threshold==0.5 and .min_samples==3' "$tmp/api" >/dev/null
echo 'Verified custom-metric release gate'
cp -a app "$tmp/source"
deploy(){
  local receipt=$1
  same_app
  g deploy --name "$slug" --path "$tmp/source" --source=worktree --no-require-authn \
    --rollout immediate --rollback-on-5xx --wait --yes >"$receipt"
  jq -e --arg id "$id" '.app_id==$id and .status=="live"' "$receipt" >/dev/null
}
deploy "$tmp/v1"
v1=$(jq -er '(.deployment_id // .id)|'"$uuid" "$tmp/v1")
url=$(jq -er --arg host "https://$slug.gregale.app" '.app_url|select(.==$host or .==($host+"/"))' "$tmp/v1")
url=${url%/}
checkout(){
  local order result
  order=$(cat /proc/sys/kernel/random/uuid 2>/dev/null || uuidgen)
  curl -qfsS --max-time 15 -X POST --output "$tmp/checkout" --write-out '%{http_code}' "$url/checkout/$order" |
    grep -qx 200
  result=$(curl -qfsS --max-time 15 "$url/orders/$order")
  jq -ec --slurpfile checkout "$tmp/checkout" '
    select(.demo=="synthetic-checkout" and (.revision=="v1" or .revision=="v2")
      and .revision==$checkout[0].revision and $checkout[0].demo==.demo
      and $checkout[0].accepted==true and (.recorded|type)=="boolean")' <<<"$result"
}
record(){
  local observation=$1 value
  value=$(jq -ec 'if .recorded then 1 else 0 end' <<<"$observation")
  api PUT "/v1/apps/$slug/custom-metrics/$metric" 204 "{\"value\":$value}"
}
good=$(checkout)
jq -e '.revision=="v1" and .recorded' <<<"$good" >/dev/null
record "$good"
echo 'v1: checkout 200, synthetic order confirmed'
printf 'v2\n' >"$tmp/source/revision.txt"
deploy "$tmp/v2"
v2=$(jq -er '(.deployment_id // .id)|'"$uuid" "$tmp/v2")
[[ "$v2" != "$v1" ]]
jq -e --arg url "$url" '.app_url==$url or .app_url==($url+"/")' "$tmp/v2" >/dev/null
bad=$(checkout)
jq -e '.revision=="v2" and .recorded==false' <<<"$bad" >/dev/null
record "$bad"
echo 'v2: checkout still 200, synthetic order missing'
deadline=$((SECONDS+480))
until (( SECONDS >= deadline )); do
  api GET "/v1/deployments/$v2" 200
  if jq -e --arg id "$id" --arg v1 "$v1" --arg gate "$gate" '
    .app_id==$id and .rollout_decision.rule=="abort_post_release_gate" and
    .rollout_decision.stable_deployment_id==$v1 and
    ((.rollout_decision.rollback_skipped // "")=="") and
    any(.rollout_decision.gates[]?; .name==$gate and .kind=="custom_metric" and
        .passed==false and (.not_judged!=true) and .samples>=3 and .observed<.bound and .bound==0.5)
    ' "$tmp/api" >/dev/null; then
    jq -c '.rollout_decision|{rule,stable_deployment_id,gates}' "$tmp/api"
    final=$(checkout)
    jq -e '.revision=="v1" and .recorded' <<<"$final" >/dev/null
    echo 'PASS: Gregale recorded a failed custom-metric gate and v1 recorded an order again on the same URL.'
    exit 0
  fi
  sleep 8
  current=$(checkout)
  # Stop pushing bad samples as soon as the rollback serves v1.
  if jq -e '.revision=="v2" and .recorded==false' <<<"$current" >/dev/null; then record "$current"; fi
done
echo 'No matching rollback decision before the deadline; no hosted pass.' >&2
jq -c '{id,status,rollout_state,rollout_decision}' "$tmp/api" >&2
exit 1
