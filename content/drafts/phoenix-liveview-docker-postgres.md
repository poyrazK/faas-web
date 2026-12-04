# Deploy Phoenix LiveView with Docker and PostgreSQL

> **Draft. Not for publication.** The production-mode Elixir release passed a local test with PostgreSQL 17 and two real browser tabs. Hosted deployment, migration and WebSocket delivery must all pass on Gregale before this guide gets a public route.

Deploy Phoenix as a standard Docker image containing a Mix release. Use a separate Ecto migration command before the release takes traffic, then keep the running application on a read/write PostgreSQL credential. This starter uses a real browser socket: one tab writes a counter to PostgreSQL and the second tab updates without a page reload.

## Make a production release

The starter uses the official [Phoenix release approach](https://phoenix.hexdocs.pm/releases.html). Its Docker build uses the locked versions in `mix.lock`, copies the Phoenix and LiveView JS bundles from those exact dependencies, and runs `mix release`. The runtime starts `/app/bin/live_counter start` with `PHX_SERVER=true` and listens on the port Gregale provides in `PORT`. The server binds to `0.0.0.0` inside the container, not just to localhost.

Set `PHX_HOST` to your exact test hostname, without a scheme, path, or port. The container listens on HTTP internally, but Phoenix uses the public HTTPS origin to check WebSocket upgrades. If the page loads but the counter stays disabled, check the host and origin before changing the WebSocket config. Do not disable Phoenix's origin check.

## Create a disposable app and database

Run from the starter directory with Python 3.10+, the Gregale CLI, and a scoped `GREGALE_TOKEN` for a disposable workspace. Managed PostgreSQL and WebSocket upgrades require a plan that includes them; see [database plan limits](/docs/postgres#plans) and [WebSocket setup](/docs/networking). The demo becomes public only when you explicitly deploy it. Do not connect it to existing resources or put user data in it.

```sh
demo_dir="$(mktemp -d)"
receipt="$demo_dir/phoenix-test.json"
python3 demo.py prepare "$receipt"
```

The helper generates a new random slug and accepts only an HTTP 201 create response with that exact slug and a resource ID. It never falls back to an existing app. It enables WebSocket forwarding on the new app, caps it at one replica, and creates a separate disposable database. Save the printed receipt path if setup stops partway through; the receipt contains resource IDs, not database URLs or tokens.

The helper waits for the database and for **both** exact credential bindings:

- `DATABASE_URL` has `read_write` access for serving requests, with unnamed queries and a pool of two.
- `MIGRATION_DATABASE_URL` has `migration` access. This [direct credential](/docs/postgres#connect-from-your-laptop) is only delivered to the release task, not serving instances.

An accepted binding can still be pending. The helper checks the binding UUID, app, database, scope, key, access mode and `ready` state. Do not copy the migration credential into the app. Non-loopback connections verify the database hostname and certificate.

## Migrate before serving requests

```sh
python3 demo.py deploy "$receipt"
```

This rechecks the app and both bindings, derives `PHX_HOST` from the app's platform URL, and gives the first release a random `SECRET_KEY_BASE` using a temporary private file. It uploads only the starter files, not your checkout or secrets file. The command intentionally opens only the verified disposable app to anonymous traffic. It is a first-deploy demo, not a procedure for rotating an existing app's session key.

The [release command](/docs/releases#releases-that-change-the-database) runs `/app/migrate.sh`, which refuses to migrate without `MIGRATION_DATABASE_URL`. It creates the counter table and seeds one row before the new release serves. `GET /ready` verifies the row exists before answering `200 {"ready":true}`. A failed migration blocks the new release; a code rollback does not undo schema changes.

## Verify the two-tab behavior

1. Open the same HTTPS URL in two tabs and wait until both **Increment** buttons are enabled.
2. Click once in tab A. Tab B should show the new value without reloading.
3. Reload tab B. It should read the same value from PostgreSQL.

The included `verify-liveview.cjs` uses two browser contexts and requires an incoming frame on tab B's `/live/websocket` connection. A page load alone is not a passing test.

This example deliberately uses one replica. Phoenix PubSub sends the notification inside that instance, and both tabs read from the same database. It does not demonstrate BEAM clustering, cross-replica broadcasts, preserved sockets across deployments or zero-downtime reconnects. If you need distributed PubSub, configure and test it separately using [Phoenix's clustering guidance](https://phoenix.hexdocs.pm/releases.html#clustering).


## Clean up the test resources

Run this when you finish, even if setup stopped after the app was created:

```sh
python3 demo.py cleanup "$receipt" --yes
```

The helper checks the recorded resource IDs again, removes the confirmed test app, and schedules deletion of only the confirmed test database. It never purges a database. If a create acknowledgement was lost and the ID is missing, inspect the saved test name in the workspace and confirm ownership before deleting anything. Do not free capacity by deleting an unrelated database.
