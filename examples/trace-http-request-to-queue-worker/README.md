# HTTP to queue trace drill

This demo uses a Node 24 HTTP function as producer and a short-lived terminal process as the pull worker. It sends one marker, deliberately retries once, and prints only IDs, a fixture checksum, and platform lifecycle timings. It does not export customer data or persist a report.

## Local contract tests

```sh
npm test
```

The HTTP requests and responses exercise the real producer and worker code against a fake gateway and control plane. Local tests do not exercise Gregale admission, routing, lease timing, or trace storage.

## Hosted preflight and setup

Use a disposable workspace. Before provisioning anything, check the workspace's capabilities for queue sends, pull leases, and account trace lookup. The test workspace returned queues and tracing as disabled at preflight. Do not attempt the mutations below on a workspace with those capabilities disabled.

1. Generate two different names, each `trace-demo-` followed by sixteen random hexadecimal characters (for example, append `openssl rand -hex 8`). Create two **new** app records. Save the returned IDs and confirm both slugs match. Stop if a create didn't return a new app; don't adopt an existing resource. Use a bearer gate on the producer before its first deploy. The other app is the owner of a pull queue, not a publicly exposed worker.
2. As the disposable workspace operator, make a `POST` to `/v1/apps/{queue_app}/queue-bindings` with the body below. Require `201` and check that `app_id` equals the queue app ID you just created and the response reports the expected name, pull mode, worker class, and enabled state. Save the binding ID. Start with an empty queue and no other workers.
3. Create a temporary `queues:send` credential for the producer. Use the secret manager on the **new producer only** to set `EXPORT_SEND_TOKEN` and set `EXPORT_QUEUE_APP` to the new queue app's exact slug. Never put a credential in this directory or a command-line argument. For command-line delivery of a secret use `gregale env set --app "$PRODUCER_APP" --from-stdin` with a private input stream.
4. With both app IDs confirmed and the producer gated, copy only `handler.js` into a new empty source directory and run `gregale deploy --path "$SOURCE_DIR" --name "$PRODUCER_APP" --function --runtime node24`. Wait for the exact deployment to serve `GET /ready` with the expected JSON under authentication. An unauthenticated request must not reach the handler. A readiness success by itself is not evidence for the queue path.

```json
{
  "name": "exportdemo",
  "queue_name": "exportdemo",
  "mode": "pull",
  "workload_class": "worker",
  "enabled": true,
  "max_concurrency": 1
}
```

## Run the single hosted drill

In the terminal's environment, set:

- `PRODUCER_URL`: the exact Gregale-assigned `https://<producer-slug>.gregale.app` origin, no path
- `PRODUCER_APP` and `QUEUE_APP`: the freshly created slugs
- `INGRESS_TOKEN`: a temporary bearer credential valid at the producer
- `CONSUME_TOKEN`: a temporary credential with `queues:consume`
- `TRACE_TOKEN`: an account read credential authorized for the trace endpoint

The terminal credentials and the producer's sealed send credential are separate responsibilities. Prefer separate short-lived scoped credentials and revoke them after the drill.

```sh
node verify.mjs
```

A successful run prints the canonical trace ID, the exact request identifier, the queue invocation ID, the expected two attempts, the SHA-256 of the fixture result, and measured queue lifecycle intervals. It requires a non-partial trace response joining the producer's request and the completed queue invocation. If enqueue or settlement is uncertain, inspect the existing queue and trace; don't re-run just because the last HTTP response was missing. If the script leases an unexpected item it exits without settling that item. This is why the queue must be disposable and empty at the start.

After the drill or a failure, revoke only the temporary keys you created. Delete only the two test apps after checking their slugs and IDs against the create responses. Confirm both are absent. Do not purge a shared queue or delete an app that existed before the drill.
