#!/usr/bin/env bash
set -euo pipefail

fail() { printf '%s\n' "$*" >&2; exit 1; }
scratch=$(mktemp -d)
trap 'rm -rf -- "$scratch"' EXIT

case "${1:-}" in
  private-digest)
    [[ $# == 2 && $2 =~ ^ghcr\.io/([a-z0-9][a-z0-9._/-]*)@(sha256:[a-f0-9]{64})$ ]] ||
      fail 'Usage: bash probe.sh private-digest ghcr.io/owner/package@sha256:...'
    package=${BASH_REMATCH[1]}
    digest=${BASH_REMATCH[2]}
    # No Docker credential lookup, curlrc, cookies, or user credentials.
    status=$(curl -q --silent --show-error --max-time 20 --proto '=https' \
      --output "$scratch/token" --write-out '%{http_code}' --get https://ghcr.io/token \
      --data-urlencode service=ghcr.io --data-urlencode "scope=repository:$package:pull")
    case "$status" in
      401|403) echo "Anonymous token denied (HTTP $status)"; exit 0 ;;
      200) ;;
      *) fail "Unexpected token endpoint HTTP $status; privacy was not verified." ;;
    esac
    anonymous_token=$(jq -er '(.token // .access_token) | strings | select(test("^[A-Za-z0-9._~+/=-]+$"))' "$scratch/token")
    status=$(printf 'header = "Authorization: Bearer %s"\n' "$anonymous_token" |
      curl -q --silent --show-error --max-time 20 --proto '=https' --config - \
        --header 'Accept: application/vnd.oci.image.manifest.v1+json, application/vnd.docker.distribution.manifest.v2+json, application/vnd.oci.image.index.v1+json, application/vnd.docker.distribution.manifest.list.v2+json' \
        --output /dev/null --write-out '%{http_code}' "https://ghcr.io/v2/$package/manifests/$digest")
    case "$status" in
      401|403) echo "Anonymous pull denied (HTTP $status)" ;;
      200) fail 'Anonymous pull succeeded. Stop and check the package visibility.' ;;
      *) fail "Unexpected manifest HTTP $status; privacy was not verified." ;;
    esac
    ;;
  stable-v1)
    [[ $# == 2 && $2 =~ ^https://[A-Za-z0-9.-]+/?$ ]] ||
      fail 'Usage: bash probe.sh stable-v1 https://your-disposable-app-hostname'
    url="${2%/}/version"
    # This must be an app-access credential for this exact hostname, not a
    # platform management or registry credential.
    if [[ -n ${APP_ACCESS_TOKEN:-} ]]; then
      [[ $APP_ACCESS_TOKEN =~ ^[A-Za-z0-9._~+/=-]+$ ]] || fail 'Invalid app access token format.'
      status=$(printf 'header = "Authorization: Bearer %s"\n' "$APP_ACCESS_TOKEN" |
        curl -q --silent --show-error --max-time 45 --proto '=https' --config - \
          --output "$scratch/body" --write-out '%{http_code}' "$url")
    else
      status=$(curl -q --silent --show-error --max-time 45 --proto '=https' \
        --output "$scratch/body" --write-out '%{http_code}' "$url")
    fi
    [[ $status == 200 ]] || fail "Stable hostname returned HTTP $status; check its existing access requirements."
    jq -e 'type == "object" and .revision == "v1" and .credential_present == false' "$scratch/body" >/dev/null ||
      fail 'Stable hostname did not return the expected v1 fixture response.'
    echo 'Stable hostname is serving v1.'
    ;;
  *) fail 'Usage: bash probe.sh {private-digest|stable-v1} TARGET' ;;
esac
