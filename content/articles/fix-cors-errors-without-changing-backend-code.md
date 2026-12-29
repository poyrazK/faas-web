**On Gregale, one command fixes a browser CORS error without touching your
backend: `gregale edge cors allow my-api https://app.example.com`. Gregale's
edge answers the browser's preflight and adds the CORS headers to your app's
responses.** The preflight `OPTIONS` request is answered with `204` at the
edge, so it never wakes your app or reaches your code. Edge rules, CORS rules
included, are in beta on every plan, Free included. We tried it from a real
browser against an app that knows nothing about CORS:
[what the browser said before and after](#before-and-after-in-a-real-browser).

## Fix it

Pick the one command that fits:

```bash
# Let your frontend call the API
gregale edge cors allow my-api https://app.example.com

# Or: several origins, local development, and cookies from the browser
gregale edge cors allow my-api https://app.example.com https://admin.example.com http://localhost:3000 --credentials
```

An app has one CORS rule per address, so a second `allow` is refused with "already covers host". To
add an origin later, delete the rule and create it again with the full list:

```bash
gregale edge cors list my-api
gregale edge cors delete <rule-id>
```

The defaults cover most APIs:

| Setting                  | Default                                                                                  |
| ------------------------ | ---------------------------------------------------------------------------------------- |
| Methods                  | `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `OPTIONS`                                       |
| Request headers          | `*`; with `--credentials`: `Accept`, `Authorization`, `Content-Type`, `X-Requested-With` |
| `Access-Control-Max-Age` | 600 seconds (`--max-age`, at most 86400)                                                 |
| Host                     | The app's first verified custom domain, or its own address when it has none (`--host`)   |

**`--allow-header` replaces the default headers, it doesn't add to them.** When we allowed only
`X-Request-Id`, that header worked and every JSON `POST` broke, because `Content-Type` was no longer
on the list. Name every header your frontend sends:

```bash
gregale edge cors allow my-api https://app.example.com \
  --allow-header Content-Type --allow-header Authorization --allow-header X-Request-Id
```

## Match the error to the fix

These are Chrome's words, shortened:

| What the browser console says                                                                      | Fix                                                                             |
| -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| No 'Access-Control-Allow-Origin' header is present on the requested resource                       | Allow the page's origin, exactly as the browser sends it: scheme, host and port |
| Response to preflight request doesn't pass access control check                                    | Your app doesn't answer `OPTIONS`; the CORS rule answers it at the edge         |
| The value of 'Access-Control-Allow-Credentials' is '' which must be 'true'                         | The page sends cookies; create the rule with `--credentials`                    |
| The value of 'Access-Control-Allow-Origin' must not be the wildcard '\*' when credentials are sent | List the origins and add `--credentials`                                        |
| Request header field x-request-id is not allowed by Access-Control-Allow-Headers                   | Name it with `--allow-header`, together with the headers you already use        |

A CORS error is the browser's rule, not your server's: the same request
from `curl` works. That is why the fix belongs in front of the app.

## Before and after in a real browser

On December 29, 2026 we deployed an API that sends no CORS headers and answers `OPTIONS` with 405.
From a page on another origin, we called it with `fetch` in Chrome, and counted in the app which
calls arrived.

| Call from the page           | Without a rule                              | With one `cors allow` |
| ---------------------------- | ------------------------------------------- | --------------------- |
| `GET`                        | Blocked, **but the app had answered it**    | Works                 |
| Form `POST`                  | Blocked, **but the app had carried it out** | Works                 |
| JSON `POST`                  | Blocked at the preflight; never arrived     | Works                 |
| The app answers 404 or 500   | The page sees only "Failed to fetch"        | Status and body       |
| The API key is missing (401) | The page sees only "Failed to fetch"        | Status and body       |
| A rate limit answers (429)   | The page sees only "Failed to fetch"        | Status and body       |

The rule worked half a second after the command returned. We then sent 20 preflights, and the app's
count of `OPTIONS` requests didn't move: all 20 were answered at the edge.

Two things to take from the table:

- **A CORS error doesn't mean that nothing happened.** The browser sends a plain `GET` or a form
  `POST` first and hides the answer afterwards. If your page retries a "failed" form, the order
  can be placed twice. It also means that CORS doesn't protect an API; a key or a login does.
- **"Failed to fetch" often hides an ordinary error.** Once the rule is there, the page can read the
  real 401, 429 or 500.

## Full control with an edge rule

`gregale edge cors allow` creates a simple `cors` edge rule. For other
methods, several hosts or a different path, write the rule yourself
(`POST /v1/apps/{slug}/edge-rules`):

```json
{
  "kind": "cors",
  "match_host": "api.example.com",
  "match_path": "/**",
  "action": {
    "allow_origins": ["https://app.example.com", "https://*.example.com"],
    "allow_methods": ["GET", "POST"],
    "allow_headers": ["Authorization", "Content-Type"],
    "allow_credentials": true,
    "max_age_seconds": 600
  }
}
```

An origin is `*`, `https://host[:port]`, `https://*.host` for subdomains, or
`https://host:*` for any port. To protect your users, `*` can't be combined
with `allow_credentials`, and neither can a wildcard under a public suffix
such as `https://*.vercel.app` or `https://*.github.io`, where anyone can
register a name. On Hobby and above, a CORS preset (`/v1/cors-presets`) shares
one origin list across several rules.

## Several APIs, one list of origins

When two APIs each keep their own list, a moved frontend works with one and fails with the other. On Hobby and
above, save the list once as a preset. Leave out `app_id`, so that rules on every app in the account can use it.
Send this to `POST /v1/cors-presets`:

```json
{
  "name": "shop-frontends",
  "allow_origins": ["https://app.example.com"],
  "allow_methods": ["GET"],
  "allow_headers": ["Authorization"],
  "allow_credentials": false,
  "max_age_seconds": 600
}
```

Then point a rule on each app at it, with `POST /v1/apps/{slug}/edge-rules`:

```json
{
  "kind": "cors",
  "match_host": "api.example.com",
  "match_path": "/**",
  "priority": 100,
  "enabled": true,
  "action": { "cors_preset_id": "PRESET_ID" }
}
```

When the frontend moves, send one `PATCH /v1/cors-presets/PRESET_ID` with the new list. It replaces the old
list, so include both addresses while you move. We tried this with two APIs on Gregale. After one change, both
accepted the new origin and refused the old one, and neither was deployed again.

A preset only affects rules that point to it. Before you delete one, remove those rules. The
[test files](/examples/api-edge-scenarios.zip) are in the `shared-cors` folder.

## How other platforms compare

| Platform    | Adding CORS to a backend without changing its code                                                                                                                       |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Gregale** | One command; the edge answers the preflight and adds the headers, and preflights never wake the app                                                                      |
| **Vercel**  | `headers` in `vercel.json` set fixed headers; for preflights or an origin that varies by request, Vercel points to middleware or an `OPTIONS` route handler in your code |
| **Render**  | Custom header rules are a static-site feature; a web service sends its own CORS headers                                                                                  |
| **Railway** | No header setting; a Railway moderator says you would code your application to send those headers                                                                        |
| **Fly.io**  | `fly.toml` can add fixed response headers, the same for every origin; the app still answers preflights                                                                   |

Checked against each vendor's public documentation and forum answers on
November 27, 2026:
[Vercel: how to enable CORS](https://vercel.com/kb/guide/how-to-enable-cors),
[Render static site headers](https://render.com/docs/static-site-headers),
[Railway: adding custom HTTP headers](https://station.railway.com/questions/how-to-add-custom-http-headers-to-deploy-e284959e),
[Fly.io response header modification](https://community.fly.io/t/new-feature-basic-http-response-header-modification/3594).

## Pricing

CORS rules cost nothing extra. They count toward your plan's edge rules per
app: 5 on Free, 25 on Hobby ($10 a month), 100 on Pro ($30) and 500 on Scale
($99). Preflights answered at the edge never wake your app, so they add no
running time. See [Edge rules](/docs/edge-rules#cors) and
[Gregale pricing](/pricing).

[See a split Next.js and FastAPI deployment with exact origin configuration](/articles/connect-vercel-preview-to-backend-pr#production-one-fixed-address).

Deploying both apps? [Put React and FastAPI on one origin with an edge route](/articles/host-frontend-and-api-on-same-domain#example-react-and-fastapi) and skip cross-origin configuration for those requests.

If both apps belong to the same site, another option is to [serve the frontend and API on one hostname](/articles/host-frontend-and-api-on-same-domain) so the browser can call a relative API URL.
