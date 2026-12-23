**Create a separate login that can only read, and give the reporting tool that
login and never the one your app uses.** Then a wrong click in a dashboard can't
change an order. On Gregale (we make it) it is one command. In our test the
login could read, and every way to write that we tried was refused by the
database. Two things surprise people: a read-only login can still read every
column, and it can still slow the database down.

```sh
gregale postgres attach shop-db reports \
  --env REPORT_DATABASE_URL --access read_only
```

Here `reports` is the app that runs the reporting tool. It finds the connection
string in `REPORT_DATABASE_URL`.

| The tool tries to               | Result                              |
| ------------------------------- | ----------------------------------- |
| Read any table                  | Works                               |
| Insert, update or delete        | `permission denied`, SQLSTATE 42501 |
| Drop a table                    | Refused: `must be owner of table`   |
| Create a table, or a temp table | `permission denied`                 |

## On any other Postgres

You can build the same login with a few lines of SQL, as an administrator:

```sql
CREATE ROLE reports LOGIN PASSWORD '...';
GRANT pg_read_all_data TO reports;
ALTER ROLE reports SET statement_timeout = '30s';
```

`pg_read_all_data` is a role that comes with Postgres 14 and later. It allows
reading all tables and views, including the ones you create next month. Older
guides use `GRANT SELECT ON ALL TABLES`, which covers only the tables that exist
at that moment. That is why a dashboard breaks after a migration.

Don't rely on `default_transaction_read_only`. It is a default, and the tool can
switch it off again. Rights on tables are what protects you.

## Read-only still means every column

Our read-only login could list the email address of every customer. For most
reporting that is too much, and it can be a problem with privacy rules.

Give the tool a view with only what the report needs:

```sql
CREATE VIEW orders_by_country AS
SELECT c.country, count(*) AS orders, sum(o.total_cents) AS total_cents
FROM orders o JOIN customers c ON c.id = o.customer_id
GROUP BY c.country;
```

On your own Postgres, grant `SELECT` on that view to the reporting login, and
nothing else. That is a hard limit.

On Gregale you can let the login start as a role that sees only the view. Custom
roles are in beta:

```sh
gregale postgres roles create shop-db reporting \
  --grant-to read_only --default-for read_only
```

Then a migration runs `GRANT SELECT ON orders_by_country TO reporting`. In our
test the tool could read the view, and `customers` was refused.

Know the limit of this. The login itself keeps its right to read all tables. A
person who can type SQL can run `SET ROLE NONE` and is back to that. We tried
it, and it works. So this keeps a tool on the right path. It doesn't stop a
curious person. For data that must stay hidden, copy the report into its own
database and connect the tool to that one.

## Protect the database from slow reports

A read-only query can run for an hour. There was no time limit on the login in
our test: a query that only waited 20 seconds ran to the end. Three things help:

- Set `statement_timeout` in the tool's connection settings. Thirty seconds is a
  good start for a dashboard.
- Limit the tool to two or three connections.
- Refresh dashboards once an hour. A dashboard that refreshes every minute also
  keeps a database awake that could sleep. See [why a Postgres never scales to zero](/articles/why-postgres-never-scales-to-zero).

## What we tested

We ran this on production on December 23, 2026, with a small Node.js app and a
database with 5,000 orders and 1,000 customers:

- `SELECT` worked. `INSERT`, `UPDATE` and `DELETE` were refused, and so were
  `DROP TABLE`, `CREATE TABLE` and a temporary table.
- `SET TRANSACTION READ WRITE` didn't help the login to write.
- Right after we created the custom role, the login still had its old rights,
  because its connections were already open. Some minutes later, with new
  connections, it started as `reporting`.
- With `SET ROLE NONE` it could read `customers` again.

We used our own app as the reporting tool. We didn't connect Metabase, Grafana
or another product.

## How the options compare

| Option                         | Reads       | Load on your database | Good to know                              |
| ------------------------------ | ----------- | --------------------- | ----------------------------------------- |
| A read-only login              | Live data   | Yes                   | Fastest to set up                         |
| A read replica                 | A bit later | Almost none           | A second server to pay for                |
| A copy for reports, each night | Yesterday   | Only during the copy  | You choose exactly which columns leave    |
| Your app's own login           | Live data   | Yes                   | One wrong click can change or delete rows |

Checked on December 23, 2026.

**Choose a replica when** reports are heavy and people need fresh numbers.
**Choose a nightly copy when** the data holds names, addresses or payments and
the readers don't need them.

## Check it yourself

1. Connect as the new login and run `SELECT current_user`.
2. Try `DELETE FROM orders WHERE id = 1`. You want an error.
3. Select from the most private table you have, and decide if that is all right.
4. Run `SELECT pg_sleep(60)` and see whether something stops it.
5. Write down which tool uses which login, so you can remove one later.

## Sources

Gregale facts come from the run above and
[the custom roles guide](/docs/postgres-custom-roles). Others, checked December
23, 2026:
[Postgres predefined roles](https://www.postgresql.org/docs/current/predefined-roles.html),
[Postgres client settings](https://www.postgresql.org/docs/current/runtime-config-client.html).

## Related

- [Why does my Postgres never scale to zero?](/articles/why-postgres-never-scales-to-zero)
- [Rotate a Postgres password without downtime](/articles/rotate-postgres-password-without-downtime)
- [Read your own writes with a replica](/articles/postgres-replica-lag-read-after-write)
