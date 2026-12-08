#!/usr/bin/env bash
# Verify traffic for the single-environment disposable rehearsal app.
set -euo pipefail
app="${1:?Pass the disposable app slug}"
baseline="${2:?Pass the exact baseline deployment ID}"
gregale --non-interactive --json release traffic status "$app" |
  jq -e --arg app "$app" --arg baseline "$baseline" '
    .app == $app and .total_percent == 100
    and ([.deployments[] | select(.id == $baseline)] |
         length == 1 and .[0].status == "live" and .[0].traffic_percent == 100)
    and all(.deployments[] | select(.id != $baseline); .traffic_percent == 0)
  '
