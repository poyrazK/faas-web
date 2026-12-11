# Replay one failed queue message

A single-process Python 3.10+ demo. The consumer uses Gregale's pull-queue HTTP APIs; it runs on your workstation. SQLite persists the synthetic CSV, its business key, and checksum between lease attempts. No managed database or public receiver is needed. Use only a separate test workspace and synthetic data.

## Local tests without credentials

```sh
PYTHONDONTWRITEBYTECODE=1 python3 -m unittest -v
PYTHONDONTWRITEBYTECODE=1 python3 -O -m unittest -v
```

These tests run the drill against an in-process queue stub and a real SQLite database. They check exact-ID replay, a second untouched dead letter, durable deduplication, and guard failures. They do not verify Gregale behavior.

## Hosted queue check, when enabled

1. Verify queues and dead-letter replay are enabled for the test workspace. Create a **new** standalone app with internal visibility using the console or [Apps API](https://gregale.dev/docs/api/apps). Use a slug `dlq-demo-<16 lowercase hex>` and save the exact ID from creation. Don't reuse an app or share it with another consumer. If the environment requires a live deployment to bind or send, use a minimal internal starter on this same disposable app before retrying from a clean app. The worker itself still runs locally.
2. Load a test-workspace `GREGALE_TOKEN` authorized for app inspection, binding creation, enqueue, leases, and dead-letter replay into the environment. Do not put it into a file, command argument, or your repository. The script uses only `https://api.gregale.dev` and refuses redirects.
3. From this directory, run the following with the exact slug and ID just created. Pick a new state directory under a private writable folder.

```sh
python3 drill.py --app "$APP" --app-id "$APP_ID" --state ./private-dlq-receipt
```

The drill refuses a public app or one with prior queue bindings or dead letters. It writes a local `receipts.ndjson` and SQLite database. Success means two independent failures were observed, only the chosen row was replayed and acknowledged, the control was unchanged, and the CSV checksum still matched the single durable row. A replay returning `202` alone is not success. If a request times out, inspect the recorded IDs and exact app in Gregale before starting another run; some steps may already have taken effect. No automatic bulk replay or blind retry is performed.

After inspection, verify the exact app ID and slug, then delete only the disposable app you created; verify it's gone. Remove the local state directory when you no longer need the receipts. The script never deletes remote resources.
