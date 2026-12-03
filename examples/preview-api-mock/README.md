# Mock an API in a Gregale PR preview

The mock uses a fixed JSON response for GET /api/orders. No actual order data is used.

## Run the hosted drill

Use Bash, curl, jq, openssl, and a current Gregale CLI. Set GREGALE_TOKEN
with permission to create, deploy, manage edge rules and remove disposable
apps and previews in your test workspace. Do not put the token in source.

Run `bash run-demo.sh`. It creates a temporary undeployed parent and an
API-provisioned preview for synthetic PR number 1, with no GitHub connection.
It deploys the fixture only to the preview. It verifies the app-owned 404,
edge 200 with sample orders, unchanged POST, edge 503, another app-owned 404
after disabling the rule, identical frontend bytes and unchanged deployment.

The script attempts to delete only apps whose IDs match its creation receipts
and verifies their removal. It reports any cleanup it cannot verify. Preview
replicas are public for this drill and serve synthetic data only. The preview
has a one-hour lease; no production account settings or DNS are changed.

## Run the frontend locally

From this directory run `python3 app/app.py` and open
http://localhost:8080. The local server intentionally has no orders API, so
it shows the fallback state. Edge mocks require a Gregale preview.
