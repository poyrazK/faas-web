**A Vercel preview doesn't know which backend belongs to its pull request.** Give it the address
of production, and a reviewer who clicks around in a preview changes real data. The fix has two
parts. Let Gregale build a backend preview for the same pull request. Then let the frontend send
its commit with each request, so that the backend can say no when it runs a different one.

We tested the example below with real pull requests on December 31, 2026:

| What the frontend got                    | The situation                                              |
| ---------------------------------------- | ---------------------------------------------------------- |
| `200`, and the test row was written      | Frontend and backend run the same commit                   |
| `503`, as soon as the new backend was up | We pushed a new commit, and an old frontend was still open |
| `200` again                              | A frontend from the new commit                             |
| `503`                                    | The backend doesn't exist                                  |
| `503`, without calling any backend       | The frontend was built for production                      |

The backend preview was ready 27 seconds after we opened the pull request, and 44 seconds after
the next push. The backend ran on Gregale. The Next.js part ran on our computer with the variables
that Vercel sets, and not on Vercel itself.

[Download the example](/examples/vercel-backend-pr-preview.zip). It has a Next.js frontend, a
FastAPI backend, and one write that goes to a database in memory. It touches no real data.

## 1. Set up the backend on Gregale

Put the frontend and the backend in one GitHub repository. Then both previews are built from the
same commit. Deploy the backend and connect the repository:

```bash
gregale deploy --name shop-api
gregale github connect                               # once for your account
gregale github link shop-api --repo acme/shop --branch main
gregale env set --app shop-api --env pr-preview PAIRING_PREVIEW=1
```

The last line sets a value that only previews get. The backend uses it to refuse this check in
production.

Deploy it as a single app, as above, and not with `--project`. The preview of a single app has an
address that the frontend can work out: `https://pr-<number>-shop-api.gregale.app`. A
project on a paid plan gives its previews random addresses that start with `env-`.

A preview has the same lock as its production app. For this example, which has no real data, open
the app:

```bash
gregale app update shop-api --visibility public --public-auth open --no-require-authn
```

Don't do this with a real backend. [What to do instead](#what-this-check-does-not-do) is below.

## 2. Set up the frontend on Vercel

Import the same repository and set **Root Directory** to `frontend`. Add one variable, only for
**Preview**: `GREGALE_PREVIEW_PARENT_SLUG` with the value `shop-api`. Vercel adds the other two by
itself: [the number of the pull request and the commit](https://vercel.com/docs/environment-variables/system-environment-variables).

The browser calls a route of its own site, and that route calls the backend. So you need no CORS
rule, and nobody can send the frontend to another address from the browser:

```ts
const pr = process.env.VERCEL_GIT_PULL_REQUEST_ID ?? '';
const sha = process.env.VERCEL_GIT_COMMIT_SHA ?? '';
const app = process.env.GREGALE_PREVIEW_PARENT_SLUG ?? '';

const response = await fetch(`https://pr-${pr}-${app}.gregale.app/preview-check`, {
  method: 'POST',
  headers: { 'X-Expected-Commit': sha },
  cache: 'no-store',
  redirect: 'error',
  signal: AbortSignal.timeout(8000),
});
```

The full file also stops when `VERCEL_ENV` isn't `preview` or one of the values is missing. It
never tries another backend.

## 3. Let the backend say no

Gregale tells every app which commit it runs, in `FAAS_COMMIT_SHA`. The backend compares, and only
then writes:

```python
PREVIEW = os.getenv("PAIRING_PREVIEW") == "1"
SHA = os.getenv("FAAS_COMMIT_SHA", "")

@app.post("/preview-check")
def preview_check(request: Request):
    if not PREVIEW or not SHA or request.headers.get("x-expected-commit") != SHA:
        return JSONResponse({"error": "Backend is not serving this commit"}, status_code=409)
    ...  # write only here
```

**Compare in the same request that writes.** The address of a preview stays the same after a push.
If you ask first and write later, the backend can change in between.

A test of `/healthz` isn't enough either. Gregale answers the health address itself, so a good
answer there doesn't tell you which code runs.

If you copied an older version of this guide: it also compared the number of the pull request
with `GREGALE_PR_NUMBER`. The preview of a single app doesn't have that variable today, so the old
example refused every request. The commit is enough, because no two commits have the same one.

## 4. Try it

1. Open a pull request that changes something in the backend. Wait for the `gregale-preview` check
   to turn green.
2. Open the Vercel address **of this commit**, not the one of the branch, and click **Run
   synthetic write**. You see the number, the commit and `preview-demo`.
3. Push another change to the backend. Open the **old** Vercel address again. It must now say that
   the backend is unavailable or on a different commit.

Two things can surprise you. If Vercel built the branch before the pull request existed, the number
is empty. Push once more. And if a push changes only the frontend, Gregale may skip the backend, so
the commits differ and the check refuses. Change a file of the backend too.

## What this check does not do

**It isn't a login.** Anybody who knows the address and the commit can call the backend. For a real
app, keep the previews locked and
[check the user in the backend](/articles/supabase-auth-nextjs-previews-separate-backend).

**It doesn't separate the data.** Two addresses can still use one database. Give previews a test
database and test keys, never the ones of production.
[Preview environments](/articles/preview-environments) shows how to give each pull request a copy.

**It needs one repository.** With two, the commits are never the same. Then you need a list that
says which frontend belongs to which backend.

### Production: one fixed address

For the live site you need none of this. Deploy the backend once, and give Vercel its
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

## Related

- [Run Playwright on every pull request](/articles/run-playwright-on-every-pull-request-real-backend)
- [Give each pull request its own Supabase branch](/articles/host-python-fastapi-with-supabase#give-each-pull-request-its-own-supabase-branch)
- [What Vercel can run besides Next.js](/articles/can-vercel-run-python-go-docker)
- [Docs: preview environments](/docs/preview-environments)
