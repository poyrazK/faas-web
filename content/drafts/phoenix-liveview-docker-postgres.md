# Deploy Phoenix LiveView with Docker and PostgreSQL

> **Draft. Not for publication.** The production-mode Elixir release passed a local test with PostgreSQL 17 and two real browser tabs. Hosted deployment, migration and WebSocket delivery must all pass on Gregale before this guide gets a public route.

Deploy Phoenix as a standard Docker image containing a Mix release. Use a separate Ecto migration command before the release takes traffic, then keep the running application on a read/write PostgreSQL credential. This starter uses a real browser socket: one tab writes a counter to PostgreSQL and the second tab updates without a page reload.

## Make a production release

The starter uses the official [Phoenix release approach](https://phoenix.hexdocs.pm/releases.html). Its Docker build uses the locked versions in `mix.lock`, copies the Phoenix and LiveView JS bundles from those exact dependencies, and runs `mix release`. The runtime starts `/app/bin/live_counter start` with `PHX_SERVER=true` and listens on the port Gregale provides in `PORT`. The server binds to `0.0.0.0` inside the container, not just to localhost.

Set `PHX_HOST` to your exact test hostname, without a scheme, path, or port. The container listens on HTTP internally, but Phoenix uses the public HTTPS origin to check WebSocket upgrades. If the page loads but the counter stays disabled, check the host and origin before changing the WebSocket config. Do not disable Phoenix's origin check.

## Create a disposable app and database

Run these commands from the starter directory against a disposable workspace. Managed PostgreSQL and WebSocket upgrades require a plan that includes them; check the [database plan limits](/docs/postgres#plans) and [WebSocket setup](/docs/networking). The demo is public and has no user authentication. It only writes one synthetic counter. Do not attach it to an existing database or put user data in it.

```sh
APP=phoenix-counter-your-unique-name
DB="${APP}-db"
gregale deploy --create-only --name "$APP"
gregale app "$APP" --websocket-enabled --max-concurrency 1 --yes
gregale postgres create "$DB" --class development --scale-to-zero
```

Wait for the database to be ready, then attach the two credentials:

```sh
gregale postgres attach "$DB" "$APP" --env DATABASE_URL --access read_write
gregale postgres attach "$DB" "$APP" --env MIGRATION_DATABASE_URL --access migration
```

The runtime connection uses unnamed queries and a pool of two. The [migration binding](/docs/postgres#connect-from-your-laptop) connects directly and only reaches the release task. It should not be copied into the running app. Non-loopback database connections verify the server's certificate and hostname. If your database uses a custom CA, supply a trusted bundle in the image rather than disabling verification.

## Migrate before serving requests

Set `PHX_HOST` to the hostname Gregale shows for the app. Keep the generated `SECRET_KEY_BASE` in a private secrets file, outside the checkout. Reuse that secret for the same app so a redeploy does not invalidate sessions.

```sh
PHX_HOST=your-test-app.gregale.dev  # replace with the exact app hostname
umask 077
secrets_file="$(mktemp)"
trap 'rm -f "$secrets_file"' EXIT
{
  printf 'PHX_HOST=%s\n' "$PHX_HOST"
  printf 'SECRET_KEY_BASE=%s\n' "$(openssl rand -hex 64)"
} > "$secrets_file"
gregale deploy --name "$APP" --secrets-file "$secrets_file" --no-require-authn --yes --wait
```

The [release command](/docs/releases#releases-that-change-the-database) runs `/app/migrate.sh`, which refuses to migrate without `MIGRATION_DATABASE_URL`. It creates the counter table and seeds one row before the new release serves. `GET /ready` verifies the row exists before answering `200 {"ready":true}`. A failed migration blocks the new release; a code rollback does not undo schema changes.

## Verify the two-tab behavior

1. Open the same HTTPS URL in two tabs and wait until both **Increment** buttons are enabled.
2. Click once in tab A. Tab B should show the new value without reloading.
3. Reload tab B. It should read the same value from PostgreSQL.

The included `verify-liveview.cjs` uses two browser contexts and requires an incoming frame on tab B's `/live/websocket` connection. A page load alone is not a passing test.

This example deliberately uses one replica. Phoenix PubSub sends the notification inside that instance, and both tabs read from the same database. It does not demonstrate BEAM clustering, cross-replica broadcasts, preserved sockets across deployments or zero-downtime reconnects. If you need distributed PubSub, configure and test it separately using [Phoenix's clustering guidance](https://phoenix.hexdocs.pm/releases.html#clustering).
