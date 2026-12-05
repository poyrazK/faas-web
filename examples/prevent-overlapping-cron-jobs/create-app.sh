#!/usr/bin/env bash
# Only a new, internal app receipt permits the caller to start its first deploy.
set -euo pipefail
slug="${1:?Pass a new disposable app name}"
if [[ ! "$slug" =~ ^[a-z][a-z0-9-]{1,38}[a-z0-9]$ ]]; then
  printf 'Use a 3 to 40 character app name with lowercase letters, digits or hyphens.\n' >&2
  exit 1
fi
token="${FAAS_TOKEN:-${GREGALE_TOKEN:-}}"
if [[ -z "$token" ]]; then
  printf 'Set FAAS_TOKEN to a deploy-capable token for your test workspace.\n' >&2
  exit 1
fi
umask 077
receipt="$(mktemp "${TMPDIR:-/tmp}/gregale-cron-overlap.XXXXXX")"
trap 'rm -f -- "$receipt"' EXIT
http="$(curl --disable --silent --show-error --max-time 30 --output "$receipt" \
  --write-out '%{http_code}' --request POST \
  --header "Authorization: Bearer $token" --header 'Content-Type: application/json' \
  --data-binary "$(jq -cn --arg slug "$slug" '{slug:$slug,type:"app",visibility:"internal"}')" \
  https://api.gregale.dev/v1/apps)"
if [[ "$http" != 201 ]]; then
  printf 'App creation returned HTTP %s. No deploy started; inspect the app before retrying.\n' "$http" >&2
  exit 1
fi
jq -er --arg slug "$slug" '
  select(.slug == $slug and .visibility == "internal" and (.id | type) == "string")
  | .id | select(length > 0)
' "$receipt"
