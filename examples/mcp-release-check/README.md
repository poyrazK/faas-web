# Does a failed MCP release replace the working version?

This experiment uses the Gregale Node starter, three public demo tools and no private data. It changes two lines of behavior. The candidate returns a JSON-RPC error for `tools/list` and gives a different greeting when called directly. The changed greeting identifies a candidate response even when discovery fails.

## Run locally

Use a fresh directory, a POSIX shell, Node 22 or newer, npm and the Gregale CLI. Tested with `v0.1.18-rc.403`. Use the same CLI throughout. If you have multiple copies, set `GREGALE_CLI` to the absolute path of the one you want. The older rc.343 failed readiness with the newer Node starter in our setup.

```sh
export GREGALE_CLI="${GREGALE_CLI:-$(command -v gregale)}"
"$GREGALE_CLI" --non-interactive --json version
"$GREGALE_CLI" --non-interactive --json mcp server init --path stable
(cd stable && npm ci --ignore-scripts && npm test)
node prepare.mjs
```

The preparation script generates a second clean starter, checks the unmodified starter tests, applies the two changes and starts both versions on loopback. It prints a local check for each, then closes them. If the starter has changed, review the differences before adapting the example. The original tests that expect a complete working catalog will naturally fail on the deliberately broken version.

Expected local results for both versions are HTTP 200 on the app's own health endpoint. Only the original lists all three tools. The candidate returns RPC error `-32603` and its direct call says `Candidate, sample!`.

The separate permissions test from the guide runs locally with test identities.

```sh
(cd stable && node --test test/authorization-http.test.js)
```

## Optional hosted experiment

This creates a public demo and uses billable compute on a Gregale plan with MCP hosting. Use a sandbox account or workspace. Keep the generated name and the two sample folders unchanged. Each run needs a new name. Do not use any existing app or add credentials or customer data.

```sh
APP="mcp-check-$(node -p "require('node:crypto').randomBytes(5).toString('hex')")"
echo "$APP"
"$GREGALE_CLI" --non-interactive --json app get "$APP"
```

Continue only after the last command returns `not_found` for that name. Check the selected account and the name first. A login or network error is a reason to stop.

```sh
"$GREGALE_CLI" --non-interactive --json mcp server deploy --path stable --name "$APP" --size small --expected-serving-deployment '' > baseline.json
```

Inspect the receipt for `promoted: true` before continuing. If the CLI times out, inspect the existing deployment before taking further action.

```sh
node measure.mjs
"$GREGALE_CLI" --non-interactive --json release list --app "$APP"
```

The script verifies the original is serving, then submits the broken candidate against that app ID and serving deployment. It checks the normal app URL once before, repeatedly while the CLI runs, and three times afterwards. Each pair sends a list and a direct greeting concurrently. The loop waits two seconds after each pair. Times include the client network path.

Inspect `candidate-receipt.json` for the discovery failure and `observations.json` for every pair. A build error alone does not demonstrate this behavior. The release history should show all traffic on the baseline and none on the failed version. Sampling can miss brief interruptions. A successful list with a removed tool is a different case and needs a reviewed contract.

## Clean up

Even if a step fails, inspect the generated demo name and preview the deletion. After confirming it is the disposable app, delete it.

```sh
"$GREGALE_CLI" --non-interactive --json app delete "$APP" --dry-run
"$GREGALE_CLI" app delete "$APP"
```
