A Vercel frontend preview doesn't know which backend belongs to its pull request. If you set its API URL to production, a reviewer can open a preview and still write to real data. Keep the frontend on Vercel, connect the backend on Gregale to the same GitHub repository, and let a server-side route match both the **PR number** and **full commit SHA** before the backend performs a write.

[Get the runnable example on GitHub](https://github.com/gregale-dev/vercel-backend-pr-preview).

This walkthrough is for a single GitHub repository with a Next.js frontend and FastAPI backend. [Download the runnable example](/examples/vercel-backend-pr-preview.zip). Its only write is one fixed row in a temporary, in-memory SQLite database. No real orders, credentials, or saved data are involved.

## 1. Set up two previews from the same repo

Use a disposable repository and test app. Commit the example files at the repository root. In Vercel, import that repository and set **Root Directory** to `frontend`. The Git-connected project uses the [Vercel system variables](https://vercel.com/docs/environment-variables/system-environment-variables) at runtime; enable their automatic exposure if you previously disabled it.

In Gregale, create a disposable app from the same GitHub repository, using the repository root for the FastAPI service. The repository's default branch is the parent app's deploy branch in this example. [Connect and bind the GitHub repository](/docs/deploy-from-github#deploy-from-github), with PR previews enabled. On Vercel, set `GREGALE_PREVIEW_PARENT_SLUG` to this app's slug under **Preview** only, then deploy a new preview. Don't add a production API URL to the demo.

Open a same-repository PR into the default branch. Use the deployment URL for the PR commit, not a branch alias that moves as you push. If Vercel built the branch before the PR existed, the PR number may be blank in that deployment. Push a new commit after opening the PR, and open the new deployment.

The Gregale preview inherits the parent app's ingress gates. For this credential-free example, if the **disposable synthetic-only parent** isn't already reachable without credentials, open its ingress using the [Gregale CLI](/docs/quickstart). Never run this against a real backend:

```bash
APP="your-disposable-demo-app-slug"
gregale app update "$APP" --visibility public --public-auth open --no-require-authn
```

Before running the demo, check that the `gregale-preview` GitHub check is green for the same full SHA. Copy the actual preview origin from the Gregale PR comment and verify it returns `{"status":"ok"}` at `/healthz` without credentials:

```bash
PREVIEW_URL="https://THE_PREVIEW_HOST_FROM_THE_PR_COMMENT"
curl -fsS "${PREVIEW_URL}/healthz"
```

Check that the preview origin matches the URL shape below rather than inferring it from the parent app's domain. [Gregale's preview docs](/docs/preview-environments) explain the URL, gates, quotas and lifecycle.

## 2. Resolve the backend on the server and reject mismatches

The browser posts to its own Next.js route at `/api/preview-check`. The route runs only when `VERCEL_ENV=preview` and both Git values are present and valid. It builds one URL from the server-configured app slug and the PR number:

```text
https://pr-<VERCEL_GIT_PULL_REQUEST_ID>-<GREGALE_PREVIEW_PARENT_SLUG>.gregale.dev/preview-check
```

The route sends `X-Expected-PR` and `X-Expected-Commit` from Vercel's deployment environment. It doesn't use a URL from the browser, doesn't follow redirects, and never retries against a production host. No browser CORS rule is needed for this route because the cross-host request is server to server.

The FastAPI handler checks `GREGALE_PREVIEW=1`, `GREGALE_PR_NUMBER` and the instance's [serving `FAAS_COMMIT_SHA`](/docs/trace-propagation#deployment-identity) **in the request that does the write**. If they don't match, it returns `409` before opening SQLite. A separate health check isn't enough: the stable backend PR URL could change revisions between a check and a later write. The frontend validates the receipt and shows a visible `503` if the backend is missing, stale, unreachable, or otherwise fails the check.

The pairing check is **not authentication**. For a real app, protect the preview frontend and require authorized access at the backend. Use a separate datastore with least-privilege test credentials and synthetic fixtures; keep production database credentials, payment secrets and webhook targets out of both preview environments. A separate URL does not isolate data, and [Gregale doesn't automatically provision a database or bucket per PR](/docs/preview-environments#internal-service-calls-from-a-preview).

### Production: one fixed address

For the live site you don't need the pairing. Deploy the backend once, and give Vercel its
address as `NEXT_PUBLIC_API_BASE_URL`, scoped to **Production**. Next.js builds that value
into the browser code, so redeploy the site after you change it, and never put a key in it.

If the browser calls the API directly, FastAPI has to allow the site's exact origin:

```python
app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://your-frontend.vercel.app"],
    allow_methods=["GET"],
)
```

When `curl` works and the browser doesn't, compare the request's `Origin` header with that
list. Don't allow all of `*.vercel.app`: anybody can deploy there. CORS also isn't a login,
so check permissions in the API. [This example](https://github.com/gregale-dev/nextjs-vercel-fastapi-gregale)
has both parts.

## 3. Verify a match and a failure

1. Open the Vercel deployment URL for the PR commit and click **Run synthetic write**. The receipt must show the PR number, the full SHA from the GitHub PR, `synthetic-memory` and `preview-demo`.
2. Make a small edit to the backend source and push it on the same PR. Wait for both previews on the new SHA. The new Vercel deployment should return the new SHA. Reopen the _old_ immutable Vercel deployment URL and run the check again. Expect `503` and **Backend preview unavailable or on a different commit**, since Gregale's stable PR URL now serves the new commit.
3. For a missing-backend check, use a valid but unused slug in the Vercel test branch's Preview variable and create a new preview deployment. It should show the same `503`, without a fallback. Restore the branch variable after the test. Closing a PR isn't an instant missing-backend test because Gregale can keep it reachable during a grace period.

If frontend-only or ignored-path changes skip the Gregale rebuild, the exact-match recipe intentionally refuses to pair the two deployments. Include a backend source change in the demo's verification push. If you use separate repos, their SHAs will legitimately differ; use an explicit, reviewed mapping from the frontend deployment to the intended backend commit instead of comparing unrelated SHAs.

For one fixed backend address rather than a backend per PR, use [the production setup above](#production-one-fixed-address). If each backend preview also needs its own database, see [connect a FastAPI preview to its own Supabase branch](/articles/host-python-fastapi-with-supabase#give-each-pull-request-its-own-supabase-branch).

For a browser test that runs on each preview, see [how to run Playwright on every pull request](/articles/run-playwright-on-every-pull-request-real-backend).
