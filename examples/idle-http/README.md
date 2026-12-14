# First request after idle

Run the same small Go service on a temporary Gregale app or verify the published run offline. The client times include a fresh Gregale CLI process, authentication, network transit, the service invocation and receipt of the command result. This experiment cannot tell you the public HTTP time to first byte. The [runtime comparison](https://gregale.dev/articles/cold-start-times-by-language) measures response headers from a separate HTTPS client.

## Verify the published result offline

Use Python 3.11 or later. No credentials or third-party packages are needed. From the extracted directory run the following command.

```sh
python3 verify.py
```

The script checks the idle gaps, request order and counts, HTTP status, CSV values and any recorded wake intervals against the JSON file. In a source checkout use `python3 verify.py ../../public/examples`. The CSV contains the prime and six timed invocations. JSON adds the experiment configuration, grouped HTTP telemetry and wake events. The data uses a distinct letter for each serving instance. Platform identifiers have been omitted.

In the published run, we resumed the final timer after a local interruption using the last recorded start time plus the elapsed duration of that invocation. The serving request counts cover the full idle period. The verifier checks consistency within the published files. It does not contact Gregale.

## Run your own experiment

Use a signed-in Gregale CLI, Python 3.11 or newer and a spare app slot. The published run used Gregale CLI v0.1.18-rc.343 on macOS, a Scale account, the small profile (256 MB) and a single stateless Go 1.24 service. The CLI and runtime versions can affect the result. A temporary deployment consumes plan resources. Keep the app private. The handler returns fixed JSON and has no database or external dependencies.

1. From this directory, choose a **new, unused** slug and check the plan. Confirm the plan **adds** an app with no existing deployment to update.

   ```sh
   APP="idle-http-$(python3 -c 'import uuid; print(uuid.uuid4().hex[:12])')"
   gregale deploy --path app --source=worktree --name "$APP" --size small --require-authn --dry-run
   ```

2. Deploy the fixture. Confirm the plan and check your plan's idle timeout. The measured app used the Scale default of ten minutes, zero minimum instances and no external monitors. An idle timeout is a threshold. The scheduler can wait longer before parking the app.

   ```sh
   gregale deploy --path app --source=worktree --name "$APP" --size small --require-authn
   gregale app get "$APP"
   ```

3. Keep the client awake and online. Close other tabs or monitors that send requests to the app. Run the measurement and allow at least 71 minutes.

   ```sh
   python3 -u measure.py "$APP" > my-run.jsonl
   python3 verify.py --run my-run.jsonl
   ```

   Each request invokes `GET /` with a fresh CLI process. The timer starts just before launch and stops when the command returns. The script checks the response and aborts on failure. It primes the service once, then waits 1, 10 and 60 minutes in order. Each wait starts when the previous command finishes. The first invocation after each gap is followed immediately by another. `quietSeconds` records the actual client delay. If you supply custom gaps with `--gaps`, the published-run verifier's fixed sequence no longer applies.

4. To examine instance changes, read the control plane with `gregale --json app instances "$APP"` after priming and after each pair. You can do this in a second terminal. When a **new** wake ID appears, inspect it with `gregale --json app wake-timeline "$APP" WAKE_ID`. Match the timestamps to the test window before attributing a wake. Never infer a restore from the idle period or a latency increase alone.

   Wait for telemetry to settle and run `gregale --json debug requests list "$APP" --since 2h` where supported. Filter by deployment, route, status and test window. The [request telemetry API](https://gregale.dev/openapi.yaml) groups requests by minute and reports inclusive latency bucket bounds. Counts can exceed one and row order need not match request order. Do not publish raw CLI output containing identifiers.

5. Confirm `$APP` still identifies only the temporary fixture you created. Run `gregale app delete "$APP" --dry-run` and then `gregale app delete "$APP"` to clean it up.

## Interpretation

One pair per interval can show how to check a wake. It cannot establish typical latency, a percentile or a ranking. Repeat on multiple clients, record failures and classify observed starts before summarizing results. Do not compare CLI elapsed time with another provider's internal startup interval.
