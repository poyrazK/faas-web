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

Each line is an immutable image reference, not a mutable tag. The script builds for `linux/amd64` and reads the digest from the push result. For the privacy check, use a fresh Docker config without saved credentials and inspect the digest remotely; it must be denied as unauthorized, not just fail with a network error:

```bash
anon_config=$(mktemp -d)
docker --config "$anon_config" buildx imagetools inspect "$V1"
# Expected: denied or unauthorized. A successful inspect means stop and check visibility.
rm -rf -- "$anon_config"
```

## Give Gregale only the pull credential

The build credential pushes to GHCR. A different credential is used to pull: GitHub documents a classic personal access token with `read:packages` for this path. Its GitHub identity must have access to the package, with organization SSO authorization if required. The third credential is Gregale's own CLI authorization, which must allow creation of the example app, configuration of its registry credential and deployment.

Use a separate Docker config so this credential does not overwrite an existing Docker login. Load `GHCR_READ_TOKEN` through your secret manager. Never put it in the Dockerfile, a GitHub workflow input that is printed, or the Gregale app's runtime environment.

```bash
: "${GHCR_USER:?set GHCR_USER}"
: "${GHCR_READ_TOKEN:?load the read-only GHCR token}"
umask 077
docker_config=$(mktemp -d)
trap 'rm -rf -- "$docker_config"' EXIT
printf '%s\n' "$GHCR_READ_TOKEN" |
  docker --config "$docker_config" login ghcr.io --username "$GHCR_USER" --password-stdin
unset GHCR_READ_TOKEN
```

The [Gregale registry credential reference](/docs/registry-credentials) explains the write-only app-scoped storage and how to replace or delete the credential. `deploy --image --docker-config` stores the credential on the chosen app for follow-up pulls. It is not a runtime secret; keep a usable pull credential configured if you expect to deploy again.

## Deploy v1 and check the app-owned response

Choose a new name and an unlinked working directory. Review the dry-run: it must create only the disposable app and target the exact v1 digest. Stop if it points at an existing app, project or production environment. The test does not require disabling app access protection.

```bash
APP=your-unique-ghcr-test-app
gregale deploy --app --name "$APP" --image "$V1" --docker-config "$docker_config" --dry-run
gregale deploy --app --name "$APP" --image "$V1" --docker-config "$docker_config" --json
```

Copy the accepted deployment UUID into `DEPLOYMENT_V1`. Record the app ID and serving release. Use `release verify`, which checks the application's response from the exact deployment without making the app public:

```bash
gregale release verify "$DEPLOYMENT_V1" --app "$APP" --path /version \
  --expect-json '{"revision":"v1","credential_present":false}'
```

The response marker comes from the container, not an edge health response. The fixture also reports a boolean if known credential variables were accidentally injected. It never returns credential values. The marker is an application smoke check, not a substitute for matching the build digest. Keep both identifiers for the routing and digest check below.

## Stage v2 at 0% and check v1 is still serving

Review the target again: it must be the same disposable app ID. Keep the app's existing access settings. Deploy the v2 digest with no traffic:

```bash
gregale deploy --app --name "$APP" --image "$V2" --docker-config "$docker_config" --no-traffic --dry-run
gregale deploy --app --name "$APP" --image "$V2" --no-traffic --json
gregale release traffic status "$APP"
```

Copy the second accepted UUID into `DEPLOYMENT_V2`. Check that the two releases belong to the same app, have the intended image digests, and have weights of 100% and 0%:

```bash
gregale --json release traffic status "$APP" | jq -e \
  --arg stable "$DEPLOYMENT_V1" --arg candidate "$DEPLOYMENT_V2" \
  --arg image_one "$V1" --arg image_two "$V2" '
    def matches($ref): .image_digest == $ref or .image_digest == ($ref | split("@")[-1]);
    (.deployments | map(select(.id == $stable)) | first) as $one |
    (.deployments | map(select(.id == $candidate)) | first) as $two |
    $one != null and $two != null and $one.app_id == $two.app_id and
    ($one | .traffic_percent == 100 and matches($image_one)) and
    ($two | .traffic_percent == 0 and matches($image_two))'
```

Then verify the candidate app route:

```bash
gregale release verify "$DEPLOYMENT_V2" --app "$APP" --path /version \
  --expect-json '{"revision":"v2","credential_present":false}'
```

The owner-authorized verification proves the candidate can answer. It does not prove what the public hostname serves: check `/version` on the stable hostname using the app's existing access method and expect v1. If a dark preview URL was returned, you can test that with the same app access method and expect v2. Do not promote as part of the trial. See [dark deployments](/docs/rollouts#dark-deployments) for the guarded promotion flow when you intend to switch traffic.

Clean up the disposable app and package when done, revoke the temporary GitHub pull token, and remove the temporary Docker configs. Do not revoke a credential used by any other app.

## Common questions

### Can Gregale deploy a private GHCR image without rebuilding it?

Yes. `gregale deploy --image ghcr.io/OWNER/IMAGE@sha256:DIGEST` pulls an existing OCI image instead of compiling your source. Supply a readable private-registry credential and use an image compatible with [Gregale's container runtime](/docs/container-compatibility).

### Does GitHub OIDC replace the GHCR pull token?

No. [GitHub Actions deploy authentication](/docs/deploy-from-github#github-actions) can authenticate a deploy to Gregale. It is separate from authentication to pull a private package from `ghcr.io`.

### Why does the private image pull return unauthorized?

Check that the pull identity can read this specific package, the token has `read:packages`, and any organization SSO requirements are satisfied. Confirm the Docker config is logged in to `ghcr.io` and the deploy points at the exact package and digest you pushed.
