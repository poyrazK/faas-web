**pgloader's defaults for a SQLite file can report success while losing a
table, a foreign key or three hours of every timestamp. In our test with
SQLite 3.51 and pgloader 3.6.10, the first run loaded 0 of 49,980 notes
because some dates were stored as Unix seconds, and a later run finished
with a green summary but no foreign key. Left as loaded, the next new user
would have been given a deleted user's ID and that user's 9 notes. Clean the
file first, load with UTC and explicit casts, and set the sequences from
`sqlite_sequence`.**

First, in a copy of the SQLite file:

```sql
-- dates stored as Unix seconds in a DATETIME column
UPDATE notes SET updated_at = datetime(updated_at, 'unixepoch')
 WHERE typeof(updated_at) = 'integer';
-- rows that point at deleted users (SQLite doesn't enforce foreign keys by default)
DELETE FROM notes WHERE user_id NOT IN (SELECT id FROM users);
```

Then load it:

```
LOAD DATABASE
  FROM sqlite:///data/app-clean.db
  INTO postgresql://postgres@pg-host/app
WITH include drop, create tables, create indexes, reset sequences, foreign keys
SET PostgreSQL PARAMETERS timezone to 'UTC'
CAST column users.created_at to timestamptz,
     column users.last_seen to timestamptz using unix-timestamp-to-timestamptz
AFTER LOAD DO
  $$ ALTER TABLE notes ALTER COLUMN pinned DROP DEFAULT,
       ALTER COLUMN pinned TYPE boolean USING pinned <> 0,
       ALTER COLUMN pinned SET DEFAULT false, ALTER COLUMN pinned SET NOT NULL; $$,
  $$ ALTER TABLE users ALTER COLUMN email SET NOT NULL,
       ALTER COLUMN is_admin SET NOT NULL, ALTER COLUMN created_at SET NOT NULL; $$,
  $$ ALTER TABLE notes ALTER COLUMN user_id SET NOT NULL; $$,
  $$ SELECT setval('users_id_seq', 5000), setval('notes_id_seq', 50000); $$;
```

The `setval` values come from `SELECT name, seq FROM sqlite_sequence`.

## What we saw

SQLite 3.51 to PostgreSQL 17.12 with pgloader 3.6.10 on one machine, 20
December 2026. The file had 4,998 users and 49,980 notes, both with
`AUTOINCREMENT` IDs. Users 4,999 and 5,000 had been deleted, leaving 18
notes behind. 12,495 notes had `updated_at` stored as Unix seconds.

| Run                                     | Notes loaded | Summary          | What went wrong                                                             |
| --------------------------------------- | ------------ | ---------------- | --------------------------------------------------------------------------- |
| Defaults                                | 0            | 1 error, exit 0  | `timestamp out of range: "1780000004-01-01"`                                |
| `tinyint-to-boolean` cast on `pinned`   | 0            | 2 errors, exit 0 | `0 is not a string designator`                                              |
| Unix seconds converted, orphans left in | 49,980       | ✓, exit 0        | `violates foreign key constraint "notes_user_id_fkey"`; no foreign key made |
| Load file above                         | 49,962       | ✓, exit 0        | None; foreign key validated                                                 |

The final run took 0.43 seconds. The sum of `pinned` matched SQLite's,
5,551, every timestamp matched in UTC, and the next user and note got IDs
5,001 and 50,001.

## Why the defaults go wrong

### Unix seconds in a date column become year 1780000004

SQLite stores any value in any column. pgloader's default rule reads a
`DATETIME` value as a date string, so `1780000004` became the year 1780000004. The copy failed on that row, and pgloader skipped the table.

### Exit 0 and a green summary don't mean every table arrived

The first two runs counted errors in the summary but still exited 0. The
third showed ✓ while the foreign key failed to build, because the 18 orphan
notes violated it. Check row counts per table and list the constraints after
every run.

### Text timestamps take the server's time zone

SQLite datetime text such as `2026-12-20 09:00:00` has no zone. Loaded into
`timestamptz`, it was read in the server's zone, three hours ahead of UTC,
and every value moved by three hours. `SET PostgreSQL PARAMETERS timezone to
'UTC'` fixed it.

### The sequence starts after the largest ID left

pgloader set `users_id_seq` from the largest remaining ID, 4,998, not from
`sqlite_sequence`, which said 5,000. The next user would have been 4,999, the
deleted user's ID, and the notes still pointing at that ID would have
appeared in their account.

### Types and constraints are loose

`pinned`, 0 or 1 in an `INTEGER` column, became `bigint`; `created_at`,
declared `TEXT`, stayed text; and the default run dropped NOT NULL from
columns that had it. The `AFTER LOAD` statements put them back.

## SQLite values under pgloader's defaults

Checked 20 December 2026, against the [pgloader SQLite
reference](https://pgloader.readthedocs.io/en/latest/ref/sqlite.html) and
our run:

| SQLite                                 | Default result                   | Fix                                      |
| -------------------------------------- | -------------------------------- | ---------------------------------------- |
| `INTEGER PRIMARY KEY AUTOINCREMENT`    | `bigint` with a sequence at max  | `setval` from `sqlite_sequence`          |
| 0/1 flags in `INTEGER`                 | `bigint`                         | `ALTER ... TYPE boolean USING col <> 0`  |
| `DATETIME` text                        | `timestamptz` in the server zone | Load with `timezone to 'UTC'`            |
| Unix seconds in `DATETIME`             | Table fails to load              | Convert in the file, or cast that column |
| Unix seconds in `INTEGER`              | `bigint`                         | `using unix-timestamp-to-timestamptz`    |
| Rows that break a declared foreign key | Foreign key not created          | Delete or move the rows before loading   |

## Verify it

Before the app switches, compare counts and constraints:

```sql
SELECT count(*) FROM notes;                                       -- both sides
SELECT conname FROM pg_constraint WHERE conrelid = 'notes'::regclass;
SELECT last_value FROM users_id_seq;                              -- vs sqlite_sequence
```

## On Gregale

On Gregale (we run it), an app's local disk doesn't survive a redeploy, so a
SQLite file there [loses its data](/articles/sqlite-data-lost-after-redeploy)
on the next release. Moving to a managed [Postgres
database](/articles/managed-postgres-pricing-compared) is the usual fix:
load the file into a Postgres database you control with the steps above,
then restore a dump of it into Gregale from your app's release command, as
our [Heroku Postgres migration
guide](/articles/heroku-postgres-15-eol-migration-guide) shows.

Related: [MySQL to Postgres with pgloader](/articles/mysql-to-postgres-pgloader-migration),
[Postgres major version upgrade](/articles/postgres-major-version-upgrade-downtime) and
[restore one table with pg_restore](/articles/pg-restore-single-table).

Sources: measurements with SQLite 3.51, PostgreSQL 17.12 and pgloader 3.6.10
on one machine, 20 December 2026; the pgloader reference linked above; the
SQLite documentation on [datatypes](https://www.sqlite.org/datatype3.html)
and [foreign keys](https://www.sqlite.org/foreignkeys.html).
