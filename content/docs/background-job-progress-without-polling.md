# Show background job progress without polling

Run the work in a separate task, save its current progress in PostgreSQL, and
publish changes over [Gregale managed realtime](realtime.md). The browser
listens on a WebSocket instead of requesting status on a timer. After a
disconnect it subscribes again and reads the latest saved state once. It
does not need to replay every missed progress event.

This is useful for CSV imports, exports and other work that lasts longer
than one request. The WebSocket ends at Gregale rather than inside the app,
so an idle listener does not keep your HTTP instance running. A callback
and a snapshot fetch still run application code. The background task itself
uses compute while it works.

## Try it with six synthetic CSV rows

[Download the runnable CSV progress starter](/examples/background-job-progress.zip).
It is a small Python container with an HTTP app, browser UI and a one-off
worker command. The import validates six synthetic rows so you can see it
move from queued to complete without uploading customer data.

Use a fresh paid-plan test project with managed realtime, workload capability
bindings with realtime connection grants, and [app tasks](apps.md#open-a-shell-in-a-fresh-app-vm).
Do not continue if your account does not support the connection grant.
The sample uses the original realtime protocol and live publish, not retained
history, channel rules or subscription tickets. Check your plan and account
before choosing the setup.

### Set up the task and realtime endpoint

1. From the extracted folder, run a project dry run and then deploy its one
   `web` service to a new, disposable project. Pick an unused value for
   `PROJECT`. `APP` and `BASE` refer only to the actual app and its Gregale URL
   from the deploy receipt. Do not use a production hostname.

   ```sh
   gregale deploy --project --project-slug "$PROJECT" --prefix "$PROJECT-" --dry-run
   gregale deploy --project --project-slug "$PROJECT" --prefix "$PROJECT-" --wait
   ```

2. Attach a disposable PostgreSQL database. Use the runtime `read_write`
   binding for `DATABASE_URL` and a separate migration binding for
   `MIGRATION_DATABASE_URL`, both in the `default` scope used by this **test** app. Copy `release.gregale.yaml` to `gregale.yaml` after
   both bindings are set. The release command creates the table before the
   serving process and worker use it.

   ```sh
   gregale add postgres --database "$DB" --app "$APP" --scope default --with-migrations
   cp release.gregale.yaml gregale.yaml
   ```

3. Make the disposable app's HTTP routes reachable and create the managed
   endpoint with its exact demo origin. Generate independent random secrets
   for `CALLBACK_TOKEN`, `ALICE_DEMO_TOKEN` and `BOB_DEMO_TOKEN` (for example,
   `openssl rand -hex 24`). Capture the endpoint ID from the receipt.

   ```sh
   gregale app "$APP" --no-require-authn
   printf '%s\n' "$CALLBACK_TOKEN" | gregale realtime create "$APP" \
     --callback-url "$BASE" --callback-auth-token-stdin \
     --auth-mode none --allowed-origin "$BASE" --max-connections 8 \
     --max-message-bytes 1024 --max-connection-age-seconds 600
   ```

4. Set `APP_SLUG`, `REALTIME_ENDPOINT_ID` and the three generated values
   using [sealed secrets](secrets.md). A dedicated project-limited worker key
   with `deploy:write` is used only for live publish; keep its approvals
   intact. The HTTP callback uses a short-lived workload identity instead.
   Append this project block to `gregale.yaml`, substituting the endpoint ID
   from the earlier receipt:

   Grant the two demo channels by name:

   ```yaml
   project:
     services:
       web:
         uses:
           realtime_connections:
             - endpoint: YOUR_ENDPOINT_ID
               channels: alice-demo
               send: true
             - endpoint: YOUR_ENDPOINT_ID
               channels: bob-demo
   ```

   `send: true` also allows direct replies to connections on that endpoint.
   It does not allow changing other endpoints, closing connections, or
   publishing to channels. Apply the project grant to the test service:

   ```sh
   gregale deploy --project --project-slug "$PROJECT" --only web --wait
   ```

   To attach the demo secrets for a single app deploy, use a temporary
   mode-600 file outside the source tree containing the five named values
   and `REALTIME_OPERATOR_KEY` for the worker. Delete it once the CLI seals
   them. Do not place any key in a browser or public response.

   ```sh
   gregale deploy --app --name "$APP" --secrets-file "$PRIVATE_ENV_FILE" --no-require-authn --wait
   ```

   The unauthenticated socket handshake in this demo is **for synthetic
   data only**. The callback verifies the platform callback secret, then
   authorizes a specific job before the server subscribes the socket. The
   REST snapshot independently checks ownership. Origin matching and secret
   job IDs are not identity controls. For customer data, use authenticated
   clients and real user/session authorization; see the
   [realtime authentication options](realtime.md#authentication). Browser
   OIDC and ticket support may need the per-account preview.

### Run the import and check recovery

Seed two separate records. Open the app URL and watch `alice-demo` using
Alice's demo token. Then run the worker from a separate terminal. The CLI
launches a task VM; the HTTP request that reads progress does not do the
import. If your CLI does not expose `app exec`, submit each command array
with the [app task API](/docs/api/apps) at `POST /v1/apps/{slug}/tasks` and
check its task receipt before continuing.

```sh
gregale app exec "$APP" -- python worker.py seed alice-demo alice
gregale app exec "$APP" -- python worker.py seed bob-demo bob
gregale app exec "$APP" -- python worker.py process alice-demo
```

| Check | Expected result |
| --- | --- |
| Watch as Alice before starting the task | The browser shows `queued: 0/6`. |
| Leave the connection open | The WebSocket delivers increasing progress revisions. The browser does not fetch another status snapshot for every event. |
| Disconnect mid-import, then reconnect | The latest saved revision appears even if the browser missed the final event. |
| Watch Alice's job using Bob's token | No realtime subscription is created; the snapshot API also refuses the request. |

The worker commits each update before publishing it, and the browser ignores
revisions older than the latest one it applied. If delivery is unavailable,
the worker can still save progress. Reconnecting reads the latest state,
not every historical step. For a product that needs a guaranteed notification
or a full event log, keep a durable outbox or use an explicitly supported replay
mechanism rather than treating a live WebSocket as a queue.

When finished, delete the demo endpoint and app, revoke the test key, and
remove only the disposable database. Do not reuse demo viewer secrets across
projects.
