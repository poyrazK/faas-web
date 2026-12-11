# Webhook tester backend

The API behind [gregale.dev/tools/webhook-tester](https://gregale.dev/tools/webhook-tester):
a request bin that keeps captured requests in memory only. Node.js 22+, no
dependencies.

| Route                                        | What it does                                                |
| -------------------------------------------- | ----------------------------------------------------------- |
| `POST /api/bins`                             | Creates a URL; returns its `id` and the `key` that reads it |
| `ANY /h/<id>[/…]`                            | Captures the request and answers with the bin's status      |
| `GET /api/bins/<id>/requests?after=N&wait=S` | Requests after `N`, waiting up to `S` seconds (max 25)      |
| `PATCH /api/bins/<id>`                       | Changes the status the URL answers with                     |
| `DELETE /api/bins/<id>`                      | Deletes the URL and its requests                            |

The API routes need `Authorization: Bearer <key>` and answer 404 for a wrong
key. Only origins in `ALLOWED_ORIGINS` (default `https://gregale.dev`) get
CORS headers on them; webhook URLs allow any origin.

Limits are in `DEFAULTS` in `server.mjs`; the page's copy reads them from
`src/lib/webhook-tester.ts`, and a test keeps the two equal. Captured `Cookie`
headers and the forwarding and trace headers Gregale's proxies add are never
stored, and the response body never contains anything from the request.

Run the tests with `node --test`. It runs as one always-on instance
(`gregale.yaml`), because the bins live in that process:

```sh
gregale deploy --path services/webhook-tester --name webhook-tester --size small
```

The app's release policy is `immediate` (`gregale app webhook-tester
--release-policy immediate`): a canary would run two versions side by side,
each with its own bins.
