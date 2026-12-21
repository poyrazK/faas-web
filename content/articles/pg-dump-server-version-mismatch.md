**`pg_dump: error: aborting because of server version mismatch` means your
`pg_dump` is an older major version than the database server. Run a
`pg_dump` at least as new as the source server, then restore into a server
of the same or a newer major version. In our test, `pg_dump` 16.15 refused a
PostgreSQL 17.12 server and exited 1. `pg_dump` 17.12 dumped the same
database in 0.28 s, and the restore into 17 matched row for row. Going the
other way, a version 17 dump restored into 16 with one error in the best
case, and `pg_restore` 16 couldn't read the file at all.**

```bash
# 1. Compare the two versions
pg_dump --version
psql "$SOURCE_URL" -Atc 'show server_version'

# 2. Dump with a client at least as new as the source server
/opt/homebrew/opt/postgresql@17/bin/pg_dump -Fc -f shop.dump "$SOURCE_URL"
#    or the same program from the official image:
#    docker run --rm -v "$PWD:/out" postgres:17 pg_dump -Fc -f /out/shop.dump "$SOURCE_URL"

# 3. Restore with the same client into a server of the same or newer major
/opt/homebrew/opt/postgresql@17/bin/pg_restore --no-owner --exit-on-error \
  -d "$TARGET_URL" shop.dump
```

On Debian and Ubuntu, the PostgreSQL project's apt repository has a client
package per major version, such as `postgresql-client-17`.

## What we saw

Homebrew builds of PostgreSQL 16.15 and 17.12 on one machine, 20 December 2026. The source was a 23 MB database on 17.12: 10,000 customers, 100,000
orders, the `pgcrypto`, `pg_trgm` and `citext` extensions, an identity
sequence, a GIN index, a view and a SQL function.

| Step                                                      | Result                                                                 |
| --------------------------------------------------------- | ---------------------------------------------------------------------- |
| `pg_dump` 16.15 against the 17.12 source                  | `aborting because of server version mismatch`, exit 1                  |
| `pg_dump` 17.12 against the 17.12 source, custom format   | Exit 0, 0.28 s, 3.5 MB file                                            |
| `pg_restore` 17.12 into a 17.12 server                    | Exit 0, 0.65 s, every check matched                                    |
| `pg_restore` 16.15 of that file into 16.15                | `unsupported version (1.16) in file header`, exit 1, no tables created |
| `pg_restore` 17.12 into a 16.15 server                    | 1 error, exit 1, every check matched                                   |
| Same with `--exit-on-error`                               | Stopped at the first statement, no tables created                      |
| Plain SQL dump from 17, `psql` 16.15 into 16.15           | 1 error, exit 0, every check matched                                   |
| Same with `-v ON_ERROR_STOP=1`                            | Stopped at line 13, exit 3, no tables created                          |
| `pg_dump` 17.12 against a 16.15 source, restored into 17  | Exit 0, every check matched                                            |
| `pg_dump` 16.15 against 16.15, `pg_restore` 16.15 into 17 | Exit 0, every check matched                                            |

"Every check matched" means the same row counts, the sequence at 100,000,
the same extension versions (citext 1.6, pg_trgm 1.6, pgcrypto 1.3), all 4
indexes, the function returning the same value, and the same MD5 over all
100,000 order rows. The single error in the downgrade rows was always the
same: `unrecognized configuration parameter "transaction_timeout"`.

## Why it happens

### pg_dump refuses newer servers

The [pg_dump docs](https://www.postgresql.org/docs/17/app-pgdump.html) say
it dumps servers back to 9.2 but won't dump a server of a newer major
version, because it can't be sure the result would be valid. Only the major
version counts. This usually shows up after a managed database is upgraded
while your laptop, CI image or backup container still has the old client.

### Dumps move forward, not back

The same docs say a dump is expected to load into newer servers, with no
promise for older ones. A version 17 dump starts with `SET
transaction_timeout = 0`, a setting that doesn't exist in 16. The custom
format has its own version number, and `pg_restore` 16 can't read the 1.16
archives that 17 writes.

### Exit codes don't tell you whether the data arrived

`psql` keeps going after an error by default and exited 0 with an error in
its output. `pg_restore` exited 1 even though all the data loaded. With
`ON_ERROR_STOP` or `--exit-on-error`, both stopped before creating a single
table. Pick the strict mode for automated restores, and check the result
with queries, not the exit code alone.

## Which message means what

Checked 20 December 2026, against the PostgreSQL 17 `pg_dump` and
`pg_restore` docs and the runs above:

| Message                                                      | Cause                                                     | Fix                                                      |
| ------------------------------------------------------------ | --------------------------------------------------------- | -------------------------------------------------------- |
| `aborting because of server version mismatch`                | `pg_dump` older than the source server                    | Use a `pg_dump` at the server's major version or newer   |
| `unsupported version (1.16) in file header`                  | `pg_restore` older than the `pg_dump` that wrote the file | Restore with the same or a newer `pg_restore`            |
| `unrecognized configuration parameter "transaction_timeout"` | A 17 or newer dump loaded into 16 or older                | Restore into 17 or newer, or remove that one `SET` line  |
| Restore exits 0 but tables are missing                       | `psql` continued past an earlier error                    | Rerun with `-v ON_ERROR_STOP=1` and read the first error |

Restoring into an older major version is the one path to avoid. If you must
take it, use a plain SQL dump, read every error, and run the checks below.

## Verify the restore

Run the same queries on the source and the target and compare the output:

```sql
SELECT count(*) FROM orders;
SELECT last_value FROM orders_id_seq;
SELECT extname, extversion FROM pg_extension ORDER BY extname;
SELECT count(*) FROM pg_indexes WHERE schemaname = 'public';
SELECT md5(string_agg(id::text || customer_id || total_cents, ',' ORDER BY id))
FROM orders;
```

Repeat the count and checksum for each table that matters. A matching
checksum shows every row arrived unchanged, which a row count alone can't.

## On Gregale

On Gregale (we run it), [managed
Postgres](/articles/managed-postgres-pricing-compared) runs PostgreSQL 15 to
18, 16 by default, and you choose the major version when you create the
database: `gregale postgres create orders --postgres-major 17`. Create the target at
the source's major version or newer, and the restore goes in the supported
direction. To take data out, run `pg_dump` inside your app with `gregale app
exec`, as in [how to leave Gregale with your
data](/articles/leave-gregale-export-data); the app's image needs a
`pg_dump` at the database's major version or newer.

Related: [restore a single table with
pg_restore](/articles/pg-restore-single-table), [Heroku Postgres 15
end-of-life migration](/articles/heroku-postgres-15-eol-migration-guide) and
[RDS Proxy vs PgBouncer](/articles/rds-proxy-vs-pgbouncer).

Sources: measurements with Homebrew PostgreSQL 16.15 and 17.12 on one
machine, 20 December 2026; the [pg_dump
docs](https://www.postgresql.org/docs/17/app-pgdump.html) and [pg_restore
docs](https://www.postgresql.org/docs/17/app-pgrestore.html).
