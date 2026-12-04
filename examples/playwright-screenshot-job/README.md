# One Playwright screenshot Job

Launch pinned Chromium, render one trusted HTML fixture, and validate its 640 × 360 PNG. The fixture never accepts a URL or script as input and blocks network requests from the browser.

- `npm ci`, `npx playwright install chromium --only-shell`, then `npm run render` saves a local PNG. `npm test` exercises the fixed-size PNG envelope and mocked artifact upload. Use Node 24.
- The Dockerfile uses the pinned Linux amd64 Playwright image. It starts a process, not an HTTP listener, and exits when the render is done.
- `run-demo.py` creates a fresh private bucket and an individual Gregale Job, waits for image preparation, requests a five-minute upload URL for exactly one object, submits one task, and downloads that run's output by UUID. Run it only in a disposable workspace with Job and object storage access. It needs Python 3.10+, the Gregale CLI on PATH and `GREGALE_TOKEN` set for the operator process. It never puts the platform token, reusable bucket credentials or signed URLs in stdout. The one-object PUT URL is still a temporary credential visible to operators with Job history access until it expires; use this demo only with synthetic data. Never replace that capability with a reusable storage key in Job environment overrides.
- The private ancillary PNG chunk is only for predictable byte sizing with a presigned, size-bound PUT. It does not change the rendered pixels.
- The job records the manifest only after a successful upload; the CLI then checks the manifest and publishes the saved file only after verifying the byte count and checksum. A successful run without a downloadable artifact is not proof.

Run `python3 -O -m unittest -v test_run_demo` for offline runner checks, including checksum and run identity, queue time versus execution time, signed PUT expiry, and cleanup after a network error. The runner stops waiting if the signed upload window is too short; it reports any test resource it cannot confirm was removed.

At a queue or execution deadline, the runner makes one last read of the exact run before deciding it timed out. It saves a private create receipt before sending a mutation. If a response is lost, it retries Job, app, or run creation once with the same request and idempotency key. If the outcome remains uncertain, or a bucket create response is lost, it prints the receipt path and does not claim ownership based on a name alone. The receipt contains no operator token, request body, or signed upload URL.
