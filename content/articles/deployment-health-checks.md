**A health check keeps a broken release away from your visitors.** You give Gregale one address
in your app that says "I'm ready". A new version gets no visitors until that address answers
with `200`. Until then, the old version keeps working.

We released a broken version of a small shop on December 26, 2026, and a script visited the shop
the whole time:

| Release                                      | What happened                                                                                                         | What visitors got                  |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| A version that can't reach its database      | Refused after 61 seconds: "your app didn't become ready in time"                                                      | 100 of 100 visits, old version     |
| The fixed version                            | Ready, and online after 25 seconds                                                                                    | The new version, step by step      |
| Another broken app, with **no** check set up | It started, so it went on to its first 1% of the visits. Its own check said `503`, but nobody had told Gregale to ask | Some would have met the broken one |

The last row is why this page exists. All three builds were fine.

## Set it up

Add an address to your app that answers `200` when it can work, and `503` when it can't. Then
name it in `gregale.yaml`:

```yaml
hosting:
  health: /readyz
```

That's all. The next `gregale deploy` uses it. For one release you can also write
`gregale deploy --healthcheck-path /readyz`.

If you name nothing, Gregale only checks that your app accepts connections. An app that starts
but can't do its work passes that.

## What belongs in the check

| Good                                                | Better left out                                                  |
| --------------------------------------------------- | ---------------------------------------------------------------- |
| "Can I reach the database?" with a short time limit | Calls to other companies. Their bad day would block your release |
| "Are the settings I need there?"                    | Slow work, such as a big query                                   |
| A plain `200` or `503`                              | A login, a redirect or a password                                |
|                                                     | Error details. The address is public                             |

Don't use `/` for it. While your app sleeps, Gregale answers the check itself, so your visitors
would never see your start page.

**A green check doesn't prove that the app is right.** It says "ready", and nothing about your
prices. A checkout page that is broken passes it. For that, Gregale compares the errors of the
new version with the old one while it gets its first visitors:
[releases that go back by themselves](/articles/canary-deploys).

## If your app is slow to start

By default an app has 30 seconds to get ready, and 15 on Free. A big framework or a model may
need more:

```yaml
lifecycle:
  startup_deadline_s: 60
```

| Plan  | Without a setting | The most you can set |
| ----- | ----------------: | -------------------: |
| Free  |              15 s |                 30 s |
| Hobby |              30 s |                 30 s |
| Pro   |              30 s |                 60 s |
| Scale |              30 s |                120 s |

## While the app runs

The first check happens once, at the start. Two more look after the running app:

- **Can it take work right now?** Set `hosting.readiness_probe.path`. A copy of your app that
  fails three times in a row gets no more visitors until it answers again. It isn't restarted.
- **Is it still alive?** This one is always on for web apps. If the app doesn't answer three
  times in a row, Gregale throws that copy away and starts a fresh one for the next visitor.

[All settings](/docs/health-checks).

## Try it yourself

This is a complete drill with a small FastAPI app. It releases a good version, a broken one and
a fixed one, and proves after each step which version is online.
[Download the example](/examples/deployment-health-checks.zip). You need the
[Gregale CLI](/docs/install), `jq`, `curl` (7.82 or newer) and `openssl`. It creates a **new app**
and deletes it at the end. The app's address is public and shows only made-up data.

### 1. Look at the ready address

The example names its own address and listens on the port that Gregale gives it:

```yaml
hosting:
  start: uvicorn main:app --host 0.0.0.0 --port $PORT
  health: /readyz
```

The file `release.txt` decides which version the app shows, and whether its check fails.

### 2. Release a good version

Run these blocks in the same Bash session from the extracted starter directory. Export a Gregale API key with permission to create, deploy and delete a test app as `GREGALE_TOKEN`. Use a test workspace, not a shared production workspace. The create request must return HTTP 201 for a fresh app; a name conflict stops the drill.

```bash
set -euo pipefail
: "${GREGALE_TOKEN:?Export a Gregale API key for the test workspace}"
APP="ready-demo-$(openssl rand -hex 8)"
RECEIPTS="$(mktemp -d)"
g() { gregale --non-interactive --json "$@"; }
d() { g deploy --name "$APP" --path . --source=worktree --no-require-authn "$@"; }

printf 'v1\n' > release.txt
CREATE_STATUS="$(curl --silent --show-error --max-time 30 --config - \
  --output "$RECEIPTS/app.json" --write-out '%{http_code}' \
  --json "$(jq -nc --arg slug "$APP" '{slug: $slug, type: "app", require_authn: false}')" \
  https://api.gregale.dev/v1/apps <<EOF
header = "Authorization: Bearer $GREGALE_TOKEN"
EOF
)"
if [[ "$CREATE_STATUS" != 201 ]]; then
  printf 'App was not reserved (HTTP %s). Stop here.\n' "$CREATE_STATUS" >&2
  exit 1
fi
APP_ID="$(jq -er --arg app "$APP" 'select(.slug == $app) | .id' "$RECEIPTS/app.json")"
same_app() { g app get "$APP" | jq -e --arg id "$APP_ID" '.id == $id' >/dev/null; }
serving_only() {
  g release traffic status "$APP" | jq -e --arg id "$1" '
    [.deployments[] | select(.traffic_percent > 0) | [.id, .traffic_percent]] == [[$id, 100]]'
}
same_app
d --wait --yes --rollout immediate > "$RECEIPTS/v1.json"
A="$(jq -er --arg app "$APP_ID" '
  select(.app_id == $app and .status == "live" and .traffic_percent == 100) | .id
' "$RECEIPTS/v1.json")"
URL="$(jq -er '.app_url' "$RECEIPTS/v1.json")"
curl -fsS "$URL/version" | jq -e '.release == "v1"'
```

