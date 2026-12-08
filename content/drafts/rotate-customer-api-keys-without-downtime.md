# Rotate a customer’s API key without downtime

> **Draft. Not for publication.** The synthetic API deployed, but enabling consumer-key auth returned HTTP 403 `capability_not_released` on the test account. No hosted consumer credential was minted or revoked. The disposable app was removed.

Rotate an API customer’s key by issuing a second credential for the **same consumer**, switching the client, and revoking only the old key. The overlap is deliberate: replacing or revoking the only working credential first can cut off a client that has not picked up its new secret.

This is about the keys **your customers use to call your app**, not your Gregale owner API key, deploy token, or a secret stored inside a container. There is no app redeploy and no billing setup in this example.

## Start with an app that requires consumer keys

Use one new disposable app, not an existing customer API. The included fixture returns synthetic JSON at `/rotation-proof` and does not implement platform auth itself. Confirm the API consumers capability is enabled for the account. A paid plan alone does not establish access. Use a workspace with spare quota for two keys, and an operator credential with read and deployment-write access plus the account’s MFA policy satisfied. Create and revoke routes are distinct from API monetization; do not set trials, billing scopes, or rate cards.

On this disposable public-host app, use Gregale’s consumer-key gate instead of the platform owner-token gate. After deploying, configure it with:

```sh
gregale app update "$APP" --public-auth open --no-require-authn --consumer-auth-mode required
```

Do not apply that command blindly to an existing private app. Make sure an anonymous GET to the test route is blocked with `401 consumer_key_required` before issuing credentials.

## Issue, switch, revoke

1. Create a consumer for the test customer. Give it a stable external reference from your own system: `gregale consumers create "$APP" --external-ref rotation-demo --name "Rotation demo"`.
2. Issue its first test key with `gregale consumers key-create "$APP" CONSUMER_ID --name rotation-old --scopes read`. The credential is returned only on creation. Store it in the test client’s secret store, never in a URL, a log, or a repository. Confirm a GET returns the app’s fixture JSON.
3. Issue a second key on that same consumer ID, with another name and the same minimum scopes. Verify the old and new keys both work. Hand the new key to the client through your usual secret-delivery process, then confirm the client switched before revoking.
4. Delete the **old key ID** at `DELETE /v1/apps/{slug}/consumers/{consumer_id}/keys/{key_id}`. The response has a revocation time and no secret. Do not delete the consumer: that cuts off all of its keys. Confirm the old key is rejected and the new one still returns the same JSON.

## What to verify

The included `verify.py` automates the sequence and reports statuses, the unchanged deployment ID, and the unchanged active consumer ID. It expects a new app named `dot-consumer-<10–16 lowercase hex digits>`, its exact app ID, and one 100%-serving deployment. It reads the owner token from `GREGALE_TOKEN`; avoid shell tracing and debug HTTP. It never prints the customer keys. Delete the disposable app after the run, even if a step fails.

Before revocation, a failed client cutover can use the old key while you fix the client. After revocation, do not assume the retired key can be restored; issue a fresh credential if needed. If the old credential is suspected compromised, minimize or skip the overlap in favor of containment.

**Does a new key reset the tenant’s identity?** No. In this flow both keys belong to the same app consumer ID. A quota keyed by consumer identity can stay with the consumer rather than the credential.

**Can I rotate if I am at the key cap?** An overlap needs an extra active key slot. Check the app and account limits first rather than revoking the only functioning credential.

[Gregale consumer API reference](https://gregale.dev/docs/api/consumers) · [Consumer auth settings](https://gregale.dev/docs/api-monetization)
