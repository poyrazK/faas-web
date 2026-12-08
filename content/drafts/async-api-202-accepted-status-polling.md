# Return 202 Accepted for a slow API endpoint

> **Draft. Not for publication.** The synthetic API deployed, but async edge-rule creation returned HTTP 403 `capability_not_released` on the test account. No hosted 202, duplicate submission, or completed result was observed. The disposable app was removed.

A request that starts a report does not have to stay open until the report is finished. Return HTTP `202 Accepted` with an ID and a status URL, then let the caller check back. On Gregale an [async edge rule](/docs/edge-rules#async) can accept the request and deliver it later to the HTTP handler you already have. The initial `202` means the work was accepted, not that it succeeded.

The async edge rule is a preview on eligible paid plans. Confirm it is enabled for your account before choosing it. This example uses synthetic data and an existing, disposable HTTP app; it does not use a payment integration, database, or webhook sender.

## 1. Run the export normally first

The starter's `POST /exports` accepts JSON such as `{"region":"north"}` and returns a tiny CSV inside a JSON object. It takes about three seconds at the handler to make the synchronous behavior visible. Locally, `node --test` exercises the request and the exact result; `node server.mjs` runs the server on port 8080. Deploy the starter to a disposable Gregale HTTP app and check `GET /healthz` for the `async-export-v1` marker. Do not use a worker or Job app for this rule: the target needs an HTTP request invocation listener.

## 2. Accept the request at the edge

Set `APP` to the disposable app's slug and `HOST` to its exact Gregale hostname, without the scheme. Add a rule for the export route and a random test marker. The marker limits this disposable drill; it is not production authentication.

```bash
export DEMO_MATCH_HEADER="$(node -e "console.log(require('node:crypto').randomUUID())")"
gregale --json edge rule create --app "$APP" --kind async \
  --match-host "$HOST" --match-path /exports --match-method POST \
  --match-header "X-Fixture-Run=$DEMO_MATCH_HEADER" \
  --async-max-attempts 1 --async-max-age-seconds 180
```

Keep the returned rule ID for cleanup. One attempt is intentional in this drill; production retry policy should account for which failures are safe to retry. The edge stores the accepted request and returns its invocation ID and `status_url`. The backend later receives the original method, path, JSON body and safe headers. It does not receive the original `Authorization` or `Cookie` header from the queue.

Send a POST with a fresh `Idempotency-Key` that your client retains for this export. Use the app's normal ingress credentials if it is protected. The Gregale platform API key is not needed on a public app request and must never be sent to a browser.

```bash
KEY="$(node -e "console.log(require('node:crypto').randomUUID())")"
curl -si "https://$HOST/exports" \
  -H 'Content-Type: application/json' \
  -H "Idempotency-Key: $KEY" \
  -H "X-Fixture-Run: $DEMO_MATCH_HEADER" \
  --data '{"region":"north"}'
```

Look for `202`, an `id`, and a `status_url`. Retrying the same request with the same key is meant to return the existing invocation rather than enqueue another. Do not reuse the key with a changed body. Reusing a key is not an exactly-once guarantee for handler execution; deduplicate side effects in the handler when it can run again.

## 3. Poll the status from your server

The returned URL is for the Gregale platform API, not `/exports` on the app. For this account-owned run, first confirm the URL is exactly `https://api.gregale.dev/v1/invocations/<id>`, then send a server-only account credential with `apps:read` there. Do not follow an unexpected redirect with a key. An invocation ID is a receipt, not permission to read an invocation.

```bash
# Copy the invocation ID from the accepted response.
curl --fail-with-body "https://api.gregale.dev/v1/invocations/$INVOCATION_ID" \
  -H "Authorization: Bearer $GREGALE_READ_TOKEN"
```

Poll with backoff and a deadline. On `completed`, read `result`; the sample result contains `fixture`, `region` and `csv`. On a terminal failure, stop polling and show an error rather than treating the initial `202` as success. For a browser UI, expose an app-owned status endpoint that checks whether the signed-in user owns the export, then read Gregale from your server. Never give the browser a platform account key. Use object storage and return a reference for large exports; [async results have a retention and size limit](/docs/event-driven#async-results).

## 4. Test the distinction, then clean up

Use the included proof script after configuring the rule. On a test-only app, the script checks exact CSV output, receipt reuse, a different payload rejected with the same key, anonymous status refusal, and one dispatch attempt. It polls for at most 30 reads, prints only a summary, and rejects unpublished/unexpected status hosts before using credentials. If the feature is unavailable, stop and remove the app instead of treating a regular handler response as proof.

```bash
# Export APP_ORIGIN, APP_ID, DEMO_MATCH_HEADER and a server-only GREGALE_TOKEN.
# Set optional APP_ACCESS_TOKEN only when the fixture requires a separate ingress bearer.
node verify-hosted.mjs
```

Delete the individual test rule and the disposable app when finished. This fixture is deliberately small; add per-user authorization, quotas, and an app-level ownership check before adapting it to customer exports. Use a [Gregale Job](/docs/jobs) instead if the work needs to exceed the HTTP invocation timeout.

## Questions

**Does HTTP 202 mean the export is ready?** No. It means the request was accepted for processing. Read the invocation state for the final outcome.

**What if the first response never reaches my client?** Retry the same request with its original idempotency key. Do not generate a new key for the same attempt, or reuse it for different input.

**Can my browser poll the platform status URL directly?** Do not expose your account credential there. Poll through your application's own authenticated status endpoint and verify that the user owns the export.
