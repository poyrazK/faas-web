**`gregale data-api create` turns the tables in a managed PostgreSQL database
into a REST API, and PostgreSQL's row-level security decides what each caller
sees.** The API follows PostgREST's URL format. It accepts tokens from the
identity provider you already use, can serve chosen tables to visitors without
a token, and runs as an ordinary Gregale app that parks when idle, so there is
no per-request price. In the production run below, a public product catalog
answered anonymous reads in about 0.6 seconds from across the Atlantic and
hid the row its policy did not publish.

**[Create one](#create-an-api-from-a-schema)**, then read
[what happened in the run](#verified-on-gregale-december-5-2026), including
the step that failed.

## Create an API from a schema

The API serves the `api` schema of a ready managed database. Tables are
created by your migrations, and every table it serves must have row-level
security on. This migration creates a catalog where visitors see only
published products and signed-in users see all of them:

```sql
CREATE SCHEMA IF NOT EXISTS api;
CREATE TABLE api.products (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL,
  price_cents integer NOT NULL,
  published boolean NOT NULL DEFAULT false
);
ALTER TABLE api.products ENABLE ROW LEVEL SECURITY;
CREATE POLICY public_catalog ON api.products FOR SELECT
  USING (published AND (current_setting('request.jwt.claims', true)::jsonb ->> 'gregale_access') = 'anonymous');
CREATE POLICY signed_in_catalog ON api.products FOR SELECT
  USING ((current_setting('request.jwt.claims', true)::jsonb ->> 'gregale_access') = 'user');
```

`gregale_access` is `user`, `anonymous` or `server`. The platform sets it on
every request and overwrites any value a token tries to supply, so a policy
can trust it. A policy can also read the signed-in user's `sub` from the same
claims to keep each row to its owner.

Then create the API, run the migration as its release task, and list the
tables visitors may read:

```bash
gregale data-api create shop-data --database shop-db \
  --issuer https://id.example.com/ \
  --jwks-url https://id.example.com/.well-known/jwks.json \
  --audience shop
gregale data-api deploy shop-data --migrations migrations
gregale data-api configure shop-data --public-read api.products
```

`create` reserves an app, gives it a restricted database login, stores the
token settings and deploys the API runtime. Migrations run with a separate
migration login that only the release task receives, so the serving API can
read and write rows but never change the schema. Any identity provider
works if it signs RS256 or ES256 tokens that carry `sub`, `exp` and your
audience, and publishes its keys at a JWKS URL.

Requests use PostgREST's filters, projections and pagination:

```bash
curl "https://shop-data.gregale.app/rest/v1/products?select=name,price_cents&price_cents=lt.2000"
```

`gregale data-api types shop-data --output src/database.types.ts` writes
TypeScript types for every table, view and approved function the API serves,
generated from the live schema.

## Verified on Gregale, December 5, 2026

The test used the migration above, with three products, two of them
published, on a managed PostgreSQL 17 database.

- **The step that failed.** The first `gregale data-api create` passed
  `--public-read api.products` before the migration had created the table. The
  runtime refused to start and logged `data_api_public_read_unsafe`, because it
  checks at startup that every public relation has row-level security on, and
  the table was not there yet. Creating it without `--public-read`, running
  the migration with `gregale data-api deploy shop-data --migrations migrations`
  (77 seconds) and then running `gregale data-api configure shop-data --public-read api.products`
  worked: anonymous reads answered within about 10 seconds of the configure
  command.
- **Before public reads.** A request without a token answered
  `401 token_required`.
- **Anonymous reads.** `GET /rest/v1/products?select=id,name,price_cents`
  returned the two published products, `Espresso cup` and `Pour-over kettle`,
  in 0.59 to 0.64 seconds from a laptop across the Atlantic. Asking for the
  unpublished product by ID (`?id=eq.3`) returned `[]`: the policy hid it.
  `?price_cents=lt.2000` returned only the espresso cup.
- **What visitors cannot do.** A `POST` without a token answered
  `401 token_required`, and a request with a malformed token answered
  `401 token_invalid`: a bad token is never treated as anonymous.
- **Types.** `gregale data-api types` wrote a 52-line `database.types.ts` in
  10 seconds, with `Row`, `Insert` and `Update` types for `products`. `id` is
  `never` in `Insert` and `Update`, because the column is generated.
- **A burst.** 30 simultaneous requests from one laptop got 11 answers of
  `503 data_api_overloaded` with `Retry-After: 1`. One instance runs requests
  on a pool of two database connections by default and queues eight more.
  `gregale data-api configure shop-data --pool 6` raised the pool to 6, as
  `gregale data-api health` confirmed, but two more bursts of 30 still got 12
  and 8 answers of 503. Clients that call the API in bursts should honor
  `Retry-After`.
- **Usage.** `gregale data-api usage shop-data` counted requests by kind
  (signed-in, anonymous, server key), rejected requests, errors, rows and
  bytes per day.
- **Park and wake.** With `gregale app shop-data --idle 60` the API parked
  after a minute without requests. The next anonymous read of
  `/rest/v1/products` restored it from a snapshot and answered 200 in 3.7
  seconds; the read after it took 0.85 seconds. The public-read and pool settings were still in
  place, and `data-api health` again reported a pool of 6.

## What it costs

A Data API is billed like any other app: its memory plus 8 MB for every
second it runs, against your plan's included GB-RAM-hours, and nothing while
it is parked. There is no per-request or per-row price. The runtime peaks near
150 MB with the default pool, so it fits a 256 MB app. The database is
[managed PostgreSQL](/docs/postgres), billed by its own compute and storage.

Gregale Hobby costs $10 a month and includes 200 GB-RAM-hours and one managed
database. To keep a popular public page from sending unbounded traffic to
your database, you can set monthly caps (not part of this run):
`gregale data-api configure shop-data --monthly-caps requests=5000000,anonymous=1000000`.
Once a cap is reached, the API answers `429 data_api_monthly_cap_reached`
until the next UTC month; a reached anonymous cap leaves signed-in users and
server keys working.

## How other platforms compare

Checked on each vendor's own pages on December 5, 2026:

| Platform | API                                       | Whose tokens                                      | Public reads without a token          | Price                                                                      |
| -------- | ----------------------------------------- | ------------------------------------------------- | ------------------------------------- | -------------------------------------------------------------------------- |
| Supabase | REST through PostgREST                    | Supabase Auth                                     | Yes, with RLS policies                | Free: 2 active projects, 500 MB, paused after a week idle; Pro $25 a month |
| Neon     | Data API, fully compatible with PostgREST | Any provider's JWTs; managed Better Auth built in | Yes, through an anonymous role        | Not stated on its Data API pages                                           |
| Gregale  | REST in PostgREST's format                | Any RS256 or ES256 issuer with a JWKS URL         | Listed tables, RLS checked at startup | Billed as app compute; Hobby $10 a month                                   |

Hasura DDN generates a GraphQL API instead, free to start and from $5 per
active model a month on Base. PocketBase is an open-source backend in one
file, with its own SQLite database and users, that you host yourself.

**Choose another platform when:**

- **You want sign-up and login in the same product.** Supabase and Neon
  bundle an auth service; Gregale's API verifies tokens from a provider you
  bring.
- **You want GraphQL.** Hasura serves GraphQL; Gregale's API is REST.
- **You need a free plan.** Supabase's Free plan includes the REST API;
  Gregale's managed PostgreSQL starts at Hobby.

## Limits

- Every table or view the API serves to signed-in users needs row-level
  security, or a view created `WITH (security_invoker = true)`. Anything else
  answers `403 rls_required`, unless you exempt it with
  `--allow-without-rls`.
- Only `GET` and `HEAD` of listed relations are anonymous; every other request
  without a token answers `401 token_required`. Anonymous traffic is rate
  limited per client address, by default to 10 requests a second with a burst
  of 20.
- The API reads its tables at startup: a table created later answers
  `404 not_found` until the API refreshes. Turn on public reads only after the
  tables exist.
- Each instance runs requests on 1 to 8 database connections (2 by default)
  and queues eight more; past that it answers `503 data_api_overloaded`.
- Signed-in users, server keys for trusted backends, live reads, file
  storage and change hooks were not part of this run.

## Sources

Gregale facts come from the production run above and `gregale data-api` in
CLI rc.396. Other platforms, checked December 5, 2026:
[Supabase pricing](https://supabase.com/pricing),
[Supabase REST API](https://supabase.com/docs/guides/api),
[Neon Data API overview](https://neon.com/docs/data-api/overview),
[Neon Data API get started](https://neon.com/docs/data-api/get-started),
[Hasura pricing](https://hasura.io/pricing),
[PocketBase](https://pocketbase.io/).
