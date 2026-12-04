An API gateway can validate a JWT before your backend sees the request. On Gregale, put a JWT rule on the exact hostname, method and path you want to protect. The rule verifies the signature with the issuer's public keys, matches the issuer and audience, and rejects expired tokens. Add it on Hobby or above. [JWT rule reference](/docs/edge-rules#jwt)

## Decide what the edge checks

Use the issuer URI your identity provider puts in `iss`, its HTTPS JWKS URL, the provider's signing algorithm, and an audience issued for your API. Use **access tokens** meant for this API, not ID tokens meant for a browser client. Require expiration. A shared issuer alone does not tell you the token belongs to your application.

A passing JWT identifies the caller. Keep tenant, object and operation authorization in the backend. Protect any alternate ingress path too. Don't remove another authentication layer from a real app just because the demo is intentionally narrow.

## Set up a disposable issuer and app

The [starter](/examples/api-edge-scenarios.zip) includes a tiny Node service that serves only synthetic data and a public JWKS. A local signing key is generated for the test; it is **not** uploaded. Run these commands from the starter's `edge-jwt` directory with Node 24 and a signed-in Gregale CLI:

```bash
scratch=$(mktemp -d)
node demo.mjs stage "$scratch/app" "$scratch/keys"
```

Deploy **only** `"$scratch/app"` to a new, unused app name in a disposable Gregale workspace. Leave `"$scratch/keys"` on your machine. Use an open public URL for this synthetic app so that the edge JWT rule is what controls `/api/report` and the gateway can read the JWKS without credentials. Never switch a real app to open for this exercise. The starter's `/api/report` contains no private data even before the rule is enabled.

```bash
APP="dot-edge-jwt-$(node -e "process.stdout.write(require('node:crypto').randomBytes(6).toString('hex'))")"
# Reserve this exact new slug before uploading, and stop on any non-2xx response.
curl --fail-with-body -sS https://api.gregale.dev/v1/apps \
  -H "Authorization: Bearer $GREGALE_TOKEN" -H 'Content-Type: application/json' \
  --data "{\"slug\":\"$APP\",\"type\":\"app\",\"visibility\":\"public\"}"
# Continue only after confirming the returned slug and new app ID.
gregale deploy --name "$APP" --path "$scratch/app" --source=worktree --wait
gregale app update "$APP" --visibility public --public-auth open --no-require-authn
ORIGIN="https://$APP.gregale.dev"
```

Use the exact canonical HTTPS origin printed for your app if it differs. Record the 100%-traffic deployment ID with `gregale --json release traffic status "$APP"`.

## Require a JWT for one route

Add the rule only to `GET /api/report`. Keep the exact JWKS path reachable without a token, or the gateway cannot read the public key.

```bash
gregale edge rule create --app "$APP" --kind jwt \
  --match-host "${ORIGIN#https://}" --match-path /api/report --match-method GET \
  --jwt-issuer "$ORIGIN" --jwt-jwks-url "$ORIGIN/.well-known/jwks.json" \
  --jwt-algorithm RS256 --jwt-audience gregale-report-demo --jwt-require-exp
```

The example uses the app as its own deterministic demo key host, not as a real identity provider. In production, get the issuer and key URL from your identity provider's official configuration. Take care with trailing slashes: the rule issuer must match the token's exact issuer.

## Verify the rule with real HTTP requests

```bash
node demo.mjs check "$ORIGIN" "$scratch/app" "$scratch/keys"
gregale --json release traffic status "$APP"
```

The verifier checks that the public key on the test host matches the local fixture before sending any tokens. It refuses redirects and prints only status codes. The expected outcomes are:

| Request                                          | Expected result                  |
| ------------------------------------------------ | -------------------------------- |
| Correct signature, issuer, audience and lifetime | 200, exact synthetic report JSON |
| Expired token                                    | 401 from the edge                |
| Token for another audience                       | 401 from the edge                |
| No bearer token                                  | 401 from the edge                |

Check that the serving deployment ID is unchanged. This is a live check of the result; a rule trace can show which policy matches, but does not fetch JWKS or verify a token.

If the valid token returns 503, check that the gateway can read the HTTPS JWKS and that the key's `kid` and algorithm match. If all requests return 401, including the valid one, confirm the fixture's app-wide authentication isn't intercepting the request, then verify the exact issuer and audience. Don't relax validation on a real app to make a test pass.

When done, delete only the newly created disposable app, confirm it is gone, and remove the local signing key. No production identity provider, credentials or customer data are needed.

## What we verified on Gregale

On a disposable Gregale app, we fetched the fixture’s public JWKS and got the exact report JSON with a valid token. The expired token, wrong-audience token, and missing token each got an edge 401. The test used only throwaway signing keys and the disposable app was removed.
