**Keep Supabase for login and data, and run your Python on Gregale. The API passes the user's own
token on to Supabase, so the database still decides which rows this user may see.** You need no
database password in the app, and you move nothing away from Supabase.

We deployed the code below on December 31, 2026, exactly as it is printed here:

| Who asked for the notes                          | Answer                                       |
| ------------------------------------------------ | -------------------------------------------- |
| User A, who owns one note                        | `200` with that note, in about half a second |
| User B, with a valid login                       | `200` and an empty list                      |
| Somebody without a token                         | `401`                                        |
| User A with a token that had run out             | `401`                                        |
| User A with a changed token                      | `401`                                        |
| Somebody who used the publishable key as a token | `401`                                        |

**We had no Supabase project for this test.** We used a small stand-in: a real Postgres engine with the
SQL from step 1, behind the two Supabase addresses that the code calls. That shows that the code and
the rule for the rows work together. It doesn't show your own project's settings, so do step 4
yourself.

[Get the example on GitHub](https://github.com/gregale-dev/fastapi-supabase-auth). If your code is
TypeScript for Deno, stay with
[Supabase Edge Functions](https://supabase.com/docs/guides/functions). This guide is for the part
that needs Python.

## 1. Create two test users and an isolated table

Use a disposable Supabase project. Enable its Data API for the `public` schema. In Authentication, create or sign up two test users, A and B. Get user A’s UUID from Authentication → Users.

Run the following in Supabase’s SQL editor:

```sql
-- Run only in a disposable Supabase project. Use a new table.
begin;
create table public.gregale_guide_notes (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users (id),
  title text not null
);
alter table public.gregale_guide_notes enable row level security;
revoke all on public.gregale_guide_notes from anon, authenticated;
grant select on public.gregale_guide_notes to authenticated;
create policy "Users read their own guide notes"
  on public.gregale_guide_notes for select to authenticated
  using ((select auth.uid()) = owner_id);
commit;

-- In the SQL editor, replace the UUID placeholder with test user A's Auth ID.
-- insert into public.gregale_guide_notes (owner_id, title)
-- values ('<USER_A_UUID>'::uuid, 'Gregale Supabase demo');
```

Uncomment the sample `insert` and use user A’s UUID. Don’t insert a row for B. The test only grants authenticated users SELECT; [row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security) scopes that grant to their own rows.

## 2. Create the FastAPI app

Create a directory and save the following as `main.py`:

```python
import os
from urllib.parse import urlsplit

import httpx
from fastapi import FastAPI, Header, HTTPException
from fastapi.responses import JSONResponse

app = FastAPI()
NO_STORE = {"Cache-Control": "private, no-store"}


def fail(status: int, detail: str) -> HTTPException:
    headers = dict(NO_STORE)
    if status == 401:
        headers["WWW-Authenticate"] = "Bearer"
    return HTTPException(status, detail, headers=headers)


def get_client() -> httpx.AsyncClient:
    url = os.environ.get("SUPABASE_URL", "").rstrip("/")
    key = os.environ.get("SUPABASE_PUBLISHABLE_KEY", "")
    parsed = urlsplit(url)
    if (parsed.scheme != "https" or not parsed.hostname or parsed.username
            or parsed.password or parsed.path or parsed.query or parsed.fragment
            or not key.startswith("sb_publishable_")):
        raise fail(500, "Set the Supabase HTTPS project URL and publishable key")
    return httpx.AsyncClient(
        base_url=url, headers={"apikey": key}, timeout=5.0, follow_redirects=False
    )


@app.get("/healthz")
async def health():
    return {"status": "ok"}


@app.get("/my-notes")
async def my_notes(authorization: str | None = Header(default=None)):
    scheme, _, token = (authorization or "").partition(" ")
    if scheme.lower() != "bearer" or not token or len(token) > 8192 or any(c.isspace() for c in token):
        raise fail(401, "A Supabase user access token is required")
    headers = {"Authorization": f"Bearer {token}"}

    try:
        async with get_client() as client:
            user = await client.get("/auth/v1/user", headers=headers)
            if user.status_code in {401, 403}:
                raise fail(401, "Invalid or expired Supabase user access token")
            if user.status_code != 200 or not isinstance(user.json().get("id"), str):
                raise fail(502, "Supabase Auth did not return a user")
            rows = await client.get(
                "/rest/v1/gregale_guide_notes",
                headers=headers,
                params={"select": "title", "order": "id.asc", "limit": "20"},
            )
            if rows.status_code != 200:
                raise fail(502, "Supabase Data API could not read the guide table")
            data = rows.json()
            if not isinstance(data, list):
                raise fail(502, "The notes query did not return a list")
    except (httpx.RequestError, ValueError, AttributeError):
        raise fail(502, "Could not read Supabase") from None

    return JSONResponse({"notes": data}, headers=NO_STORE)
```

Set `requirements.txt` to:

```text
fastapi==0.141.1
httpx==0.28.1
uvicorn==0.52.1
```

The `Procfile` tells the builder how to start the service:

```text
web: uvicorn main:app --host 0.0.0.0 --port 8080
```

Set `gregale.yaml` to:

```yaml
hosting:
  port: 8080
  health: /healthz
```

The `apikey` header identifies your application to Supabase. The Authorization header contains the individual user’s access token from Supabase Auth, and is forwarded to both Auth and the Data API. Use your project’s [publishable key](https://supabase.com/docs/guides/getting-started/api-keys), which begins with `sb_publishable_`. Don’t use an `sb_secret_` key or the legacy `service_role` key here: those keys bypass RLS.

## 3. Deploy the Python service

Install the Gregale CLI and sign in using the [quickstart](https://gregale.dev/docs/quickstart). Run these commands from the directory containing `main.py`. Replace the project URL and key. These are the Supabase project’s public identifiers, not the user’s bearer token or the Gregale API key.

```bash
APP="supabase-fastapi-demo"
gregale deploy --create-only --name "$APP"
gregale env set --app "$APP" \
  SUPABASE_URL="https://YOUR_PROJECT.supabase.co" \
  SUPABASE_PUBLISHABLE_KEY="sb_publishable_REPLACE_ME"
gregale deploy --name "$APP"
gregale app update "$APP" --visibility public --public-auth open --no-require-authn
```

Copy the actual HTTPS URL printed by the deployment. This recipe uses a public Gregale ingress because FastAPI validates the Supabase bearer token at the application route. It doesn’t provision Gregale-managed Postgres or connect to a raw database port.

## 4. Verify that two users see different results

Use short-lived access tokens from two signed-in test sessions in your existing Supabase client. For a JavaScript integration, `supabase.auth.getSession()` provides the current session’s `access_token`; never substitute the project publishable key or a refresh token for it. Test in a private terminal and don’t share point-in-time tokens.

```bash
APP_URL="https://YOUR_DEPLOYED_HOST"
# A real application route must reject unauthenticated traffic.
curl -isS "$APP_URL/my-notes"
# Expected: 401 and WWW-Authenticate: Bearer.

read -r -s -p 'Test user A access token: ' TOKEN_A; printf '\n'
read -r -s -p 'Test user B access token: ' TOKEN_B; printf '\n'
curl -fsS -H "Authorization: Bearer $TOKEN_A" "$APP_URL/my-notes"
printf '\n'
# Expected: {"notes":[{"title":"Gregale Supabase demo"}]}
curl -fsS -H "Authorization: Bearer $TOKEN_B" "$APP_URL/my-notes"
printf '\n'
# Expected: {"notes":[]}
unset TOKEN_A TOKEN_B
```

A healthy deploy by itself does not prove the database query worked. Both signed-in requests must return HTTP 200 with the expected JSON; user B must never see A’s note. The local sample can test routing against a mock upstream, but only this two-user test against an actual Supabase project proves the table’s live policies.

## Call it from a Lovable app

A Lovable project that is connected to your own Supabase project can keep both. Add FastAPI
only for the part that needs Python, such as making a PDF. (An app on Lovable Cloud has a
different, managed backend; this doesn't cover it.)

1. Deploy the API with the exact address of your published Lovable site as the allowed origin.
   Editor previews and custom domains have other addresses.
2. In the frontend, read the signed-in user's token with `supabase.auth.getSession()` and send
   it as `Authorization: Bearer …` to your API's fixed address. Never take that address from the
   page's URL.
3. Test with two users. The owner of a report gets the file. Another user gets a `404`, and a
   request without a token gets a `401`.

Keep Gregale keys and Supabase secret keys out of the Lovable code. The
[PDF export example](https://github.com/gregale-dev/lovable-fastapi-pdf) has the API, the button's
code and the SQL.

## Give each pull request its own Supabase branch

[Supabase branches](https://supabase.com/docs/guides/deployment/branching) have their own data,
keys and users. Gregale builds a preview for each pull request, but it doesn't pair the two, so
tell the API which branch belongs to which PR. Set `PREVIEW_TARGETS` for previews only:

```json
{
  "17": { "ref": "<branch-A-project-ref>", "publishable_key": "sb_publishable_REPLACE_A" },
  "28": { "ref": "<branch-B-project-ref>", "publishable_key": "sb_publishable_REPLACE_B" }
}
```

```bash
gregale env set --app YOUR_APP --env pr-preview --interactive
```

The API reads the number from its own address, which looks like `pr-17-my-api.gregale.app`:

```python
def pull_request(request: Request) -> str:
    match = re.fullmatch(r"pr-(\d+)-my-api\.gregale\.app", request.headers.get("host", ""))
    if not match:
        raise fail(500, "This is not a pull request preview")
    return match.group(1)
```

We checked that this is safe to use. A request with the address of another preview never reached
this one. But use only `Host`: anybody can send any `X-Forwarded-Host`, and the app gets it as it
came.

Refuse the request when the number has no entry. A function in the database can check the
number again before it writes, so a wrong entry changes nothing. The
[example](https://github.com/gregale-dev/supabase-pr-preview-fastapi) does both. It reads the number
from `GREGALE_PR_NUMBER`, a variable that the preview of a single app doesn't have today, so put the
lines above in its place. We tested the check in the database with three local Postgres copies and a
simulated login, not with hosted Supabase branches.

## Troubleshooting

- **401:** Send a current access token issued by this same Supabase project. A publishable key isn’t a user token.
- **502 from the notes query:** Check that the Data API is enabled, the `public` schema is exposed, the table exists, and `authenticated` has SELECT. Don’t fix this by disabling RLS or swapping in a secret key.
- **200 with no notes for user A:** Check the seed row’s `owner_id` against that test user’s UUID.
- **A browser on another origin is blocked:** The curl checks don’t set CORS policy. If you call the API directly from a browser, configure the exact frontend origin and allow the Authorization header; alternatively call it through your existing frontend’s server. Don’t open CORS to all origins to fix an auth issue.

When finished, remove the disposable app and test project from their dashboards if you no longer need them. Keep real user tokens and records out of the demo.

## Related guides

- [Gregale first deploy](/docs/quickstart)
- [Supabase Auth: get the current user](https://supabase.com/docs/reference/python/auth-getuser)
- [Supabase Data API](https://supabase.com/docs/guides/api)

Related: [Railway vs Supabase for an API and logins](/articles/railway-vs-supabase),
[Supabase Edge Functions limits](/articles/supabase-edge-functions-limits-when-to-use-worker) and
[Supabase Auth with a separate API](/articles/supabase-auth-nextjs-previews-separate-backend).
