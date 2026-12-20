**Running the migration in CI doesn't stop a breaking schema change: in
our test a column rename applied cleanly and then broke the release still
serving traffic. Three checks together block it before merge: run the
migration on a copy that has data, run the previous release's queries
against the migrated schema, and lint the SQL. Each check caught a
different failure; no single one caught all three.**

```bash
# 1. Migrate a copy with realistic rows, not an empty database
psql "$BRANCH_URL" -v ON_ERROR_STOP=1 -f migrations/0042.sql
# 2. Run the release that is serving today against the new schema
git checkout "$(git describe --tags --abbrev=0)" -- tests/db_contract.sql
psql "$BRANCH_URL" -v ON_ERROR_STOP=1 -f tests/db_contract.sql
# 3. Lint the DDL
npx squawk-cli migrations/0042.sql
```

## What we saw

PostgreSQL 16.15 on one machine, 20 December 2026. The schema had `users`
and `orders`; the seeded copy held 50,000 users and 200,000 orders. The
previous release's contract was three statements it runs in production:
read a user with `full_name`, insert a user, and sum a user's orders.

| Migration                                 | Empty CI database | Copy with 50,000 users            | Previous release on the new schema           | squawk 2.75.0           |
| ----------------------------------------- | ----------------- | --------------------------------- | -------------------------------------------- | ----------------------- |
| `ADD COLUMN display_name text`            | Applied           | Applied                           | Pass                                         | 3 generic warnings      |
| `RENAME COLUMN full_name TO display_name` | Applied           | Applied                           | Fail: column "full_name" does not exist      | `renaming-column`       |
| `ADD COLUMN tenant_id bigint NOT NULL`    | Applied           | Fail: column contains null values | Fail on insert: violates not-null constraint | `adding-required-field` |

Every statement that ran took under 1 ms, so timing tells you nothing here.
The rename is the dangerous one: it applied on both databases, and only the
previous release's queries showed it breaks production. The required column
applied on the empty database, where the old insert then failed, and the
migration itself failed on the copy with rows. squawk flagged both, but it
also exited 1 on the safe additive change, with warnings to set
`lock_timeout` and `statement_timeout` and to write `IF NOT EXISTS`.

## Why the usual CI check misses it

### 1. The test database is empty

`NOT NULL` without a default succeeds on an empty table. CI that creates a
fresh database, migrates and runs unit tests never sees the existing rows
production has.

### 2. CI tests the new code, not the old

During a deploy, and after any rollback, the previous release runs against
the new schema. Unit tests on the pull request exercise only the new code.
Keep a short file of the queries each release runs and run the one from the
last release tag.

### 3. Linters can't tell your intent

squawk knows a rename breaks clients but not whether anything reads the old
name. Add its config so the rules you accept, such as the timeout warnings
for small tables, don't train people to ignore a red check.

## The version that passes all three

For the required column, a constant default fixes both failures. On the
copy with 50,000 users this took 5 ms, the previous release's insert
passed, and squawk exited 0 once both timeouts were set:

```sql
SET lock_timeout = '2s';
SET statement_timeout = '5s';
ALTER TABLE users ADD COLUMN IF NOT EXISTS tenant_id bigint NOT NULL DEFAULT 0;
```

PostgreSQL 11 and later store a constant default without rewriting the
table. A rename has no one-step fix: add `display_name`, ship code that
writes both columns, backfill, and drop `full_name` in a later release,
after no running release reads it.

## Branch tools compared

Checked 20 December 2026, against [Neon's GitHub
Actions](https://neon.com/docs/guides/branching-github-actions), [Supabase
branching via GitHub](https://supabase.com/docs/guides/deployment/branching/github-integration)
and [Supabase database testing](https://supabase.com/docs/guides/database/testing):

| Tool                             | Copy has production-like data      | Blocks the merge by itself                   | Old-release check                                  |
| -------------------------------- | ---------------------------------- | -------------------------------------------- | -------------------------------------------------- |
| Postgres service container in CI | No, unless you load a dump         | Only if the migration errors                 | You write it                                       |
| Neon branch + schema diff action | Yes, the parent's data             | No; it posts the schema diff as a PR comment | You write it                                       |
| Supabase preview branch          | Seed data, loaded after migrations | Only if the migration errors                 | You write it as pgTAP tests for `supabase test db` |
| Gregale branch (we run it)       | Yes, the source database's data    | Only if the migration errors                 | You write it                                       |

Supabase's branching workflow runs migrations before it seeds, so the
`NOT NULL` migration above applies to empty tables there; it fails only if
the seed file still inserts users without `tenant_id`. Neon and Gregale
branches start with the parent's rows, so the migration itself fails.

## On Gregale

A [PostgreSQL branch](/docs/postgres-branches) starts with the source
database's schema and data, and [a disposable branch per pull
request](/docs/postgres-branch-per-pr) gives each PR its own copy. Use a
disposable source with synthetic rows, not production, if pull request
code will touch it. Attach the branch twice, with `--access migration` for
the migration and `--access read_write` for the contract queries, so the
test uses the same roles as production. When a release command fails during a real deploy, the
deploy fails and the previous version keeps serving.

Related: [testing a migration on a Postgres branch with a
TTL](/articles/test-migration-postgres-branch-ttl), [renaming a column
during a rolling deploy](/articles/rename-postgres-column-rolling-deploy),
[Liquibase vs Flyway](/articles/liquibase-vs-flyway) and [Drizzle vs
Prisma for production migrations](/articles/drizzle-vs-prisma-production-migrations).

Sources: the Neon and Supabase docs linked above, the [squawk
rules](https://squawkhq.com/docs/rules), PostgreSQL's [ALTER TABLE notes](https://www.postgresql.org/docs/current/sql-altertable.html) and [Gregale's migration
docs](/docs/postgres-migrations), checked 20 December 2026. Results
reproduced locally with PostgreSQL 16.15 and squawk 2.75.0.
