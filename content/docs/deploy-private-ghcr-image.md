**Deploy a private GitHub Container Registry image on Gregale by its `sha256` digest.** Build and push a Linux/amd64 container to GHCR, let Gregale pull it with a read-only registry credential, and check the application response from that exact release. A second image can be staged at 0% traffic without replacing the serving version.

Use a disposable GitHub package and a new Gregale app for this walkthrough. It uses a tiny HTTP server and synthetic revision markers, not production credentials or data. The source is available below; the full private-GHCR hosted exercise has not yet been verified.

## Build two images and keep the package private

Download the [Dockerfile](/examples/private-ghcr-image/Dockerfile), [server.mjs](/examples/private-ghcr-image/server.mjs), and [publish.sh](/examples/private-ghcr-image/publish.sh) into one directory. The image has no application dependencies. Use a fresh package name, not an existing public package. GHCR creates new packages private by default; after pushing, confirm **Private** in the package settings. The repository's visibility alone is not a check of the package's visibility.

For GitHub Actions, put the three files at the root of a disposable repository, save this [manual workflow](/examples/private-ghcr-image/publish-workflow.yml) as `.github/workflows/private-ghcr.yml`, and run it from the **Actions** tab. It grants `packages: write` only to its build job and writes the two deployable digest references to the run summary. It does not deploy anything to Gregale. Outside Actions, use the GHCR publishing credential documented by [GitHub](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry). Use Docker Buildx and `jq`. Log in with Docker's `--password-stdin`, not a token in a command argument. Do not copy the publishing credential to Gregale. Then:

```bash
# Use a fresh, lowercase package path owned by your GitHub user or org.
IMAGE=ghcr.io/your-org/ghcr-example
V1=$(bash publish.sh "$IMAGE" v1)
V2=$(bash publish.sh "$IMAGE" v2)
printf '%s\n%s\n' "$V1" "$V2"
```

Each line is an immutable image reference, not a mutable tag. The script builds for `linux/amd64` and reads the digest from the push result. For the privacy check, download [probe.sh](/examples/private-ghcr-image/probe.sh) to the same directory. It makes anonymous registry requests without using Docker or its OS credential helpers.

```bash
bash probe.sh private-digest "$V1"
bash probe.sh private-digest "$V2"
```

Both should report an explicit anonymous denial. A network error or missing manifest does not count. The authenticated deployment later confirms each digest actually exists.

## Reserve a new app and save only its pull credential

The build credential pushes to GHCR. A different credential is used to pull: GitHub documents a classic personal access token with `read:packages` for this path. Its GitHub identity must have access to the package, with organization SSO authorization if required. The third credential is Gregale's own CLI authorization, which must allow creation of the example app, configuration of its registry credential and deployment.

Create a new standalone app first so a name collision cannot silently turn the example into a redeploy. The create endpoint fails if the name is taken. Use the same Gregale credential for this request and your CLI, and choose a fresh lowercase slug in an unlinked directory. This example keeps the new app's default access policy.

```bash
# Run in Bash. GREGALE_TOKEN is your CLI management credential, not an app-access token.
APP=your-unique-ghcr-test-app
[[ ${GREGALE_TOKEN:-} =~ ^[A-Za-z0-9._~+/-]+={0,2}$ ]] || {
  echo "Load the Gregale CLI credential before continuing." >&2
  exit 1
}
APP_ID=$(
  set -e -o pipefail
  payload=$(jq -nc --arg slug "$APP" '{slug: $slug, type: "app"}')
  printf 'header = "Authorization: Bearer %s"\n' "$GREGALE_TOKEN" |
    curl -q -fsS --max-time 25 --proto '=https' --config - \
      --header 'Content-Type: application/json' --data "$payload" https://api.gregale.dev/v1/apps |
    jq -er --arg app "$APP" 'select(.slug == $app and .type == "app" and (.project_id // "") == "") | .id | strings | select(length > 0)'
) || exit 1
```

If creation fails, choose another slug instead of retrying against an existing app. Load the GitHub pull credential through a secret manager. The following writes it to the reserved Gregale app through stdin, without logging Docker in or touching its saved credentials:

```bash
: "${GHCR_USER:?set GHCR_USER}"
: "${GHCR_READ_TOKEN:?load the read-only GHCR token}"
assert_app() {
  local current
  [[ -n ${APP_ID:-} ]] || return 1
  current=$(gregale --json app get "$APP") || return 1
  jq -e --arg app "$APP" --arg id "$APP_ID" \
    '.id == $id and .slug == $app and .type == "app" and (.project_id // "") == ""' \
    <<<"$current" >/dev/null
}
assert_app || { echo "App identity changed; stop here." >&2; exit 1; }
printf '%s\n' "$GHCR_READ_TOKEN" |
  gregale registry set --app "$APP" --registry ghcr.io --user "$GHCR_USER" --password-stdin || exit 1
unset GHCR_READ_TOKEN
```

