**A deployment health check asks whether the new revision is ready to serve requests before users reach it.** On Gregale, set the check to an application endpoint such as `GET /readyz`. A build can succeed and still fail this check. If you stage a replacement at 0% traffic, the release that was already serving stays in place while you investigate.

[Download the FastAPI starter](/examples/deployment-health-checks.zip) and follow along with the [Gregale CLI](/docs/install), `jq` and `curl`. Use a **new disposable app** with no production secrets or resources. The demo returns only synthetic data; the public test URL is intentional.

## 1. Give the app a readiness endpoint

The starter points Gregale at an app-owned endpoint and listens on the port supplied by the platform:

```yaml
hosting:
  start: uvicorn main:app --host 0.0.0.0 --port $PORT
  health: /readyz
```

Return `200` when the app can serve and `503` while it cannot. Make this route lightweight and keep it outside login redirects. Return only a readiness signal, not dependency credentials or error details. In the demo, the file `release.txt` picks which revision the app returns and whether its readiness route fails.

## 2. Deploy a known good revision

Run from the extracted starter directory. Pick an unused app name and confirm that the dry run proposes **adding** an app. Stop if it names an existing one.

```bash
set -euo pipefail
APP="ready-demo-$(date +%s)"
RECEIPTS="$(mktemp -d)"
g() { gregale --non-interactive --json "$@"; }
d() { g deploy --name "$APP" --path . --source=worktree --no-require-authn "$@"; }

printf 'v1\n' > release.txt
d --dry-run | jq -e '
  .blocking == false and any(.diff.changes[]; .field == "app" and .kind == "add")'
g deploy --name "$APP" --path . --no-require-authn --create-only |
  jq -e --arg app "$APP" '.slug == $app and .status == "ready"'
APP_ID="$(g app get "$APP" | jq -er '.id')"
same_app() { g app get "$APP" | jq -e --arg id "$APP_ID" '.id == $id' >/dev/null; }
same_app
d --wait --yes --rollout immediate > "$RECEIPTS/v1.json"
A="$(jq -er '.id' "$RECEIPTS/v1.json")"
URL="$(jq -er '.app_url' "$RECEIPTS/v1.json")"
curl -fsS "$URL/version" | jq -e '.release == "v1"'
```

The dry-run assertion checks for a new app rather than an update. The later identity checks stop the demo if the slug no longer points to the app you reserved. Keep the deployment ID and the stable URL. The `/version` response is the proof that the application answered. A generic health URL or a build-success message alone cannot tell you which revision actually ran.

## 3. Reject a broken candidate

The deliberately broken revision builds normally, starts Uvicorn, and answers `GET /readyz` with HTTP 503. Stage it without shifting traffic.

```bash
same_app
printf 'broken\n' > release.txt
if d --yes --no-traffic --wait; then
  echo "Unexpected success. Do not promote this revision." >&2
  exit 1
fi
```

Expect the deploy to fail at startup, not during the build. A nonzero CLI exit alone isn't proof of a health-check failure. Find the failed attempt for this app, inspect that exact deployment ID, and check the live app separately:

```bash
gregale release list --app "$APP" --failed-only --limit 10
# Set FAILED to the ID of the failed candidate shown above.
gregale deployment "$FAILED" --app "$APP"
gregale release traffic status "$APP"
curl -fsS "$URL/version" | jq -e '.release == "v1"'
```

In the hosted demo, Gregale reported `app_startup_timeout` and recorded `/readyz` and `last status 503` in the deployment error. Read the full error: the timeout code alone does not tell you whether the app answered at all.

## 4. Verify the fixed revision before promoting

```bash
same_app
printf 'v2\n' > release.txt
d --yes --no-traffic --wait > "$RECEIPTS/v2.json"
B="$(jq -er '.id' "$RECEIPTS/v2.json")"
g release verify "$B" --app "$APP" --path /version |
  jq -e --arg id "$B" '.verified and .deployment_id == $id
    and .http_status == 200 and (.body | fromjson | .release) == "v2"'
gregale release traffic status "$APP"
curl -fsS "$URL/version" | jq -e '.release == "v1"'
```

The exact-deployment check should return v2 while the stable URL still returns v1. For this disposable app only, move traffic directly to the verified revision. The guard refuses the cutover if the original revision no longer serves all traffic.

```bash
same_app
g release traffic promote --app "$APP" --release "$B" --if-serving "$A"
gregale release traffic status "$APP"
curl -fsS "$URL/version" | jq -e '.release == "v2"'
same_app
gregale app delete "$APP"
```

On a real app, keep application-level checks and traffic verification separate. A readiness check is not a smoke test for your business logic, a runtime liveness monitor, or a rollback for database side effects.

See [FastAPI deployment](/docs/deploy-fastapi), [deploy troubleshooting](/docs/troubleshooting), and [how to verify which version is running in production](/articles/verify-production-deployment).
