# One Playwright screenshot Job

Launch pinned Chromium, render one trusted HTML fixture, and validate its 640 × 360 PNG. The fixture never accepts a URL or script as input and blocks network requests from the browser.

- `npm ci`, `npx playwright install chromium --only-shell`, then `npm run render` saves a local PNG. `npm test` exercises the fixed-size PNG envelope and mocked artifact upload. Use Node 24.
- The Dockerfile uses the pinned Linux amd64 Playwright image. It starts a process, not an HTTP listener, and exits when the render is done.
- `run-demo.py` creates a fresh private bucket and an individual Gregale Job, waits for image preparation, requests a five-minute upload URL for exactly one object, submits one task, and downloads that run's output by UUID. Run it only in a disposable workspace with Job and object storage access. It needs Python 3.10+, the Gregale CLI on PATH and `GREGALE_TOKEN` set for the operator process. It never puts the platform token, reusable bucket credentials or signed URLs in stdout. The one-object PUT URL is still a temporary credential visible to operators with Job history access until it expires; use this demo only with synthetic data. Never replace that capability with a reusable storage key in Job environment overrides.
- The private ancillary PNG chunk is only for predictable byte sizing with a presigned, size-bound PUT. It does not change the rendered pixels.
- The job records the manifest only after a successful upload; the CLI then checks the manifest and publishes the saved file only after verifying the byte count and checksum. A successful run without a downloadable artifact is not proof.

Run `python3 -O -m unittest -v test_run_demo` for offline runner checks, including checksum and run identity, queue time versus execution time, signed PUT expiry, and cleanup after a network error. The runner stops waiting if the signed upload window is too short; it reports any test resource it cannot confirm was removed.

At a queue or execution deadline, the runner makes one last read of the exact run before deciding it timed out. It saves a private create receipt before sending a mutation. If a response is lost, it retries Job, app, or run creation once with the same request and idempotency key. If the outcome remains uncertain, or a bucket create response is lost, it prints the receipt path and does not claim ownership based on a name alone. The receipt contains no operator token, request body, or signed upload URL.

## Recover after an interrupted run

If dispatch or terminal status is uncertain, or a successful PNG could not be verified locally, the runner keeps the disposable Job and its private storage. It prints the private receipt path and does not submit a replacement run. Do not rerun the demo to recover the old result.

- If the receipt has no run UUID, use `gregale job runs "$JOB"` to inspect only the new Job named in that receipt. Confirm the exact UUID before proceeding. Don't choose `latest` or assume that a missing listing immediately after a timeout means dispatch failed.
- With the exact UUID, use `gregale job status "$JOB" "$RUN_ID"`. After success, retry `gregale job artifact download "$JOB" "$RUN_ID" 0 screenshot.png --out ./recovered.png`. The CLI verifies the manifest size and SHA-256. Check that the recovered file is a 640 × 360 PNG before treating it as proof.
- Once the run is resolved and any successful artifact is saved and verified, remove only the receipt's disposable Job, object, bucket and app. If abandoning an active run, cancel the exact UUID and confirm it is terminal before deleting storage. The retained bucket and Job are not automatically cleaned up later.
