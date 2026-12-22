**Supabase is Postgres plus services around it: a REST API generated from
your tables, login, file storage, live updates and functions. Use plain
managed Postgres when you already have a backend, because the services would
repeat what it does. Use Supabase when a browser or mobile app should talk to
the database without one. We built one notes feature both ways: 23 lines of
server code against 4 row-level security policies. Both passed the same
access checks.**

| One feature: private notes      | Postgres and your own API        | Supabase Data API                   |
| ------------------------------- | -------------------------------- | ----------------------------------- |
| Code that decides who sees what | `where owner = $1` in each query | 4 row-level security policies       |
| Server to deploy                | One, 23 lines plus login         | None                                |
| Client library                  | Any HTTP client                  | `supabase-js`                       |
| Runtime dependencies            | `pg`                             | Data API, Auth                      |
| Forgetting the rule             | One query leaks                  | A granted table without RLS is open |
| Reading another user's note     | 404                              | 0 rows                              |
| Writing as another user         | Not possible, owner is set       | Refused, error `42501`              |

## What we built

On 22 December 2026 we created one `notes` table on local PostgreSQL 17.12
with an owner and a body of at most 500 characters. The first version is a
small Node server using `pg`. The second uses the policies below, tested by
switching to an `authenticated` role with a user's claims set, which is how
Supabase's Data API runs a request. We didn't use a hosted Supabase project.

```sql
alter table notes enable row level security;
create policy own_read on notes for select to authenticated
  using (owner = (select auth.uid()));
create policy own_insert on notes for insert to authenticated
  with check (owner = (select auth.uid()));
create policy own_update on notes for update to authenticated
  using (owner = (select auth.uid()))
  with check (owner = (select auth.uid()));
create policy own_delete on notes for delete to authenticated
  using (owner = (select auth.uid()));
```

## Why the failures differ

### Where the rule lives

With your own API, the rule sits next to the query. A new endpoint written on
a Friday can forget it, and only that endpoint leaks. With policies, the rule
sits on the table and covers every request, but one missing step exposes
everything: before we enabled row-level security, a visitor without an
account read both users' notes, because the `anon` role had a grant on the
table. Supabase projects have granted that access on every new `public` table
by default, and Supabase is changing the default to opt-in. Check which one
your project has, and set grants and policies together.

Enabling it without a policy fails safely. Reads returned zero rows and
inserts were refused, so a new table shows nothing until you decide.

### What policies don't cover

A direct connection as the table's owner skips the policies. Our owner
connection read all rows after the policies were in place. Background jobs
and admin scripts that connect this way need their own checks.

### What code covers better

Some rules are hard to write as a row filter: calling a payment provider,
limiting requests per customer, or returning a different shape to different
clients. Supabase's answer is a database function or an Edge Function. At
that point you're writing a backend, in smaller pieces.

## What each service replaces

Count the ones you'd use. One or two is a weak reason to adopt a platform;
four is a strong one.

| Supabase service | Without it you'd run                            |
| ---------------- | ----------------------------------------------- |
| Data API         | An API server for reads and writes              |
| Auth             | A login library or service, plus email delivery |
| Storage          | An S3-compatible bucket and signed links        |
| Realtime         | A WebSocket service, or polling                 |
| Edge Functions   | Functions or a small server for webhooks        |
| Studio           | A database client such as `psql` or TablePlus   |

You can also use a Supabase project only as a database. Every project has a
normal connection string, and `pg_dump` takes the data out. You then pay for
services you don't use, starting at $25 a month on Pro.

## Which to pick

- **Plain Postgres** for a Django, Rails, Laravel, Spring or Express app. The
  framework already has queries, login and permissions.
- **Supabase** for a mobile app or single-page app with a small team and
  mostly simple reads and writes.
- **Both, in order:** start with Supabase's database and Auth, and add your
  own API when rules outgrow policies. The tables don't change.

## Verify it

Whichever you choose, write this test first: sign in as two users, create a
note as each, and try to read, change and delete the other's. Add a request
with no token. Run it on every deploy. It catches a forgotten `where` and a
table without row-level security equally well.

## On Gregale

Gregale (we run it) covers both shapes. A container or function reaches
[managed Postgres](/articles/managed-postgres-pricing-compared) over a normal
connection string, from Hobby at $10 a month. The [Data API](/docs/data-api),
in beta, serves tables to `supabase-js` and refuses a table that has no
row-level security with `403 rls_required`, which removes the failure in our
test. Supabase remains the more complete choice: image transformations,
broadcast channels and a mature dashboard have no equivalent there today.

[A REST API on Postgres with row-level
security](/articles/postgres-rest-api-row-level-security) shows the setup and
what happened when one user tried to write another user's row.

Related: [Supabase alternatives by service](/articles/supabase-alternatives),
[managed Postgres pricing compared](/articles/managed-postgres-pricing-compared) and
[hosting FastAPI with Supabase](/articles/host-python-fastapi-with-supabase).

Sources: our tests on PostgreSQL 17.12; Supabase on [row-level
security](https://supabase.com/docs/guides/database/postgres/row-level-security)
and [the Data API](https://supabase.com/docs/guides/api); [Supabase
pricing](https://supabase.com/pricing).
