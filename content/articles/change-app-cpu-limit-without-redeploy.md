On Gregale, you can change a running app's CPU cap without rebuilding or redeploying it. The important part is verifying that the compute node applied the change, not just that the dashboard saved it. In a disposable production test, we lowered a live app from **500 to 250 millicores**, then restored 500. The same deployment and app process served all three phases.

A CPU cap limits how much CPU time the process can consume. It does not change the number of virtual CPUs the guest sees. This guide does **not** test changing RAM, changing the guest vCPU count, or moving an instance to another machine.

## Deploy a small test app

Download the [CPU cap starter](/examples/change-live-cpu-limit.zip) into a clean directory. Use a disposable Pro or Scale workspace for this example because it keeps one instance warm. A warm instance uses compute allowance; remove it after the drill. Set `FAAS_TOKEN` to a token for that workspace. Never reuse an existing app.

The starter exposes a process marker at `/ready` and a token-protected measurement at `/measure`. The measurement is bounded and processes no user data. These commands use Bash, curl, jq, and OpenSSL.

```bash
export GREGALE_TOKEN="${FAAS_TOKEN:?Set a disposable workspace token}"
export GREGALE_API_URL=https://api.gregale.dev FAAS_API=https://api.gregale.dev
g() { gregale --non-interactive --json "$@"; }
api() {
  curl --disable -fsS --max-time 25 \
    -H "Authorization: Bearer $FAAS_TOKEN" "$FAAS_API$1"
}
RECEIPTS="$(mktemp -d /tmp/gregale-cpu-cap.XXXXXXXX)"
APP="demo-livecpu-$(openssl rand -hex 7)"
HTTP="$(jq -cn --arg app "$APP" '{slug:$app,type:"app",visibility:"public"}' |
  curl --disable -sS --max-time 25 -o "$RECEIPTS/app.json" -w '%{http_code}' \
    -H "Authorization: Bearer $FAAS_TOKEN" -H 'Content-Type: application/json' \
    --data-binary @- "$FAAS_API/v1/apps")"
```

Stop unless the create request returned **HTTP 201**. It must be a newly created app. Keep the receipt, and recheck its app ID before every settings change or cleanup:

```bash
[[ "$HTTP" == 201 ]] || exit 1
APP_ID="$(jq -er --arg slug "$APP" 'select(.slug==$slug and .visibility=="public")|.id' "$RECEIPTS/app.json")"
owned() {
  api "/v1/apps/$APP" |
    jq -e --arg app "$APP" --arg id "$APP_ID" '.slug==$app and .id==$id' >/dev/null
}
owned || exit 1
MEASURE_TOKEN="$(openssl rand -hex 32)"
printf 'MEASURE_TOKEN=%s\n' "$MEASURE_TOKEN" | g env set --app "$APP" --from-stdin
g app update "$APP" --visibility public --public-auth open --no-require-authn \
  --ram 256 --min 1 --max-concurrency 1 --cpu-millicores 500
g deploy --name "$APP" --source=worktree --no-wait --yes > "$RECEIPTS/deploy.json"
DEPLOYMENT="$(jq -er --arg app "$APP_ID" 'select(.app_id==$app)|.id' "$RECEIPTS/deploy.json")"
URL="$(g release wait "$DEPLOYMENT" --app "$APP" --timeout 4m |
  jq -er --arg id "$DEPLOYMENT" 'select(.id==$id and .status=="live" and .traffic_percent==100)|.hosting_receipt.app_url')"
[[ "$URL" == "https://$APP.gregale.app" || "$URL" == "https://$APP.gregale.dev" ]] || exit 1
```

## Prove the new cap reached the running process

Take a baseline before changing anything. Use only the random demo token on the public fixture, not your Gregale API token.

```bash
curl --disable -fsS "$URL/ready"
curl --disable -fsS -H "Authorization: Bearer $MEASURE_TOKEN" "$URL/measure"
api "/v1/apps/$APP/deployments?limit=10" | jq '[.items[].id]'
api "/v1/apps/$APP/policy/status" | jq '.cpu_limit'
```

The demo spends about 250 ms of CPU time and reports how long that took in wall time. Record the process marker, deployment ID and current CPU-policy revision. Lower the cap:

```bash
owned || exit 1
g app update "$APP" --cpu-millicores 250
api "/v1/apps/$APP" | jq '.cpu_millicores'
api "/v1/apps/$APP/policy/status?wait=10s" | jq '.cpu_limit'
```

The first read shows the saved setting. The second tells you whether the live compute node applied it. Wait for a newer `desired_revision`, an `active` state, and all serving nodes counted as applied. If the status stays pending or unverified, don't treat the saved value as proof. Repeat the baseline reads and confirm the deployment list and process marker did not change. Then restore 500 millicores and repeat the same checks.

## What we verified on Gregale

We ran this fixture on a single warm production test instance with 256 MB RAM. Each wall-time value below is the median of three tiny measurements, not a general performance benchmark.

| CPU cap | Median wall time for about 250 ms of CPU work | Deployment and process |
| ------- | --------------------------------------------- | ---------------------- |
| 500m    | 0.482 s                                       | Same                   |
| 250m    | 0.948 s                                       | Same                   |
| 500m    | 0.447 s                                       | Same                   |

Both changes reported a new active CPU-policy revision with one serving node applied. The deployment ID, deployment list and process marker stayed unchanged. No RAM change or application redeploy was used to apply either cap.

When you're done, verify the app's saved identity again and delete only the disposable app. Remove the local receipts when you no longer need them.
