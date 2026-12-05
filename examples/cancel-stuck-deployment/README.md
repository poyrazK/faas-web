# Cancel a build while the current revision keeps serving

This fixture uses one disposable internal Gregale app. Export a deploy-capable
`FAAS_TOKEN` for a test workspace and run `bash create-app.sh NEW-TEST-SLUG`
before deploying. The helper refuses to reuse an app name.

Deploy `baseline/` first. It returns `{"revision":"baseline"}` at `/version`.
Then deploy `candidate/` with `--no-wait`, save the exact candidate deployment
ID, and cancel that ID while the deployment is still in progress. The
candidate's build has one bounded 25-second delay to make the drill easier to
repeat. Do not add that delay to an actual production Dockerfile.

Check the candidate's terminal state and confirm the baseline still has 100%
of traffic and returns the same response. Remove the disposable app when done.
