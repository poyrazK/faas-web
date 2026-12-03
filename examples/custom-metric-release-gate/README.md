# Custom metric rollback drill

**Unverified on Gregale.** The hosted test created an isolated app, then the
documented release-gate API returned `404 no such API route`. Cleanup was
verified. Do not interpret the working local fixture as proof of hosted rollback.
Rerun against a workspace where the release-gate API and custom metrics are
available.

The drill uses no Stripe account, payment, external database, or customer data.
Both releases return HTTP 200 from checkout. Only v1 records the order in the
test instance's memory. A separate GET checks for the exact synthetic order ID.
This deliberately does not test durable or multi-instance order storage.

Install the Gregale CLI, Bash, curl, jq, OpenSSL and either `uuidgen` or Linux's
UUID generator. With a key scoped to a **disposable workspace**, export it as
`GREGALE_TOKEN` and run `bash run-demo.sh`. The script reserves a new public
synthetic app and only deletes it after confirming its ID. It uses only the
Gregale API at api.gregale.dev and the new app's Gregale hostname, not any
existing deployment. It pushes numeric metrics from the external tester rather
than giving an app a deploy credential.

A pass requires the same stable URL to return v1, then v2, then v1; checkout
returns 200 in both releases; and the v2 deployment records
`abort_post_release_gate` for the named metric gate with at least three judged
samples. The script does not manually roll back. It reports if cleanup could
not be verified. Deploy, metric ingestion, and decision evidence are separate.
