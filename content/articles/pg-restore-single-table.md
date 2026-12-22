**To restore one table from a PostgreSQL backup, restore it into a scratch
database with `pg_restore -t`, then copy back only the rows you need.**
Don't restore straight into production: `pg_restore -t orders` brings the
table and its data but not its primary key, indexes, foreign keys or the
default that fills `id` from a sequence. Restoring over a live table also
replaces rows written since the backup. If you need the table's full
structure, restore with a list file (`-L`) that names those objects too.

```sh
createdb scratch
pg_restore -d scratch -t orders shop.dump

psql -d scratch -c "\copy (select * from orders where customer_id = 42) to stdout" \
  | psql -d shop -c "\copy orders from stdin"
```

`pg_restore` needs a custom-format (`-Fc`) or directory-format (`-Fd`)
dump. For a plain SQL dump, see [plain SQL dumps](#plain-sql-dumps) below.

## What we saw

We dumped a `shop` database with `pg_dump -Fc` on PostgreSQL 16.15 on 19
December 2026: a `customers` table, an `orders` table with 5,000 rows, a
foreign key to `customers`, an index on `customer_id`, a serial `id` and a
view. The dump was 34,621 bytes. Then we deleted customer 42's 50 orders
and added two new orders, leaving 4,952 rows with a highest id of 5,002.

`pg_restore -l` lists what the dump holds for `orders`:

```text
218; 1259 16503 TABLE public orders postgres
219; 1259 16516 VIEW public big_orders postgres
217; 1259 16502 SEQUENCE public orders_id_seq postgres
3848; 0 0 SEQUENCE OWNED BY public orders_id_seq postgres
3683; 2604 16506 DEFAULT public orders id postgres
3840; 0 16503 TABLE DATA public orders postgres
3850; 0 0 SEQUENCE SET public orders_id_seq postgres
3691; 2606 16509 CONSTRAINT public orders orders_pkey postgres
3689; 1259 16515 INDEX public orders_customer_idx postgres
3692; 2606 16510 FK CONSTRAINT public orders orders_customer_id_fkey postgres
```

`pg_restore -d scratch -t orders shop.dump` exited 0 and restored 5,000
rows, and only this:

```text
                          Table "public.orders"
   Column    |           Type           | Collation | Nullable | Default
-------------+--------------------------+-----------+----------+---------
 id          | integer                  |           | not null |
 customer_id | integer                  |           | not null |
 total_cents | integer                  |           | not null |
 created_at  | timestamp with time zone |           | not null | now()
```

No primary key, no index, no foreign key, no `nextval` default on `id`, and
no sequence. Good enough to read rows from; not a replacement table.

Copying customer 42's rows back from the scratch database reported
`COPY 50`. The live table had 5,002 rows, the two new orders included, and
the sequence's `last_value` was still 5,002, so new inserts carried on
without a clash.

For a full copy of the table, we kept the list entries for the table, its
sequence, the `id` default, its data, the primary key and the index, and
left out the foreign key and the view:

```sh
pg_restore -l shop.dump \
  | grep -E " orders( |$)|orders_id_seq|orders_customer_idx|orders_pkey" \
  | grep -v "FK CONSTRAINT" > orders.toc
pg_restore -d scratch2 -L orders.toc shop.dump
```

In `scratch2` the table had its primary key, `orders_customer_idx` and the
`nextval('orders_id_seq'::regclass)` default. We left the foreign key out
because `customers` wasn't restored, so it would have failed.

## Common mistakes

### 1. Restoring into the live database

`pg_restore -d shop -t orders --clean` drops the live table and recreates
it from the backup: every order since the backup is gone, and so is
everything `-t` leaves out. Always restore into a separate database and
copy rows across.

### 2. Expecting -t to bring indexes and constraints

The `pg_restore` docs point out that its `-t`, unlike `pg_dump`'s, doesn't
include objects that belong to the table, such as indexes. Use `-L` with a
list file, or recreate them by hand from `pg_dump --schema-only -t orders`.

### 3. A plain SQL dump

`pg_restore` reads only custom, directory and tar archives. A `.sql` file
from `pg_dump` without `-F` can't be filtered by table. Load the whole file
into a scratch database with `psql -f`, then copy rows across.

### 4. Ids that collide or run ahead of the sequence

Copying old rows back keeps their original ids. That's what you want for
deleted rows. If you copy rows whose ids are above the sequence's current
value, move the sequence past them:

```sql
SELECT setval('orders_id_seq', (SELECT max(id) FROM orders));
```

### 5. Child rows that point at missing parents

If you restore rows of a table with a foreign key, the referenced rows must
exist. Restore parents first, or copy the child rows only after checking
that their parents are still there.

## Plain SQL dumps

For a `.sql` dump, restore the whole thing into a scratch database, then
copy:

```sh
createdb scratch
psql -d scratch -f shop.sql
psql -d scratch -c "\copy (select * from orders where customer_id = 42) to stdout" \
  | psql -d shop -c "\copy orders from stdin"
```

## Choose a method

Checked 19 December 2026:

| Method                                  | Brings back                    | Use when                                     |
| --------------------------------------- | ------------------------------ | -------------------------------------------- |
| `pg_restore -t` into scratch, then copy | Table and data only            | You need some rows back                      |
| `pg_restore -L` with a list file        | The objects you list           | You need the table with its keys and indexes |
| Point-in-time restore to a new database | The whole database at a moment | The loss happened after your last dump       |
| Whole dump into scratch with `psql -f`  | Everything in the dump         | Plain SQL dumps                              |

## On Gregale

A managed database keeps seven days of restore history, so you don't need
a dump to get a table back from before a bad delete. Restore to a new
database at a point before the mistake, then attach the copy to your app
under its own key:

```sh
gregale postgres restore orders --name orders-before-import --point-in-time 2026-12-19T09:00:00Z
gregale postgres attach orders-before-import my-api --env RESTORED_DATABASE_URL
```

The source database and the apps bound to it are not changed. From there, copy
the rows you need into the live database with the same `\copy` steps,
through [`gregale postgres connect`](/docs/postgres#connect-from-your-laptop),
which needs app tasks on your plan. See
[point-in-time restore](/docs/postgres-point-in-time-restore) and the
walkthrough [undo a bad delete](/articles/undo-bad-delete-postgres-point-in-time-restore).

A dump you have never restored is a guess. [Prove that your backup
restores](/articles/prove-postgres-backup-restores) shows a check you can run
every night.

Related: [undo a bad delete with point-in-time restore](/articles/undo-bad-delete-postgres-point-in-time-restore),
[replication slot lag](/articles/postgres-replication-slot-lag),
[table bloat](/articles/postgres-table-bloat) and
[roll back code and database together](/articles/rollback-code-and-database).

Sources: PostgreSQL's [pg_restore](https://www.postgresql.org/docs/current/app-pgrestore.html),
[pg_dump](https://www.postgresql.org/docs/current/app-pgdump.html) and
[psql `\copy`](https://www.postgresql.org/docs/current/app-psql.html) docs,
checked 19 December 2026. Commands and output reproduced locally with
PostgreSQL 16.15.
