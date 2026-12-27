**A backup only counts once you have restored it and found the right rows
inside.** A restore drill does that on a copy: it goes back to a moment you
choose, checks the data and deletes the copy. On Gregale (we run it) this is one
command for a managed Postgres database, on Hobby and above. Ours had checked the
restored rows after 38 seconds and was finished in 65.

| Drill                                      | Result               |
| ------------------------------------------ | -------------------- |
| Copy starts and answers a query            | Passed in 35 s       |
| A row from before the restore point exists | Passed in 38 s       |
| A row from after it doesn't                | Passed, same drill   |
| A table that doesn't exist                 | Failed, as it should |
| A table with strict access rules           | Failed; see below    |

## Check rows, not just a connection

A copy that starts proves little. It could be empty, or from the wrong day. The
strongest simple check uses two rows: one written just before the restore
point, which must be there, and one written just after, which must not.

Save this as `checks.json`:

```json
[
  {
    "name": "earlier-invoice",
    "kind": "row_exists",
    "table": "public.invoices",
    "key_column": "id",
    "key_value": "1001"
  },
  {
    "name": "later-invoice",
    "kind": "row_absent",
    "table": "public.invoices",
    "key_column": "id",
    "key_value": "1002"
  }
]
```

Then run the drill:

```sh
gregale postgres drill run shop-db \
  --point-in-time 2026-12-22T15:13:25Z \
  --checks ./checks.json --wait
```

The command exits with 0 only when every check passed and the copy is gone. Your
live database and your apps aren't touched. A file can hold four checks. If you
only want to know that a table can be read, use
`--expect-table public.invoices`.

## Do it on a schedule, and fail the build if it's old

Backups break quietly: a changed setting, a new database version, a move to
another provider. So run the drill again and again:

```sh
gregale postgres drill schedule set shop-db --every 24h \
  --expect-table public.invoices
```

Row checks work here too. Use rows that never change, because the schedule
picks a recent moment itself.

Then let CI ask how long ago the last one passed:

```sh
gregale postgres drill check shop-db --max-age 7d
```

It exits with 1 if the last pass is older than a week, if a newer drill failed,
or if none was ever run. Put it in the job that deploys to production.

Every day is fine for a small database, and once a week is enough for most
teams. Run one by hand after you change the Postgres version or your backup
settings.

## A drill can fail for a boring reason

Our first drill failed. The backup was fine. We had asked it to read a table
that belongs to an API and has row-level security, and the drill signs in as a
separate read-only user. That user most likely isn't allowed to read the table.
The result only says `restore_drill_sql_check_failed`, so check access before
you suspect the backup. A plain table in the `public` schema worked at once.

That is still worth knowing on a quiet afternoon. During an outage, you would
have been guessing whether the backup or the check was wrong.

## What a drill doesn't prove

- **How long a real recovery takes.** Moving your app to the copy, and finding
  out what was lost, takes longer than the restore. Practice that once too.
- **That files are safe.** A database backup holds the names of uploaded files,
  not the files. Back up your bucket separately.
- **That you can survive losing the provider.** The drill uses backups at the
  same provider. For that case, export a dump with `pg_dump` and keep it
  somewhere else.
- **That old data is right.** If a bug has been writing wrong values for a
  month, every backup from that month has them too.

## What we tested

We ran five checks in four drills in production on December 22, 2026, on a small
database with 502 rows in the table we checked. For the main one, we wrote
invoice 1001, noted the time, and wrote invoice 1002 a few seconds later. The
copy had the first and not the second. The live table still had both.

`drill check --max-age 7d` then exited with 0. We didn't test a schedule, or a
large database. Expect a bigger one to need more time.

## How the options compare

| Option                     | What it does                              | Good to know                                    |
| -------------------------- | ----------------------------------------- | ----------------------------------------------- |
| Gregale restore drill      | Restores, checks rows, deletes, reports   | For Gregale databases; goes back up to 7 days   |
| AWS Backup restore testing | Restores on a schedule and reports time   | You write the data check, for example in Lambda |
| Supabase                   | Daily backups; to-the-second as an add-on | Restore to a new project and check it yourself  |
| `pg_restore` in a cron job | Whatever you script                       | Works with any host; use an empty database      |

Checked on December 22, 2026.

**Choose another option when:**

- **Your database isn't on Gregale.** A nightly job that runs `pg_restore` into
  an empty Postgres and counts rows takes about 20 lines.
- **You must go back more than 7 days.** Keep your own dumps as well.

## Check it yourself

1. Write a row, wait a few seconds, note the time and write a second row.
2. Run a drill for that time with both rows in `checks.json`. It should pass.
3. Swap the two IDs and run it again. It should fail. Now you know the check
   works.
4. Set a schedule, and add `drill check` to your deploy job.

## Sources

Gregale facts come from the run above and the
[restore drill guide](/docs/postgres-restore-drills). Others, checked December
22, 2026:
[AWS Backup restore testing](https://docs.aws.amazon.com/aws-backup/latest/devguide/restore-testing.html),
[Supabase backups](https://supabase.com/docs/guides/platform/backups).

## Related

- [Tested backups on Gregale](/features/tested-backups)
- [Undo a bad DELETE with a point-in-time restore](/articles/undo-bad-delete-postgres-point-in-time-restore)
- [Restore one table with pg_restore](/articles/pg-restore-single-table)
- [Test a migration on a copy of your data](/articles/test-migration-postgres-branch-ttl)
- [Recover a deleted Postgres database](/articles/recover-deleted-postgres-database)
