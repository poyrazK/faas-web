# Resume an accepted Gregale deployment

This fixture exposes `/ready` and `/version` on port 8080. Both return
`{"fixture":"resume-original-deploy"}`.

Use a fresh internal test app. Submit this directory once with the Gregale CLI
and `--source=worktree --no-wait`. Save the JSON receipt outside the source
directory. Start a waiter on the returned deployment ID, interrupt only that
local waiter, then run `gregale release wait` on the same ID from a second
terminal. Do not submit another deploy. Verify `/version` at the exact ID and
check that the app has a single deployment. Remove the test app afterward.
