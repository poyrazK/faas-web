# Run Playwright screenshot jobs without an always-on browser server

> **Draft. Not for publication.** Playwright rendered the bundled page locally as a 640 × 360 PNG; its checksum and the mock upload/manifest checks passed. Gregale accepted the disposable Job and private bucket, but the pinned image remained `pending` through the bounded wait. No hosted task ran, no artifact was downloaded, and the guide has no public route.

A screenshot does not need its own web service. If the work is a batch render, run Playwright in a Docker-backed Job, render once, save the PNG, and let the process exit. Keep a browser service only if an application actually needs live remote sessions or an HTTP screenshot endpoint.

[Playwright’s Docker guide](https://playwright.dev/docs/docker) covers packaging browsers and system dependencies. This walkthrough focuses on the other half: submit one exact run, wait for it, and fetch the file it produced rather than whatever happens to be the latest result.

## Render a page you control

The starter uses the Linux amd64 Playwright image pinned to a digest and locks the Playwright package to the matching version. Its only input is a bundled HTML page. It blocks browser network requests, takes a 640 × 360 screenshot, and exits. It does not accept arbitrary URLs or code, start an HTTP server, or expose a debugging port.

Run the local fixture with Node 24:

```sh
npm ci
npx playwright install chromium --only-shell
npm run render
npm test
```

The Dockerfile provides the same fixture with Chromium and its system libraries already present. A local render checks the fixture and PNG format; it does not prove the image can prepare or run within your Gregale workspace's limits.

## Submit one Gregale Job

Use a disposable workspace with [Jobs](/docs/jobs) and private object storage available. The included runner creates a new Job and a new internal app to own the private bucket. It doesn't deploy an HTTP app. Export an operator token with the scopes needed to manage the test resources, then run the script from the starter directory:

```sh
# GREGALE_TOKEN must already be exported in this shell.
python3 run-demo.py
```

The script uses the pinned official image and installs only the lockfile dependencies in the task. It waits for image preparation before requesting a short-lived signed PUT and dispatching one task with no automatic retry. The task renders, uploads the PNG to that one private object, and only then writes the result manifest with the filename, size and SHA-256.

A signed PUT is a temporary credential. This synthetic example uses a five-minute grant for one object, not a reusable S3 or platform key. Job environment history is visible to authorized operators. Do not print the URL or use this pattern to persist long-lived secrets. The PNG includes a harmless ancillary chunk so this example has a predictable byte count for the size-bound upload.

## Download from the exact run

Save the returned run UUID. Job success by itself is not proof that there is a downloadable output.

```sh
gregale job artifact download "$JOB" "$RUN_ID" 0 screenshot.png \
  --out ./screenshot.png
sha256sum ./screenshot.png
```

Use a new destination and compare its digest with the artifact manifest for task 0 of that run. The CLI verifies name, size and checksum before saving the file. See [Job results and artifacts](/docs/cli-job-results) for run-level downloads and resuming interrupted transfers.

The automated runner cleans up after verifying the file, or after a confirmed failure with no successful run to recover. If dispatch is uncertain, a status read fails, or the download cannot be verified, it keeps the Job and its private storage and prints the recovery receipt path. Use the exact run UUID to recover the result rather than submitting another run. Save and verify the PNG before manually deleting the disposable Job, object, bucket, and internal app listed in the receipt.
