You can mock an API for frontend development by returning fixed JSON on the
same preview URL that serves your UI. On a Gregale PR preview, a
[`respond` edge rule](/docs/edge-rules#respond) can answer
`GET /api/orders` before the real endpoint exists. Your frontend keeps
calling `fetch('/api/orders')`; once the backend is ready, disable the rule
and let that same request reach the app.

[Download the runnable starter](/examples/preview-api-mock.zip).
It includes an orders page, a server that deliberately returns 404 on the
orders endpoint, and a script to check the success, error and fallback
responses on a disposable preview.

## 1. Use a pull request preview, not your production app

Start with a [Gregale PR preview](/docs/preview-environments) for the
frontend. In the commands below, set `PREVIEW_APP` to its app slug and
`PREVIEW_HOST` to the exact hostname from the preview URL, without
`https://`. Run these commands with permission to manage that preview's edge
rules. Gregale only accepts `respond` rules on preview apps. Use synthetic
data, especially if anyone with the preview URL can open it.

## 2. Mock one route and one HTTP method

```sh
gregale edge rule create --app "$PREVIEW_APP" --kind respond \
  --match-host "$PREVIEW_HOST" --match-path /api/orders --match-method GET \
  --respond-status 200 \
  --respond-body '{"orders":[{"id":"demo-1042","status":"shipped"}]}'
```

Save the rule ID from the command. Open the orders page to see the sample
order. A `POST /api/orders` still reaches the app because only GET matches.
Keep the fixture shaped like the real response so the UI does not end up
depending on fields the backend won't return.

## 3. Rehearse the error and hand the route back to the app

Set `RULE_ID` to the ID you saved, then change the response on the same rule:

```sh
gregale edge rule update "$RULE_ID" --app "$PREVIEW_APP" --kind respond \
  --respond-status 503 --respond-body '{"error":"orders temporarily unavailable"}'
```

Reload the page or click **Load orders** to check the unavailable state. This
is a synthetic 503 for testing the UI, not an outage in your backend. Then
disable the rule:

```sh
gregale edge rule update "$RULE_ID" --app "$PREVIEW_APP" --disable
```

The starter expects the app's distinctive 404 body again. A real app would
now serve whatever response its endpoint implements. Verify that response
before asking reviewers to rely on it. The script compares the HTML before
and after and confirms the same deployment serves the preview.

## What happened when we ran it

We ran these commands on December 30, 2026, on a preview of a small Node.js app
that has no orders endpoint. Creating the preview from its branch took 89
seconds.

| The answer                         | The request                                            |
| ---------------------------------- | ------------------------------------------------------ |
| `404` from the app                 | `GET /api/orders` before the rule existed              |
| `200` with the sample order        | The same request with the rule on                      |
| `404` from the app                 | `POST /api/orders` with the rule on: only GET matches  |
| `503` with the planned error       | `GET /api/orders` after switching the rule to an error |
| `404` from the app                 | `GET /api/orders` after `--disable`                    |
| Refused: preview applications only | Creating the same rule on the production app           |

The app's own log shows the three requests it answered. The sample order and
the `503` came from the edge and never reached the app, so a working mock tells
you nothing about whether the backend works.

## When to use an edge mock

Use it for a fixed success, empty or error response on a shared preview.
It doesn't persist writes, simulate authentication or replace backend
integration tests. Prefer a stateful mock or a real test backend when you
need a sequence of requests to change data.

## How other platforms compare

| Option                        | How the mock is served                                                                                                                                        |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Mock Service Worker (MSW)** | A library in your frontend code. It uses the Service Worker API to intercept requests in the browser, and works with `fetch`, Axios and other clients         |
| **Vercel Routing Middleware** | Code that runs before a request and can return its own response. `VERCEL_ENV` is `preview` on preview deployments, so the code can limit the mock to previews |
| **Netlify Edge Functions**    | Code at the edge that can modify network requests. `context.deploy.context` names the deploy context, such as `deploy-preview`                                |
| **Gregale**                   | A `respond` edge rule set from the CLI with no code change. Gregale accepts it only on preview apps, and one command disables it                              |

MSW runs in the browser or Node.js process that loads it, so it needs a change to your code and only affects clients that start it. A platform-side mock answers the shared preview URL instead, with no change to the frontend bundle.

Checked against each vendor's public documentation on December 7, 2026:
[MSW](https://mswjs.io/docs/),
[Vercel Routing Middleware](https://vercel.com/docs/routing-middleware),
[Vercel system environment variables](https://vercel.com/docs/environment-variables/system-environment-variables),
[Netlify Edge Functions API](https://docs.netlify.com/build/edge-functions/api/).

If the frontend and API will eventually run as separate services, see
[how to put them behind one hostname](/articles/host-frontend-and-api-on-same-domain).