The [registry credential reference](/docs/registry-credentials) explains write-only, app-scoped storage. Do not give the registry credential to the app as a runtime secret.

## Deploy v1 and check the app-owned response

Run the dry-run separately and confirm it names your disposable app, existing app target, and the exact v1 digest. Stop if it points to any other app, project or environment.

```bash
gregale deploy --app --name "$APP" --image "$V1" --dry-run
```

Only after reviewing the plan, execute the deployment. It must still resolve to the ID returned by app creation:

```bash
assert_app || { echo "App identity changed; stop here." >&2; exit 1; }
umask 077
gregale deploy --app --name "$APP" --image "$V1" --wait --json > v1-receipt.json || exit 1
DEPLOYMENT_V1=$(jq -er --arg id "$APP_ID" 'select(.app_id == $id and .status == "live") | .id | strings | select(length > 0)' v1-receipt.json) || exit 1
STABLE_URL=$(jq -er '.app_url | strings | select(length > 0)' v1-receipt.json) || exit 1
```

Use `release verify`, which checks the application's response from the exact deployment without making the app public:

```bash
gregale release verify "$DEPLOYMENT_V1" --app "$APP" --path /version \
  --expect-json '{"revision":"v1","credential_present":false}'
```

The response marker comes from the container, not an edge health response. The fixture also reports a boolean if known credential variables were accidentally injected. It never returns credential values. The marker is an application smoke check, not a substitute for matching the build digest. Keep both identifiers for the routing and digest check below.

## Stage v2 at 0% and check v1 is still serving

Preview the v2 digest and zero-traffic intent. Do not paste a deployment command before you've reviewed the plan.

```bash
gregale deploy --app --name "$APP" --image "$V2" --no-traffic --dry-run
```

After reviewing, recheck the immutable app ID before deploying:

```bash
assert_app || { echo "App identity changed; stop here." >&2; exit 1; }
gregale deploy --app --name "$APP" --image "$V2" --no-traffic --wait --json > v2-receipt.json || exit 1
DEPLOYMENT_V2=$(jq -er --arg id "$APP_ID" 'select(.app_id == $id and .status == "live" and .traffic_percent == 0) | .id | strings | select(length > 0)' v2-receipt.json) || exit 1
```

Check that the two releases belong to the same app, have the intended image digests, and have weights of 100% and 0%:

```bash
gregale --json release traffic status "$APP" | jq -e \
  --arg stable "$DEPLOYMENT_V1" --arg candidate "$DEPLOYMENT_V2" --arg app_id "$APP_ID" \
  --arg image_one "$V1" --arg image_two "$V2" '
    def matches($ref): .image_digest == $ref or .image_digest == ($ref | split("@")[-1]);
    (.deployments | map(select(.id == $stable)) | first) as $one |
    (.deployments | map(select(.id == $candidate)) | first) as $two |
    $one != null and $two != null and $one.app_id == $app_id and $two.app_id == $app_id and
    ($one | (.scope // "default") == "default" and .traffic_percent == 100 and matches($image_one)) and
    ($two | (.scope // "default") == "default" and .traffic_percent == 0 and matches($image_two))'
```

Then verify the candidate app route:

```bash
gregale release verify "$DEPLOYMENT_V2" --app "$APP" --path /version \
  --expect-json '{"revision":"v2","credential_present":false}'
```

The owner-authorized verification proves the candidate can answer, not what the stable hostname serves. Compare `STABLE_URL` from the v1 receipt with the app's stable URL in Gregale before sending any access credential. For a bearer-protected app, load its existing app access token as `APP_ACCESS_TOKEN`; never pass a GHCR or management token to the hostname. For an app that accepts requests from this client without a bearer token, leave it unset. Keep the existing access settings.

```bash
# Add APP_ACCESS_TOKEN through your secret manager only if the app requires it.
bash probe.sh stable-v1 "$STABLE_URL"
```

The check requires HTTP 200 and the exact v1 marker. It does not accept redirects or a v2 response. Do not promote as part of the trial. See [dark deployments](/docs/rollouts#dark-deployments) for guarded promotion.

Clean up the disposable app, package, and local receipts when done. Revoke the temporary GitHub pull token if it was made solely for this trial.

## Common questions

### Can Gregale deploy a private GHCR image without rebuilding it?

Yes. `gregale deploy --image ghcr.io/OWNER/IMAGE@sha256:DIGEST` pulls an existing OCI image instead of compiling your source. Supply a readable private-registry credential and use an image compatible with [Gregale's container runtime](/docs/container-compatibility).

### Does GitHub OIDC replace the GHCR pull token?

No. [GitHub Actions deploy authentication](/docs/deploy-from-github#github-actions) can authenticate a deploy to Gregale. It is separate from authentication to pull a private package from `ghcr.io`.

### Why does the private image pull return unauthorized?

Check that the pull identity can read this specific package, the token has `read:packages`, and any organization SSO requirements are satisfied. Confirm the app has a registry credential for `ghcr.io` and the deploy points at the exact package and digest you pushed.
