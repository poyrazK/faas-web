Keep Firebase Auth for sign-in and Firestore for the data your app already uses. Add a FastAPI service on Gregale when you need a Python library or a separate HTTP API. Send the Firebase ID token your client already has, and verify it on the Python server before using the user's identity.

[Get the runnable example on GitHub](https://github.com/gregale-dev/firebase-fastapi-auth).

This example adds `GET /api/my-result`. It returns a fixed synthetic result and the signed-in user's verified UID. It doesn't read or write Firestore, change Security Rules, or use a service account key. [Download the runnable sample](/examples/firebase-fastapi-auth.zip).

## 1. Deploy the Python API

Start with a disposable Firebase project and test frontend. Get the **Firebase project ID**, not its numeric project number, from the Firebase console. Use the exact HTTPS origin of the frontend, with no trailing slash. From the unzipped directory, install and sign in to the [Gregale CLI](/docs/quickstart), then run:

```bash
APP="my-unique-firebase-python-demo"
gregale deploy --create-only --name "$APP"
gregale env set --app "$APP" \
  FIREBASE_PROJECT_ID="your-test-firebase-project-id" \
  FRONTEND_ORIGIN="https://YOUR_TEST_FRONTEND_HOST"
gregale deploy --name "$APP"
gregale app update "$APP" --visibility public --public-auth open --no-require-authn
```

The last command applies only to the disposable demo. The browser needs to reach FastAPI without a Gregale credential. FastAPI's protected route verifies Firebase's bearer token itself. Copy the app's actual HTTPS URL from the deployment. `/healthz` can confirm the process started, but it doesn't test Firebase.

## 2. Pass the existing user's ID token

Copy `client.ts` into the web app, set its API origin to your Gregale HTTPS URL, and call `loadMyPythonResult(auth)` with the Firebase Auth instance your app already uses. Enable the button after auth initialization so the existing user is available.

The important lines are:

```ts
const token = await user.getIdToken();
const response = await fetch(`${apiOrigin}/api/my-result`, {
  headers: { Authorization: `Bearer ${token}` },
  credentials: 'omit',
  redirect: 'error',
  cache: 'no-store',
});
```

Use the client SDK's [Firebase ID token](https://firebase.google.com/docs/reference/js/auth.user#getidtoken). A Firebase web API key, custom sign-in token, or Google OAuth access token won't work here. Keep tokens out of URLs and logs, and only send them to an API origin you control. In the browser, allow the exact frontend origin and the `Authorization` header; CORS itself isn't authentication.

## 3. What FastAPI checks

Google's [`verify_firebase_token`](https://google-auth.readthedocs.io/en/latest/reference/google.oauth2.id_token.html#google.oauth2.id_token.verify_firebase_token) checks the signature with Google's public Firebase certificates, checks token lifetime, and compares the audience to the project ID configured on the server. The sample also requires the corresponding Firebase issuer, a valid subject and authentication time, and a non-tenant session. It does not trust a project ID or UID sent in a request field. [Firebase's ID token documentation](https://firebase.google.com/docs/auth/admin/verify-id-tokens) lists the expected claims.

This is signature and claim verification, not a live revocation or disabled-user check. If you need to reject a revoked session before its existing ID token expires, use the [Firebase Admin SDK's revocation check](https://firebase.google.com/docs/auth/admin/manage-sessions#detect_id_token_revocation) with appropriately scoped server credentials. This sample does not verify App Check or support separate Identity Platform tenants. For higher traffic, use a certificate cache that honors Google's cache headers; the compact demo fetches public certificates for each verification.

## 4. Test the expected project and a different one

| Input                                                       | Expected result                                                          |
| ----------------------------------------------------------- | ------------------------------------------------------------------------ |
| Signed-in client from the configured Firebase project       | `200` and `{"uid":"<that user's UID>","result":"firebase-python-demo"}`. |
| Direct request without an Authorization header              | `401` and `WWW-Authenticate: Bearer`.                                    |
| Valid ID token from a different disposable Firebase project | `401`, even when Google signed it.                                       |

For the first check, call the helper from the published test frontend to include browser CORS. For the missing-token check, run `curl -i "$APP_URL/api/my-result"` after setting `APP_URL` to the deployed app URL. For the third, use a second test app signed in to a different project and send its short-lived ID token to the same endpoint from a private terminal. Don't paste live user tokens into chat or logs. This sample expects signed Firebase ID tokens: the [Firebase Auth Emulator issues unsigned tokens](https://firebase.google.com/docs/emulator-suite/connect_auth#id_tokens), which this API deliberately rejects.

If the expected token returns `401`, confirm the frontend and backend use the same Firebase project ID and that you sent the SDK's current `getIdToken()` result. If the route returns `503`, check that the API can fetch Google's public verification certificates. Never remove the audience or issuer check to get past an error.

## What stays on Firebase

Your existing frontend can continue to use the Firebase client SDK and Firestore Security Rules as before. If you later have Python read or write real data, design authorization separately: Firebase server client libraries [bypass Firestore Security Rules](https://firebase.google.com/docs/firestore/security/get-started). Checking an ID token does not by itself give the authenticated user permission to every document.

This adds a normal HTTPS route alongside Firebase. It does not migrate [callable functions](https://firebase.google.com/docs/functions/callable) or Firestore/Auth triggers. For the underlying deployment steps, see [the FastAPI deployment guide](/docs/deploy-fastapi).
