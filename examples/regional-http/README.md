# Compare a snapshot restore with a fresh HTTPS request

Gregale measured one Go app from a second Gregale app in Canada and from a Mac in Istanbul on December 15, 2026. The target was a 256 MB, 0.5 vCPU Scale app with zero minimum instances, a ten-minute idle timeout and no database. Each request returned the same JSON. See [the full guide](https://gregale.dev/articles/scale-to-zero-without-cold-starts).

## Verify the data offline

Use Python 3.11 or later. From the extracted kit run the following command.

```sh
python3 verify.py
```

From the website repository, run `python3 examples/regional-http/verify.py public/examples`. The target source in that checkout lives in `examples/idle-http/app`, and the ZIP includes it as `app`.

The verifier cross-checks the 56 client observations, CSV values, connection settings, timing order, anonymized instance changes, wake intervals and minimum quiet times. It recomputes medians with both slow and fast requests included. It checks internal consistency. It cannot independently attest to the origin of the data.

## Reading the clocks

- The Go probe starts a timer immediately before sending a request with a new HTTP client. It records DNS, the successful TCP connection attempt, the TLS handshake, the time through writing the request, the first response byte, the headers and the complete body. Each `Us` field uses microseconds.
- Time to first byte includes connection setup, transit and server work. The header and body times also start at the beginning of the call. Neither an earlier interval nor a median should be added to a later one.
- Each request uses HTTPS, HTTP/1.1 and a new TCP connection with no TLS resumption. DNS results may still be cached. The Canadian timer runs inside the probe. The command that starts the probe from the Mac is outside the timer.
- The platform interval runs between the `wake.boot_started` and `wake.boot_completed` events for that gateway request. The response header can also say `restored` when a frozen instance resumes. The published restore classifications require the matching new instance, wake method and snapshot loading event.
- Controller timestamps bound the quiet time between one pair returning and the next trigger. Clocks on different machines can disagree. Only compare timestamps from the same clock.
- The two clients differ in hardware, runtime and network path. The Canadian probe and target use the same provider. IP geolocation is a check on the egress country and does not identify a particular server. A shared provider can give a shorter path than a consumer connection.

## Repeat with your own account

The optional live experiment requires an authenticated Gregale CLI, two spare app slots, Go 1.24 or newer, support for HTTP Basic authentication, and about 75 minutes. It consumes compute and may incur charges. The recorded run used CLI v0.1.18-rc.403. Both modules declare Go 1.24. The Mac built the probe using Go 1.26.11.

1. Choose two new names. Use ten lowercase hexadecimal characters after `ca-http-` because the probe limits which host it can call. Review both plans and verify they each add a new app.

   ```sh
   SUFFIX=$(python3 -c 'import secrets; print(secrets.token_hex(5))')
   BENCH_TARGET="ca-http-$SUFFIX"
   PROBE="ca-probe-$SUFFIX"
   gregale deploy --path app --source worktree --size small --name "$BENCH_TARGET" --require-authn --dry-run
   gregale deploy --path probe --source worktree --size small --name "$PROBE" --require-authn --dry-run
   ```

2. Deploy those two new apps by repeating both commands without `--dry-run`. Keep the probe private. On the temporary target only, configure [HTTP Basic access](https://gregale.dev/docs/app-access-control) with the username `probe` and a unique randomly generated password of at least 32 characters. Use Basic alone. A simultaneous bearer challenge would reject the Basic request. Verify anonymous access receives HTTP 401. Do not use an account or deployment key as the password.

3. Supply `BENCH_TARGET` and `BENCH_PASS` to the probe as sealed environment variables, then restart it. In the local shell, set the same variables for the standalone probe. Keep secrets out of source files and logs.

   ```sh
   export BENCH_TARGET BENCH_PASS
   printf 'BENCH_TARGET=%s\nBENCH_PASS=%s\n' "$BENCH_TARGET" "$BENCH_PASS" | gregale env set --app "$PROBE" --from-stdin --restart
   (cd probe && go build -o ../local-probe .)
   gregale --json invoke "$PROBE" --method GET --path /geo
   ```

   The optional `/geo` route asks Cloudflare for egress location and retains only the country and edge codes. Verify that your probe actually runs in the desired country. Test both locations before collecting samples. The `/pair` route and local executable each make two sequential requests. Check that both received HTTP 200 and matched the exact response.

4. For each of 12 rounds, run one pair from each location. Start with Canada on odd rounds and the Mac on even rounds. Before **each** pair, park only the disposable target. Confirm no active instance is listed. Then run one of the two client commands.

   ```sh
   gregale app park "$BENCH_TARGET"
   gregale --json app instances "$BENCH_TARGET"
   ```

   ```sh
   # Canadian pair
   gregale --json invoke "$PROBE" --method GET --path /pair
   # Local pair, after a separate park
   ./local-probe pair
   ```

   After each pair, inspect `gregale --json app instances "$BENCH_TARGET"` and `gregale --json app wake-timeline "$BENCH_TARGET" WAKE_ID`. Match the deployment, instance and wake IDs before recording a new restore. Preserve failures, retries and outliers separately when analyzing another run. Avoid publishing raw identifiers.

5. For the idle test, call the Canadian probe once to prime the target. Leave it alone for at least one minute after the pair finishes. Request another pair, wait at least ten minutes, request a pair, wait at least an hour, then request the last pair. Do not force a park during this sequence. Disable any external checks on the test URL. Inspect instance state before and after each pair using the control plane. Check the target request log for other calls.

6. Confirm both names still point to your own disposable apps. Preview each deletion using `gregale app delete NAME --dry-run`, then remove the probe and target using `gregale app delete NAME`. Discard the temporary password and unset the variables.
