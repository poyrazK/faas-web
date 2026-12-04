Build your Docker Compose images in GitHub Actions, push them to a registry, and write the pushed digests into the Compose file you deploy. A tag can move between testing and deployment. An `image: ghcr.io/team/api@sha256:…` reference tells Gregale exactly which artifact to pull.

On an existing Gregale HTTP image project with an active production release set, submit both images as one atomic release. The deployment stages the candidates without traffic. If either candidate cannot start, the previous graph keeps serving instead of leaving you with a new API and an old web service.

[Download the two-service starter](/examples/prebuilt-compose-ci.zip). Its workflow builds API and web images and saves a Compose file pinned to both digests. The test scenario uses a disposable project and no database.

## 1. Build once and save the digests

The starter uses a manually triggered GitHub Actions build. Its job has `contents: read` and `packages: write` permissions to push to GHCR. It never receives a Gregale deploy credential. Keep the registry's push access in CI and configure pull access separately on Gregale.

After each `docker buildx build --push --metadata-file`, read the `containerimage.digest` from that build's metadata. Save the two complete references in `compose.yaml`; do not resolve the tags again at deploy time.

```yaml
services:
  api:
    image: ghcr.io/team/shop-api@sha256:<api-digest>
    ports: ['8080:8080']
  web:
    image: ghcr.io/team/shop-web@sha256:<web-digest>
    ports: ['8080:8080']
```

The starter renders real 64-character SHA-256 digests in place of those placeholders. Keep the Compose artifact from the intended run, not the latest run with the same branch name.

## 2. Check the existing project before deploying

Use an existing all-image HTTP project with an active production release set. To establish a baseline in a disposable project, deploy the initial images normally, verify both workloads serve, then turn on revision retention and [publish their exact deployment IDs as one release set](/docs/service-release-graphs). An atomic image update is not a first deploy.

For this release, change the digests only. Keep each service in its configured image repository. Do not change the service list or runtime configuration or add workers, migrations, managed resources, or a Gregale manifest to the Compose-only release directory.

```sh
gregale --non-interactive --json deploy check --project \
  --project-slug shop --atomic --source=worktree --path ./release
```

A ready result means the current prerequisites passed. It does not mean the new images have started. A blocked or unknown result should stop CI before it uploads or submits anything.

## 3. Submit one release and check the result

```sh
gregale --non-interactive --json deploy --project \
  --project-slug shop --atomic --source=worktree --path ./release --wait --yes
```

Keep the submission receipt. It identifies the project attempt and the workload deployments. Inspect the active release set and verify that both serving workloads match the intended build. Do not trigger each app independently after the image pushes. If the CLI reports a timeout and returns a resume command, use it to inspect the original attempt rather than starting another deploy.

## 4. Run the failure drill in a disposable project

Build a second pair of images with the starter's `fail_web` input enabled. Both containers listen on HTTP. Only web's readiness probe returns 503. After applying the pinned file, look for a readiness rejection for web and compare the active graph ID and both serving build IDs to the baseline. A generic nonzero exit does not prove the safeguard worked.

Rebuild with `fail_web` off and apply the new pinned file. Check that both workloads show the new build ID and that the new graph refers to the exact deployments from the receipt. The first pair should remain the active graph until all candidates in the successful release are ready.

See [atomic project releases](/docs/project-releases) for supported workloads and [container compatibility](/docs/container-compatibility) for image readiness checks.
