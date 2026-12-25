**You can put a REST API on a Postgres database without writing a backend:
each table becomes an endpoint, and row-level security decides which rows
each caller sees.** On Gregale (we run it) that is one command,
`gregale data-api create`, and code written for `supabase-js` works with a new
URL and key. The Data API is in beta on Hobby, Pro and Scale. In our test a
visitor could read the product list, a signed-in user saw only their own
orders, and a forged order was refused by the database itself.

| Request in our test               | Answer                           |
| --------------------------------- | -------------------------------- |
| Visitor reads `products`          | `200`, three rows                |
| Visitor reads `orders`            | `401 token_required`             |
| Visitor adds a product            | `401 token_required`             |
| Alice adds an order               | `201`, saved under her own ID    |
| Bob reads `orders`                | `200`, an empty list             |
| Bob adds an order with Alice's ID | `403`, refused by the row policy |

## Set it up

Create a database, then an API on it. The API checks your users' tokens, so
it needs to know who signs them:

```sh
gregale postgres create shop-db
gregale data-api create shop-data --database shop-db \
  --issuer https://id.example.com/ \
  --jwks-url https://id.example.com/.well-known/jwks.json \
  --audience shop --migrations migrations \
  --public-read api.products
```

- Any identity provider works if it publishes its keys at a JWKS URL and signs
  with RS256 or ES256. Tokens need a `sub` and an `exp`.
- `--public-read` lists what a visitor may read without signing in.
  Everything else needs a token.
- `migrations` holds your SQL and the small runner that applies it. Copy the
  runner from the starter: `gregale init --template data-api-starter`.

The command prints the API's address and a publishable key. That key is meant
for browsers. It identifies the API; it doesn't give access to rows.

## Say who can see which rows

The rules live next to the tables, in SQL. This is the migration from our
test, shortened:

```sql
create table api.products (
  id bigint generated always as identity primary key,
  name text not null,
  price_cents integer not null
);
alter table api.products enable row level security;
create policy products_public_read on api.products for select using (true);

create table api.orders (
  id bigint generated always as identity primary key,
  subject text not null
    default (current_setting('request.jwt.claims', true)::jsonb ->> 'sub'),
  product_id bigint not null references api.products(id)
);
alter table api.orders enable row level security;
create policy own_orders on api.orders for all
  using (subject = (current_setting('request.jwt.claims', true)::jsonb ->> 'sub'))
  with check (subject = (current_setting('request.jwt.claims', true)::jsonb ->> 'sub'));
```

`using` filters what a user can read, change or delete. `with check` covers
what they write. Leave out the second one and Postgres reuses the first, but
writing both makes the rule easier to review.

A table without row-level security isn't served. If you'd rather not write
policies by hand, `gregale data-api policy add api.orders --owner-column
subject` writes a migration for you to read first.

## Use it from your app

```js
import { createClient } from '@supabase/supabase-js';

const db = createClient('https://shop-data.gregale.app', PUBLISHABLE_KEY, {
  db: { schema: 'api' },
  accessToken: async () => session.accessToken,
});

const { data, error } = await db.from('orders').select('id, products(name)');
```

`gregale data-api types shop-data --output src/database.types.ts` writes
TypeScript types from the live schema. It took two seconds in our test. The
command warns that a `bigint` ID can lose digits in JavaScript and offers an
exact mode, which matters once IDs pass 9 quadrillion.

## Verified on Gregale, December 22, 2026

We ran the setup above in production with `supabase-js` 2.121.0, PostgreSQL 17
and tokens signed by a test key.

- **Database.** `gregale postgres create` reported `ready` after 22 seconds.
- **API.** `gregale data-api create` returned after 241 seconds. It built the
  image, ran the migration and checked that the API answered.
- **Reads.** From a laptop across the Atlantic, the visitor's first read took
  0.70 seconds and the next one 0.31.
- **After a quiet period.** With the database asleep, the first request took
  1.57 seconds and the next 0.62.
- **Joins.** Alice's `select('id, products(name)')` returned the product name
  inside each order, from the foreign key alone.
- **Forgery.** Bob's insert with `subject: 'alice'` came back as `42501`, "new
  row violates row-level security policy". No code of ours was involved.

We did not test load, file storage or live queries in this run.

## When you still want a backend

Row-level security answers "may this person touch this row?" It is a poor
place for work with side effects. Write a small service, or a database
function the API can call, when a request must:

- charge a card, send an email or call another company's API;
- change several tables that have to succeed together;
- hide a rule from the people it applies to, such as fraud limits.

Your server can call the same API with a server key. A Supabase secret key
[skips row-level security](https://supabase.com/docs/guides/api/api-keys); a
Gregale server key doesn't. You write a policy for it, and can limit it to
named tables with `--read-only --relations api.orders`.

## How the options compare

| Option              | What you run                       | Row-level security  | Starting price                                               |
| ------------------- | ---------------------------------- | ------------------- | ------------------------------------------------------------ |
| Gregale Data API    | Nothing; it sleeps when unused     | Required per table  | $10 a month (Hobby), with one database                       |
| Supabase            | Nothing                            | Supported           | $0, paused after a week without activity; Pro is $25 a month |
| PostgREST, yourself | The server, TLS, keys and upgrades | Your setup          | Free software, plus your hosting                             |
| Hasura DDN          | Nothing, or your own connectors    | Its own permissions | From $5 per active model a month                             |

Checked on each vendor's own pages on December 22, 2026.

**Choose something else when:**

- **You want sign-in, storage and realtime from one mature product.**
  Supabase has offered them together for years. Our Data API is in beta.
- **You want GraphQL across several databases.** That is what Hasura is for.
- **You already run Postgres and like operating it.** PostgREST is one binary
  and does the core job well.

## What it costs

The API is an ordinary app: it pauses about a second after the last request
and uses your plan's memory hours only while it runs. Hobby is $10 a month and
includes one database with 1 GiB of storage and 200 GB-RAM-hours for your
apps. Requests have no separate price. To stop at a number, set one:
`gregale data-api configure shop-data --monthly-caps requests=5000000`.

## Move an existing database

`gregale data-api move supabase shop-data` copies the schema, policies and
rows from your own machine, so the old database's password never reaches us.
Run it again with `--verify` before you switch. Use `postgres` in place of
`supabase` for any other host. Move one small table first and compare the row
counts yourself.

## Sources

Gregale facts come from the run above and the
[Data API guide](/docs/data-api). Other vendors, checked December 22, 2026:
[Supabase REST API](https://supabase.com/docs/guides/api),
[Supabase pricing](https://supabase.com/pricing),
[PostgREST](https://docs.postgrest.org/en/stable/),
[Hasura pricing](https://hasura.io/pricing),
[PostgreSQL row security policies](https://www.postgresql.org/docs/current/ddl-rowsecurity.html).

## Related

- [The Gregale Data API at a glance](/features/data-api)
- [Managed Postgres that sleeps when idle and restores to any second](/articles/managed-postgres-scale-to-zero-point-in-time-restore)
- [Turn Firestore rules into Postgres row-level security](/articles/firestore-rules-to-postgres-row-level-security)
- [Supabase alternatives](/articles/supabase-alternatives)
- [Build an internal admin tool with rules in Postgres](/articles/build-internal-admin-tool-postgres-api)