The create response supplies the new app ID. The later identity checks stop the demo if the slug no longer points to that app. Keep the deployment ID and the stable URL. The `/version` response is the proof that the application answered. A generic health URL or a build-success message alone cannot tell you which revision actually ran.

### 3. Release a broken version

The deliberately broken revision builds normally, starts Uvicorn, and answers `GET /readyz` with HTTP 503. Stage it without shifting traffic.

```bash
same_app
printf 'broken\n' > release.txt
if d --yes --no-traffic --wait > "$RECEIPTS/broken.json"; then
  echo "Unexpected success. Do not promote this revision." >&2
  exit 1
fi
```

Expect the deploy to fail at startup, not during the build. Use the receipt from this invocation, not failure history. Stop if it does not prove that this candidate failed its readiness check.

```bash
FAILED="$(jq -er --arg app "$APP_ID" --arg original "$A" '
  select(.app_id == $app and .id != $original
    and .status == "failed" and .traffic_percent == 0
    and .error_code == "app_startup_timeout"
    and ((.error // "") | contains("at /readyz") and contains("last status 503")))
  | .id
' "$RECEIPTS/broken.json")"
gregale deployment "$FAILED" --app "$APP"
serving_only "$A"
curl -fsS "$URL/version" | jq -e '.release == "v1"'
```

In the hosted demo, Gregale reported `app_startup_timeout` and recorded `/readyz` and `last status 503` in the deployment error. Read the full error: the timeout code alone does not tell you whether the app answered at all.

### 4. Check the fixed version, then switch

```bash
same_app
printf 'v2\n' > release.txt
d --yes --no-traffic --wait > "$RECEIPTS/v2.json"
B="$(jq -er --arg app "$APP_ID" '
  select(.app_id == $app and .status == "live" and .traffic_percent == 0) | .id
' "$RECEIPTS/v2.json")"
g release verify "$B" --app "$APP" --path /version |
  jq -e --arg id "$B" '.verified and .deployment_id == $id
    and .http_status == 200 and (.body | fromjson | .release) == "v2"'
serving_only "$A"
curl -fsS "$URL/version" | jq -e '.release == "v1"'
```

The exact-deployment check should return v2 while the stable URL still returns v1. For this disposable app only, move traffic directly to the verified revision. The guard refuses the cutover if the original revision no longer serves all traffic.

```bash
same_app
g release traffic promote --app "$APP" --release "$B" --if-serving "$A"
serving_only "$B"
curl -fsS "$URL/version" | jq -e '.release == "v2"'
same_app
gregale app delete "$APP"
```

On a real app, keep application-level checks and traffic verification separate. A readiness check is not a smoke test for your business logic, a runtime liveness monitor, or a rollback for database side effects.

## How other platforms compare

| Platform             | What a new version must pass before it gets visitors                                                                                                 |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Gregale**          | Your address answers 2xx within the start limit. Otherwise the release fails and the old version stays. After that it gets visitors in steps         |
| **Render**           | Your address answers 2xx or 3xx within 5 seconds. If that doesn't happen within 15 minutes, the release is canceled and the old version stays        |
| **Railway**          | Your address answers 2xx within 300 seconds, unless you set another limit. Railway now keeps checking after the release too                          |
| **Fly.io**           | Rolling, canary and blue-green releases wait for the checks you set up                                                                               |
| **Heroku**           | With Preboot (Standard and Performance dynos), visitors move about 3 minutes after the release. The Preboot page describes no check that can stop it |
| **Vercel**           | Deployment Checks hold a production release until they pass                                                                                          |
| **Google Cloud Run** | A startup probe (HTTP, TCP or gRPC) decides when a new container is ready                                                                            |

Checked on December 26, 2026:
[Render](https://render.com/docs/health-checks),
[Railway](https://docs.railway.com/deployments/healthchecks),
[Fly.io deploy strategies](https://docs.fly.io/reference/configuration) and
[health checks](https://docs.fly.io/reference/health-checks),
[Heroku Preboot](https://devcenter.heroku.com/articles/preboot),
[Vercel](https://vercel.com/docs/deployment-checks),
[Cloud Run](https://docs.cloud.google.com/run/docs/configuring/healthchecks).

## What it costs

Nothing. Health checks are part of every plan, Free included. See [pricing](/pricing).

## Related

- [Releases that go back by themselves](/articles/canary-deploys)
- [Test a new version in production before users get it](/articles/test-new-version-in-production-before-users)
- [Find out which version is online](/articles/verify-production-deployment)
- [A release that broke its MCP tools passed the health check](/articles/mcp-server-hosting#what-happens-if-a-new-release-cannot-list-its-tools)
- [How Gregale stays up](/features/reliability)
- [Docs: health checks and restarts](/docs/health-checks),
  [when a deploy fails](/docs/troubleshooting) and
  [FastAPI on Gregale](/docs/deploy-fastapi)
