**An HTTP 200 can hide a broken Panel dashboard.** The browser loads the page over HTTPS, then uses a WebSocket to send a selection to Python. This walkthrough checks both steps and shows what happens when a client reconnects to the same session.

The [traffic dashboard starter](https://github.com/gregale-dev/panel-starter/tree/bcd7628b79a7b05092a5f92b79646853a4e848b1) runs Panel 1.11.2 and Bokeh 3.10.2 on Python 3.13. It uses six synthetic hourly counts. Visitors can change a time window to recalculate a total.

## Run the dashboard locally

Use Python 3.13, Git and the [Gregale CLI](/docs/cli). The shell commands below work on macOS and Linux.

```sh
git clone https://github.com/gregale-dev/panel-starter.git
cd panel-starter
git checkout --detach bcd7628b79a7b05092a5f92b79646853a4e848b1
python3.13 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python -m unittest -v
panel serve app.py --port 8080 --liveness
```

Open `http://localhost:8080/app`. The two most recent hours have 21 and 15 requests. Choose **6 hours** and the total should change from 36 to 106. Stop the local server with Ctrl+C.

The selector lives inside `dashboard()`. Each call creates a new widget. The tuple of hourly counts is safe to share because no callback modifies it.

## Give the WebSocket an exact origin

The container starts Panel on the port Gregale supplies. In `serve.sh`, the following command allows a single browser host to open a WebSocket.

```sh
exec panel serve app.py --address 0.0.0.0 --port "${PORT:-8080}" \
    --allow-websocket-origin="$host" --liveness
```

For a visitor at `https://traffic-example.gregale.app/app`, set `APP_HOST` to `traffic-example.gregale.app`. Omit the scheme and path. If you move to a custom domain, update the host to match the address visitors use. Avoid a wildcard. Origin checks alone do not control who can view the app.

## Deploy a public demo

Sign in with `gregale login` and check your [app and compute allowance](/pricing). This example runs in the US. Reserve a new app name first so you can set the host before Panel starts. The last deploy command makes the sample public. Use only synthetic data for this walkthrough.

```sh
APP=traffic-$(date +%s)
gregale deploy --name "$APP" --require-authn --create-only
gregale env set "$APP" APP_HOST="$APP.gregale.app"
gregale deploy --name "$APP" --source=worktree --no-require-authn --rollout immediate --wait
curl -fsS "https://$APP.gregale.app/liveness"
echo "https://$APP.gregale.app/app"
```

The Docker build runs the unit tests. Gregale uses `/liveness` for health checks. Open the printed `/app` address and repeat the six-hour selection. If the shell loads but the total stays at 36, compare the host in your address bar with `APP_HOST` and check whether your proxy forwards WebSocket upgrades.

## Check a reconnect and a fresh visitor

Run the included Python client from the virtual environment against the demo you just created.

```sh
python check_live.py "https://$APP.gregale.app/app"
```

| Step                                                               | Expected selection | Requests |
| ------------------------------------------------------------------ | ------------------ | -------- |
| Open the first session                                             | 2 hours            | 36       |
| Expand its window                                                  | 6 hours            | 106      |
| Close the connection, wait two seconds and reopen the same session | 6 hours            | 106      |
| Change the resumed session                                         | 4 hours            | 76       |
| Start a separate visitor session                                   | 2 hours            | 36       |
| Read the first session again                                       | 4 hours            | 76       |

The client explicitly reopens its own session. This verifies short-term reuse while the same server process still has the document in memory. The test does not measure automatic browser recovery. The starter enables [Panel’s reconnect option](https://panel.holoviz.org/how_to/server/reconnect.html) for brief interruptions.

A restart, an expired session or a new instance can discard the selection. If a choice needs to survive scale-to-zero, store it outside the process and restore it when building a new dashboard.

## Remove the demo

Check that `echo "$APP"` prints the temporary name you created. Run `gregale app delete "$APP"` and confirm that name at the prompt.
