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

Use a test app and a disposable managed PostgreSQL database. Bind the normal runtime URL as `DATABASE_URL` with read/write access, and attach a second binding named `MIGRATION_DATABASE_URL` with migration access. Gregale's release hook runs `/app/migrate.sh` before serving the new release. The running app uses only `DATABASE_URL`. Non-loopback database connections verify the hostname and certificate using the container's CA store; use `DB_CA_CERT_FILE` only for a trusted CA bundle already present inside the container.

Configure `PHX_HOST` as the exact public hostname (no scheme or slash), keep `SECRET_KEY_BASE` in Gregale secrets, and enable WebSocket upgrades. Limit the app to one replica for this fixture. The manifest makes this toy counter public; do not put user data in it or use it as an authentication example. This fixture does not verify clustering, distributed PubSub, socket handoff across deployments or zero-downtime reconnects.
