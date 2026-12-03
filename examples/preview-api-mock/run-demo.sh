#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
: "${GREGALE_TOKEN:?Export a key for a disposable Gregale workspace}"
export GREGALE_API=https://api.gregale.dev
for bin in gregale jq curl openssl; do command -v "$bin" >/dev/null; done
umask 077
tmp=$(mktemp -d)
export XDG_STATE_HOME="$tmp/state"
parent=dot-preview-mock-$(openssl rand -hex 7)
preview=pr-1-$parent
parent_id= preview_id=
uuid='strings | select(test("^[0-9a-f]{32}$|^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$"))'
g(){ gregale --non-interactive --json "$@"; }
api(){
  local method=$1 path=$2 payload=$3
  curl -q -sS --max-time 35 --config - --request "$method" --json "$payload" \
    --output "$tmp/api" --write-out '%{http_code}' "$GREGALE_API$path" <<AUTH
header = "Authorization: Bearer $GREGALE_TOKEN"
AUTH
}
same_app(){
  g app get "$1" | jq -e --arg slug "$1" --arg id "$2" '.slug==$slug and .id==$id' >/dev/null
}
remove_app(){
  local slug=$1 id=$2
  if same_app "$slug" "$id"; then g app delete "$slug" --yes >"$tmp/delete" 2>"$tmp/delete.err" || true; fi
  if ! g app get "$slug" >"$tmp/state.json" 2>"$tmp/state.err" && jq -e '.status==404' "$tmp/state.err" >/dev/null; then
    printf 'Cleanup verified: %s gone\n' "$slug"
  else
    printf 'Cleanup unverified: %s (%s)\n' "$slug" "$id" >&2
    return 1
  fi
}
cleanup(){
  local rc=$?
  trap - EXIT
  trap '' INT TERM
  set +e
  if [[ -n "$preview_id" ]]; then remove_app "$preview" "$preview_id" || rc=1; fi
  if [[ -n "$parent_id" ]]; then remove_app "$parent" "$parent_id" || rc=1; fi
  rm -rf "$tmp"
  exit "$rc"
}
trap cleanup EXIT
trap 'printf "Demo stopped near line %s.\n" "$LINENO" >&2' ERR
trap 'exit 130' INT
trap 'exit 143' TERM

printf 'Reserving disposable parent %s\n' "$parent"
code=$(api POST /v1/apps "$(jq -nc --arg slug "$parent" '{slug:$slug,type:"app",require_authn:false}')")
[[ "$code" == 201 ]] || { echo "Parent creation returned HTTP $code" >&2; exit 1; }
parent_id=$(jq -er --arg slug "$parent" 'select(.slug==$slug)|.id|'"$uuid" "$tmp/api")
same_app "$parent" "$parent_id"
code=$(api POST "/v1/apps/$parent/previews" '{"pr_number":1,"ttl_hours":1}')
[[ "$code" == 201 ]] || { echo "Preview creation returned HTTP $code" >&2; jq -c '{status,code,title,detail}' "$tmp/api" >&2; exit 1; }
preview_id=$(jq -er --arg slug "$preview" --arg parent "$parent" 'select(.slug==$slug and .preview_of_slug==$parent and .preview_pr_number==1)|.id|'"$uuid" "$tmp/api")
url=$(jq -er --arg slug "$preview" '.url|select(.==("https://"+$slug+".gregale.app") or .==("https://"+$slug+".gregale.dev"))' "$tmp/api")
host=${url#https://}
same_app "$preview" "$preview_id"
g deploy --name "$preview" --path "$PWD/app" --source=worktree --no-require-authn --rollout immediate --wait --yes >"$tmp/deploy"
deployment=$(jq -er --arg id "$preview_id" 'select(.app_id==$id and .status=="live")|.id|'"$uuid" "$tmp/deploy")
serving(){
  g release traffic status "$preview" | jq -e --arg id "$deployment" \
    '[.deployments[]|select(.traffic_percent>0)|[.id,.traffic_percent]] == [[$id,100]]' >/dev/null
}
orders='{"orders":[{"id":"demo-1042","status":"shipped"}]}'
unavailable='{"error":"orders temporarily unavailable"}'
origin_get='{"source":"demo-app","path":"/api/orders","method":"GET"}'
origin_post='{"source":"demo-app","path":"/api/orders","method":"POST"}'
probe(){
  local method=$1 expected=$2 body=$3 code
  code=$(curl -q -sS --max-time 30 --request "$method" --output "$tmp/body" \
    --write-out '%{http_code}' "$url/api/orders")
  printf '%s /api/orders -> HTTP %s\n' "$method" "$code"
  [[ "$code" == "$expected" ]]
  jq -e --argjson expected "$body" '.==$expected' "$tmp/body" >/dev/null
}
page(){
  curl -q -fsS --max-time 30 "$url/" -o "$tmp/html"
  cmp "$tmp/html" app/index.html
}
serving
page
probe GET 404 "$origin_get"
same_app "$preview" "$preview_id"
g edge rule create --app "$preview" --kind respond --match-host "$host" --match-path /api/orders \
  --match-method GET --respond-status 200 --respond-body "$orders" >"$tmp/rule"
rule=$(jq -er --arg host "$host" 'select(.kind=="respond" and .match_host==$host and .match_path=="/api/orders" and .match_methods==["GET"])|.id|'"$uuid" "$tmp/rule")
probe GET 200 "$orders"
probe POST 404 "$origin_post"
same_app "$preview" "$preview_id"
g edge rule update "$rule" --app "$preview" --kind respond \
  --respond-status 503 --respond-body "$unavailable" >"$tmp/rule"
probe GET 503 "$unavailable"
same_app "$preview" "$preview_id"
g edge rule update "$rule" --app "$preview" --disable >"$tmp/rule"
jq -e --arg id "$rule" '.id==$id and .enabled==false' "$tmp/rule" >/dev/null
probe GET 404 "$origin_get"
page
serving
echo 'PASS: exact JSON responses, method scope, app fallback, and unchanged preview deployment.'
