**Three settings make Supabase Auth work across Next.js previews and a
separate backend. Allow your preview hostnames in the redirect list, for
example `https://*-acme.vercel.app/**`. Give each preview the URL and key of
the Supabase project it should use. Make the backend verify tokens against
that same project. A token from a preview branch is signed by a different key,
so a backend configured for production must refuse it, and in our test it
did.**

| Request                                             | Result in our test                  |
| --------------------------------------------------- | ----------------------------------- |
| Callback to `shop-git-pr-42-acme.vercel.app`        | Allowed by the wildcard             |
| Callback to a new deployment, `shop-9f3kq1-acme…`   | Allowed by the wildcard             |
| Callback to `shop-git-pr-42-other.vercel.app`       | Refused, falls back to the Site URL |
| Callback to `pr-42.preview.example.com`, not listed | Refused, falls back to the Site URL |
| Production token sent to the production API         | 200                                 |
| Preview token sent to the production API            | 401, unknown signing key            |
| Preview token sent to the preview API               | 200                                 |
| Expired token                                       | 401                                 |

## What we tested

On 22 December 2026 we ran three local checks with a synthetic account. The
callback check used the same Go matching library as Supabase Auth, with its
documented separators. The token check signed tokens with two ES256 keys, one
per project, and verified them with `jose` 6.3. The cookie check read what
`@supabase/ssr` 0.12.7 writes. We didn't deploy to Vercel or use a hosted
project, so provider sign-in screens weren't part of it.

## Why callbacks fail on previews

Every Vercel deployment has its own hostname. If Supabase doesn't allow the
address in `redirectTo`, it sends the user to the project's Site URL instead.
On a preview that looks like "I signed in and landed on production".

- Set the **Site URL** to production. Addresses on that same host are always
  accepted.
- Add `https://*-<team>.vercel.app/**` for previews and
  `http://localhost:3000/**` for development. `*` stops at dots and slashes;
  `**` doesn't.
- With your own preview domain, `https://*.preview.example.com/*` isn't
  enough for `/auth/callback`, because a single star matches one path
  segment. Use `/**`.

Pass the current address when starting sign-in, using Vercel's
`NEXT_PUBLIC_VERCEL_URL`, and don't hardcode production.

## Why the session disappears on the next deployment

`@supabase/ssr` stores the session in a cookie named
`sb-<project-ref>-auth-token`, without a domain, so it belongs to one
hostname. A replacement preview has a new hostname, and the tester is signed
out. That is expected. Two ways to reduce it:

1. Test on the **branch URL**, which stays the same for a pull request, not
   on the URL of one deployment.
2. Create the test account in a seed step, so signing in again takes
   seconds.

Don't share a cookie across all previews by setting a parent domain. On
`vercel.app` browsers refuse it, and on your own domain every preview would
receive every other preview's session.

## How the separate backend should check tokens

The browser sends the access token to your API, and the API verifies it with
the project's public keys:

```js
import { createRemoteJWKSet, jwtVerify } from 'jose';

const issuer = `https://${process.env.SUPABASE_PROJECT_REF}.supabase.co/auth/v1`;
const keys = createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`));

export async function userFrom(req) {
  const token = req.headers.authorization?.replace(/^Bearer /, '');
  if (!token) return null;
  const { payload } = await jwtVerify(token, keys, {
    issuer,
    audience: 'authenticated',
  });
  return payload.sub;
}
```

This needs asymmetric signing keys, which Supabase recommends over the older
shared secret. Set the project reference per environment. Then an API preview
that points at the wrong project fails on the first request, instead of
showing one environment's data to another's user.

In Next.js server code, use `getClaims()`, which checks the signature. A
session read from a cookie alone isn't proof of who sent it.

## Why sign-out can surprise two environments

`signOut()` in the JavaScript client ends every session of that user by
default. If previews and staging share a project, one tester signing out
signs out the others at their next token refresh. Use
`signOut({ scope: 'local' })` in tests. Access tokens that were already
issued stay valid until they expire, one hour by default, so an API that only
verifies signatures accepts them until then.

## One shared project or one per pull request

| Choice                               | Good for                          | Watch for                                          |
| ------------------------------------ | --------------------------------- | -------------------------------------------------- |
| All previews use a staging project   | Few testers, stable schema        | One migration breaks every open preview            |
| One Supabase branch per pull request | Schema changes, isolated accounts | New keys each time; OAuth secrets are placeholders |

With a branch per pull request, set the web preview and the API preview from
the same source in CI. Two copies of that value will drift.

## Verify it

Sign in on a preview with a seeded account. Check that the callback stays on
the preview's hostname, that a server-rendered page shows the user, and that
the API returns 200. Then send that token to the production API and expect 401. Push a commit and repeat on the branch URL.

## On Gregale

On Gregale (we run it), the backend's previews get their own URL per pull
request, and you set `SUPABASE_PROJECT_REF` for them separately from
production. Connect the pair with the steps in [Vercel previews with a
backend per pull request](/articles/connect-vercel-preview-to-backend-pr).
Gregale doesn't configure Supabase's redirect list or create its branches;
your CI does both. If the backend is only a few Next.js route handlers, keep
it in the Next.js app and skip the second preview.

Related: [a FastAPI preview with a Supabase branch](/articles/host-python-fastapi-with-supabase#give-each-pull-request-its-own-supabase-branch),
[Supabase or Neon for pull request previews](/articles/supabase-vs-neon-pull-request-previews) and
[Clerk or Supabase Auth for organizations](/articles/clerk-vs-supabase-auth-organizations).

Sources: our local checks; Supabase on [redirect
URLs](https://supabase.com/docs/guides/auth/redirect-urls), [signing
keys](https://supabase.com/docs/guides/auth/signing-keys), [server-side
clients](https://supabase.com/docs/guides/auth/server-side/creating-a-client)
and [signing out](https://supabase.com/docs/guides/auth/signout).
