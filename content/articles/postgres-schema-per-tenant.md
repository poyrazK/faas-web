**For most B2B SaaS apps on Postgres, shared tables with a `tenant_id`
column and row-level security are the layout to start with.** Schema per
tenant buys easier one-customer restores and per-customer changes, at the
cost of running every migration once per tenant and a catalog that grows
with your customer count. A database per tenant gives the strongest
isolation but makes onboarding and migrations the slowest by far, and it
runs into any plan or server that limits how many databases you can have.

Shared tables, with the tenant enforced by the database rather than by
every `WHERE` clause:

```sql
CREATE TABLE tasks (
  tenant_id int NOT NULL REFERENCES tenants,
  id bigint GENERATED ALWAYS AS IDENTITY,
  title text NOT NULL,
  PRIMARY KEY (tenant_id, id)
);
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks FORCE ROW LEVEL SECURITY;  -- applies to the table owner too
CREATE POLICY tenant_isolation ON tasks
  USING (tenant_id = nullif(current_setting('app.tenant_id', true), '')::int);
```

```sql
-- each request, inside its transaction
BEGIN;
SET LOCAL app.tenant_id = '42';
SELECT * FROM tasks;  -- only tenant 42's rows
COMMIT;
```

## What we saw

PostgreSQL 16.15 on 20 December 2026. Each tenant got one table of 1,000
task rows. We timed, serially from Node.js: onboarding all tenants, a
migration that adds a column, and recovering one damaged tenant.

| Step                    | Shared, 10 | Shared, 100 | Schema, 10 | Schema, 100 | Database, 10 | Database, 100 |
| ----------------------- | ---------- | ----------- | ---------- | ----------- | ------------ | ------------- |
| Onboard all tenants     | 47 ms      | 440 ms      | 34 ms      | 360 ms      | 756 ms       | 13.5 s        |
| Add a column everywhere | 1 ms       | 9 ms        | 3 ms       | 50 ms       | 45 ms        | 831 ms        |
| Recover one tenant      | 4 ms       | 4 ms        | 38 ms      | 48 ms       | 100 ms       | 121 ms        |
| Catalog relations       | 6          | 6           | 30         | 300         | 3 per db     | 3 per db      |
| Disk used               | 8.7 MB     | 16.6 MB     | 9.0 MB     | 22.0 MB     | 76.9 MB      | 769.4 MB      |

Recovery meant different things in each layout. Shared tables: copying one
tenant's 1,000 rows back from a saved copy. Schema per tenant:
`pg_restore -n tenant_007` of that schema's dump. Database per tenant:
creating the database and restoring its dump. Each empty-ish database cost
about 7.7 MB before it held any data. Catalog relations counts tables,
indexes and sequences.

The numbers are small at 100 tenants. What matters is the shape: shared
tables cost the same at any count, schemas grow with the count, and
databases grow fastest. A per-schema migration that fails at tenant 57
leaves the 56 before it migrated and the rest not, which your migration
tool has to handle.

## Isolation with shared tables

Row-level security only protects you when every path sets the tenant
correctly. Our tests, with an app role that doesn't own the table:

| Situation                                    | Rows visible          |
| -------------------------------------------- | --------------------- |
| App role, no tenant set                      | 0                     |
| App role, `SET LOCAL app.tenant_id = 3`      | 1,000 (tenant 3 only) |
| Table owner, RLS enabled but not forced      | 10,000 (all tenants)  |
| Table owner after `FORCE ROW LEVEL SECURITY` | 0                     |
| Superuser                                    | 10,000, always        |

Two traps turned up behind PgBouncer in transaction mode with a pool of one
connection:

**A plain `SET` leaks to the next client.** Client A ran
`SET app.tenant_id = 3` outside a transaction. Client B, which never set a
tenant, then got the same server connection and saw tenant 3's 1,000 rows.
Use `SET LOCAL` inside a transaction; it ends with the transaction.

**After `SET LOCAL`, the setting is empty, not missing.** The next client
on that connection got `ERROR: invalid input syntax for type integer: ""`
from a policy written as `current_setting('app.tenant_id', true)::int`.
Once a custom setting has existed in a session, it comes back as an empty
string. `nullif(…, '')` turns that into `NULL`, which matches no rows.

## Which layout when

Checked 20 December 2026:

| Layout              | Choose it when                                                   | Watch out for                                        |
| ------------------- | ---------------------------------------------------------------- | ---------------------------------------------------- |
| Shared tables + RLS | Many small or mid-size tenants, one schema for all               | Every query path must set the tenant; owner bypass   |
| Schema per tenant   | Tens to a few hundred tenants, per-tenant restores or extensions | Migrations run N times; catalog grows with N         |
| Database per tenant | Few large tenants with contractual isolation or their own region | Onboarding time, connections per database, db limits |

## On Gregale

The default `read_write` credential of a managed database runs SELECT,
INSERT, UPDATE and DELETE in the `public` schema, with row-level security
enforced, and goes through a transaction-mode pooler, so `SET LOCAL`
inside a transaction is the way to pass the tenant. Gregale's own Data API
and Auth rely on row-level security too. Plans include 1 (Hobby), 3 (Pro)
or 10 (Scale) databases, so database per tenant doesn't fit beyond a
handful of customers. Shared tables fit the default credentials as they
are. For a customer who needs a point-in-time copy, a restore creates a new
database and leaves the source and its bound apps unchanged:

```sh
gregale postgres restore orders --name orders-tenant-42-check --point-in-time 2026-12-19T09:00:00Z
```

Related: [customer onboarding and offboarding](/articles/multi-tenant-saas-customer-onboarding-and-offboarding),
[per-tenant API rate limits](/articles/per-tenant-api-rate-limiting-without-redis),
[statement timeout](/articles/postgres-statement-timeout) and
[restore a single table](/articles/pg-restore-single-table).

Sources: PostgreSQL's [row security policies](https://www.postgresql.org/docs/current/ddl-rowsecurity.html),
[schemas](https://www.postgresql.org/docs/current/ddl-schemas.html) and
[current_setting](https://www.postgresql.org/docs/current/functions-admin.html#FUNCTIONS-ADMIN-SET)
docs, checked 20 December 2026. Timings, sizes and the pooler leak
reproduced locally with PostgreSQL 16.15, PgBouncer 1.26.1 and
node-postgres 8.23.1.

Another way to keep clients apart is [one small app for each client](/articles/host-client-backends-for-agency), with a shared database or their own.
