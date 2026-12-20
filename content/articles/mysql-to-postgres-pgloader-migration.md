**pgloader can move a MySQL database to Postgres in one command, but its
defaults can finish with exit code 0 and an empty table. In our test with
MySQL 8.4 and pgloader 3.6.10, the orders table arrived with 0 of 99,850 rows
because some dates were `0000-00-00`. After fixing that, two more problems
showed up only in testing: the ID sequence would have reused deleted order
IDs, and email lookups became case-sensitive. A load file with cast rules, a
`setval` and a `citext` column fixed all three.**

```
LOAD DATABASE
  FROM mysql://root@mysql-host/shop
  INTO postgresql://postgres@pg-host/shop
CAST type date to date drop not null using zero-dates-to-null,
     type datetime to timestamptz drop not null drop default using zero-dates-to-null;
```

Then, on Postgres, before the app writes:

```sql
-- MySQL: SELECT AUTO_INCREMENT FROM information_schema.tables
--        WHERE table_schema = 'shop' AND table_name = 'orders';  -- 1131070
SELECT setval(pg_get_serial_sequence('shop.orders', 'id'), 1131069);

CREATE EXTENSION IF NOT EXISTS citext;
ALTER TABLE shop.customers ALTER COLUMN email TYPE citext;
```

## What we saw

MySQL 8.4.13 to PostgreSQL 17.12 with pgloader 3.6.10 on one machine, 20
December 2026. The `shop` database had 10,000 customers and 99,850 orders,
utf8mb4 with the default `utf8mb4_0900_ai_ci` collation, `BIGINT UNSIGNED
AUTO_INCREMENT` IDs starting at 1,000,000, an `ENUM` status and a
`TINYINT(1)` flag. 150 orders had been deleted, the newest 50 among them, and
`AUTO_INCREMENT` stood at 1,131,070, above the largest remaining ID.

| Run                               | Exit code | Orders loaded | What went wrong                                                  |
| --------------------------------- | --------- | ------------- | ---------------------------------------------------------------- |
| pgloader defaults                 | 0         | 0             | `date/time field value out of range: "0000-00-00"`               |
| Load file above                   | 0         | 99,850        | Sum of totals matched to the cent: 25,049,206.25                 |
| Then two inserts with no `setval` | —         | —             | They got IDs 1,099,950 and 1,099,951, IDs MySQL had already used |
| Then a lookup by `USER42@...`     | —         | 0 rows        | MySQL found the row; Postgres compared case                      |

With the whole cutover in one window (MySQL set to `super_read_only`,
pgloader, `setval`, then a count and sum on both sides), writes stopped for
0.61 seconds for 110,000 rows and 6.1 MB. Copying the 2 orders written to
Postgres back to MySQL, as a rollback rehearsal, took 0.12 seconds and kept
their IDs.

## Why the defaults lose data

### Zero dates only convert when the column default is a zero date

MySQL allows `0000-00-00` as a date; Postgres has no such value. pgloader's
built-in rules turn zero dates into NULL only for columns whose default is a
zero date. Our `shipped_on` column had no default but held 14,264 zero
dates, so the copy hit the first one and pgloader skipped the table. The
summary line shows 1 error and 0 rows, and the exit code stays 0, so check
the row counts, not the exit code.

### A broad cast rule changes columns you didn't mean to

`type datetime to timestamptz drop not null` matched every datetime column,
so `created_at`, which had no zero dates, lost its NOT NULL too. And
`shipped_on` ended with 42,793 NULLs: the 14,264 zero dates mixed in with
orders that were never shipped. If a zero date meant something to your app,
add a flag column before you migrate, and add NOT NULL back where it was.

### The sequence starts from the data, not AUTO_INCREMENT

pgloader set the sequence to the largest ID loaded, 1,099,949. MySQL never
reuses IDs of deleted rows; the new Postgres sequence would. If anything
outside the database still refers to a deleted order ID, such as an email
or a payment, a new order would take it over. Set each sequence to the
MySQL `AUTO_INCREMENT` value minus one.

### MySQL's default collation ignores case

`utf8mb4_0900_ai_ci` is case-insensitive (`ci`) and accent-insensitive
(`ai`). In Postgres, a lookup for `user42@example.com` missed a row stored
as `USER42@EXAMPLE.COM`, and the unique index accepted both spellings, which
MySQL rejects with error 1062. `citext` restores case-insensitive comparison
and uniqueness. For accents too, use a nondeterministic ICU collation such as
`und-u-ks-level1`.

## MySQL types under pgloader's defaults

Checked 20 December 2026, against the [pgloader MySQL
reference](https://pgloader.readthedocs.io/en/latest/ref/mysql.html) and
our run:

| MySQL                                 | pgloader default result                      | Check after loading                         |
| ------------------------------------- | -------------------------------------------- | ------------------------------------------- |
| `BIGINT UNSIGNED AUTO_INCREMENT`      | `bigint` with a sequence at the largest ID   | `setval` to `AUTO_INCREMENT` minus one      |
| `DECIMAL(10,2)`                       | `numeric(10,2)`                              | Sums match to the cent                      |
| `ENUM(...)`                           | A Postgres enum type such as `orders_status` | Adding a value later needs `ALTER TYPE`     |
| `TINYINT(1)`                          | `boolean`                                    | Values other than 0 and 1                   |
| `DATE` or `DATETIME` with zero values | Fails unless the default is a zero date      | Row counts per table                        |
| `_ci` collations                      | Case-sensitive `text` or `varchar`           | Lookups and unique keys on emails and names |

## Verify it

Compare row counts and sums per table on both sides, then test the queries
that depend on MySQL behavior:

```sql
SELECT count(*), sum(total) FROM shop.orders;              -- run on both
SELECT * FROM shop.customers WHERE email = 'USER42@EXAMPLE.COM';
```

Read pgloader's summary for an `errors` value above 0, whatever the exit
code says.

## On Gregale

Gregale (we run it) hosts apps that used MySQL, but not MySQL itself: its
managed database is [Postgres](/articles/managed-postgres-pricing-compared), and it
rejects `mysql` base images because apps there keep no local state. To move
a MySQL app, run pgloader into a Postgres database you control, check it as
above, then restore a dump of it into a Gregale database from your app's
release command, the step our [Heroku Postgres migration
guide](/articles/heroku-postgres-15-eol-migration-guide) walks through.

Related: [SQLite to Postgres with pgloader](/articles/sqlite-to-postgres-pgloader-migration),
[Postgres major version upgrade](/articles/postgres-major-version-upgrade-downtime) and
[Neon alternatives](/articles/neon-alternatives).

Sources: measurements with MySQL 8.4.13, PostgreSQL 17.12 and pgloader
3.6.10 on one machine, 20 December 2026; the pgloader reference linked
above; PostgreSQL's
[citext](https://www.postgresql.org/docs/current/citext.html) and
[collation](https://www.postgresql.org/docs/current/collation.html)
documentation.
