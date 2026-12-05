# Phoenix LiveView and PostgreSQL

A one-replica Phoenix LiveView counter. PostgreSQL stores one synthetic row. Both browser tabs subscribe to the same instance's Phoenix PubSub; the untouched tab receives a WebSocket update after the first tab writes the row. This is a demo, not a multi-replica or authenticated application.

Build a standard Docker-based Elixir release. The two JavaScript bundles are copied from the **same** Hex dependencies that compile the server. No npm or CDN assets are needed in the running app.

## Local release

Use Elixir 1.18 with OTP 27 and a disposable local PostgreSQL database. Set `PHX_HOST=localhost`, `PORT=8080`, `DATABASE_URL` and `MIGRATION_DATABASE_URL` for your database; for a quick local-only test both can point to the disposable owner. Set `SECRET_KEY_BASE` to a random value of at least 64 bytes (for example, `openssl rand -hex 64`). Never commit credentials.

```sh
mix deps.get
sh pack-assets.sh
MIX_ENV=prod mix release
RUN_ECTO_MIGRATIONS=1 _build/prod/rel/live_counter/bin/live_counter eval 'LiveCounter.Release.migrate()'
PHX_SERVER=true _build/prod/rel/live_counter/bin/live_counter start
```

Open `http://localhost:8080` in two tabs. Wait until both Increment buttons are enabled. Click once in the first tab. The second tab should update without a reload. Reload the second tab and confirm the new value remains. Optionally run `node verify-liveview.cjs http://localhost:8080` from a checkout with Playwright available. The script uses separate browser contexts and requires a received WebSocket message in the untouched tab.

## Hosted configuration

Use Python 3.10+, the Gregale CLI and a scoped `GREGALE_TOKEN` for a disposable workspace. Run from this folder:

```sh
demo_dir="$(mktemp -d)"
receipt="$demo_dir/phoenix-test.json"
python3 demo.py prepare "$receipt"
python3 demo.py deploy "$receipt"
```

The helper creates only a fresh random test app and database, waits for both exact credential bindings, rechecks the app before changing access, and prints the app URL. The app is bearer-protected until the explicit deploy opens this synthetic counter. It never binds to an existing database. The migration binding is release-only; the runtime uses the separate read/write binding. Non-loopback database connections verify the hostname and certificate.

Use the two-tab check above on the printed URL. This is deliberately a one-replica demo, not evidence for clustering, cross-replica PubSub, socket handoff or zero-downtime reconnects.

When finished, or if setup stops partway through, run `python3 demo.py cleanup "$receipt" --yes`. It deletes only the verified test app and schedules normal deletion of the verified test database. It does not purge. If a create response was lost and an ID is missing, inspect the receipt and confirm the resource before deleting it manually.

The guard and cleanup behavior can be checked without a live workspace: `python3 -m unittest -v test_demo`.
