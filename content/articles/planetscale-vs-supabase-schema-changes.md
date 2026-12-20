**For a team that changes its schema often, the choice between PlanetScale
and Supabase starts with the engine. PlanetScale's deploy requests, which
apply schema changes without blocking and can be reverted for 30 minutes
without losing writes, are a Vitess feature, so they need MySQL. Supabase,
and PlanetScale's own Postgres product, apply plain Postgres DDL, where the
statement decides whether writes wait. In our Postgres test under live
writes, a column add took 0.01 seconds, while changing a column's type
stopped writes for 2.76 seconds and a migration queued behind one slow read
stopped them for 4.71.**

```sql
-- On Postgres (Supabase, PlanetScale Postgres): make a migration fail fast
-- instead of queuing every write behind it
SET lock_timeout = '1s';
ALTER TABLE orders ADD COLUMN note text;
CREATE INDEX CONCURRENTLY orders_customer ON orders (customer_id);  -- outside a transaction
```

## What we saw

PostgreSQL 17.12 on one machine, 20 December 2026: a 2-million-row orders
table (142 MB) with a writer updating a random row every 2 ms. For each
migration we measured the longest gap between successful writes.

| Migration                                         | Statement time | Longest write gap | Notes                                                             |
| ------------------------------------------------- | -------------- | ----------------- | ----------------------------------------------------------------- |
| `ADD COLUMN region int NOT NULL DEFAULT 0`        | 0.01 s         | 0.01 s            | Constant default: no table rewrite                                |
| `CREATE INDEX`                                    | 0.39 s         | 0.38 s            | Writes wait for the whole build                                   |
| `CREATE INDEX CONCURRENTLY`                       | 0.58 s         | 0.01 s            | Slower, but writes continue                                       |
| `ALTER COLUMN total_cents TYPE bigint`            | 2.84 s         | 2.76 s            | Rewrites the table under an exclusive lock                        |
| `ADD COLUMN` while a 5 s read transaction is open | 4.72 s         | 4.71 s            | Waits for the reader; writes queue behind it                      |
| Same, with `lock_timeout = '1s'`                  | 1.01 s         | 1.00 s            | Fails with "canceling statement due to lock timeout"; retry later |

The index build and type change grow with the table; at 50 times our size,
expect minutes, not seconds.

## Why the engine decides the workflow

### PlanetScale's non-blocking changes are a Vitess feature

PlanetScale documents deploy requests for its Vitess databases: it copies
the affected tables, applies the change to the copy, keeps both in sync and
then swaps them in a quick cutover. You can revert a deployment for up to
30 minutes, and writes made in that time are kept. Its Postgres branches
don't use deploy requests: PlanetScale says you apply standard DDL on each
branch and copy changes to production by hand.

### On Postgres, each statement has its own lock

Supabase migrations are SQL files in `supabase/migrations`. With the GitHub
integration, a preview branch runs the migrations it hasn't applied yet on
every commit. What reaches production is the same SQL, so the table above
applies: constant-default columns and concurrent indexes are safe; type
changes and plain index builds block writes; and any DDL can stall all
writes if it queues behind a long transaction.

### Rollback looks different on each

On PlanetScale Vitess, a revert within 30 minutes keeps the data written
since. On Postgres, you roll back with a new migration that reverses the
change, or by restoring a backup, which loses writes made since. Supabase's
point-in-time recovery is an add-on, about $100 a month for 7 days of
history.

## Side by side

Checked 20 December 2026, against [PlanetScale
pricing](https://planetscale.com/pricing), its [deploy
requests](https://planetscale.com/docs/vitess/schema-changes/deploy-requests)
and [Postgres
branching](https://planetscale.com/docs/postgres/branching) documentation,
and Supabase's [branching
usage](https://supabase.com/docs/guides/platform/manage-your-usage/branching)
and [point-in-time
recovery](https://supabase.com/docs/guides/platform/manage-your-usage/point-in-time-recovery)
pages:

| Question                | PlanetScale Vitess                    | PlanetScale Postgres                   | Supabase                                    |
| ----------------------- | ------------------------------------- | -------------------------------------- | ------------------------------------------- |
| Engine                  | MySQL-compatible                      | Postgres                               | Postgres                                    |
| How schema changes ship | Deploy request, non-blocking cutover  | DDL applied per branch by hand         | Migration files, run on branches from Git   |
| Undo                    | Revert within 30 minutes, writes kept | Reverse DDL or restore                 | Reverse migration, or restore (PITR add-on) |
| Branch cost             | Priced by the branch's resources      | Priced by the branch's resources       | Micro branch $0.01344 an hour               |
| Starting price          | From $39 a month                      | From $5 single node, $15 with replicas | Pro from $25 a month plus compute           |

PlanetScale wins when you can use MySQL and ship risky changes weekly: the
revert window is a real safety net. Supabase wins when you want Postgres,
migrations in your repository and previews per pull request. PlanetScale
Postgres suits teams that want replicas across three zones, accepting a
manual schema workflow.

## Verify it

Before choosing, run your last ten migrations against a copy of production
with a write loop running, and record the longest write gap for each. If
none blocks for long, the workflow matters more than the engine.

## On Gregale

On Gregale (we run it), [managed
Postgres](/articles/managed-postgres-pricing-compared) applies plain Postgres
DDL too, so the table above holds. Migrations run in the release task with a
separate `migration` login that serving instances never receive, and you
can [test a migration on a branch with a time to
live](/articles/test-migration-postgres-branch-ttl) before it reaches
production. Gregale has no non-blocking schema tool like Vitess's, and runs a
database in one zone without replicas.

Related: [Postgres major version upgrade](/articles/postgres-major-version-upgrade-downtime),
[Supabase pricing with staging and previews](/articles/supabase-pricing-production-staging-previews) and
[moving an internal tool from Airtable to Supabase](/articles/airtable-to-supabase-internal-tool).

Sources: measurements with PostgreSQL 17.12 on one machine, 20 December
2026; the PlanetScale and Supabase documentation linked above.
