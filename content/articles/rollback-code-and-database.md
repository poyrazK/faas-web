**If a PostgreSQL migration ran in production, first check whether the old
app can still read and write against the new schema.** If it can and the data
is intact, roll back the code only. If it can't but the original values are
still present, prefer a forward fix or a rehearsed inverse migration. If the
migration deleted or irreversibly changed data, restore a copy to a point
before the damage. Do not replace the original database before you know what
happened to the writes that arrived afterward.

### Choose the recovery path

| What happened                                                          | What to do                                                                                                          | What happens to data                                             |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| New code is broken, but the old code still works with the new schema   | Roll back the release only                                                                                          | Same database and rows; the migration stays applied              |
| The schema broke old code, but the original values still exist         | Ship a compatibility fix, or run a tested inverse migration if it really is reversible                              | Keeps newer writes if verified against both deployed versions    |
| A migration removed or corrupted data and the app needs the older code | Restore a separate Postgres copy to just before the migration, verify it, and switch the code and bindings together | The copy has the earlier data; later writes stay on the original |
| Data is wrong but the current code works with the restored schema      | Restore a copy and switch the database without rolling back code                                                    | Later writes still stay on the original and need reconciliation  |

A reverse migration is not a backup. An inverse that recreates a dropped
column does not recreate its former values. A transaction that failed before
commit is different: confirm what was rolled back, including whether the
migration had any non-transactional or external side effects.

## Why rolling back the code is not enough

A pre-traffic release migration changes the schema before the new code serves. If you then roll
back only the code, the old code runs against the new schema. That can be fine when the migration is backward-compatible. Verify old reads and writes against the actual schema. It breaks when the migration
dropped or renamed a column, changed a type or rewrote data.

Gregale checks this for you. A rollback to a release older than a migration
is refused unless you acknowledge it:

```text
This rollback crosses release commands that ran after its target last served:
  v42  succeeded  started 2026-10-15T10:02:13Z
A rollback does not undo them; the target would run against their changes.
To undo database changes first, restore each database to a new one and attach it:
  gregale postgres restore 4b1e… --name orders-before-v42 --point-in-time 2026-10-15T10:02:13Z
Pass --acknowledge-releases to roll back anyway.
```

Rolling back to the release that was serving when the migration ran is not
refused: that code kept serving against the migrated schema while the new
release rolled out. If that migration itself is the problem,
`--restore-databases` undoes it too. Automatic rollbacks never go further
back than that. If undoing a failing release would put code older than a
migration back in front of users, Gregale keeps the current release serving
and tells you, so you choose between a fix and a rollback that restores the
database.

## Roll back the code and the database together

```sh
gregale rollback my-api --to v41 --restore-databases
```

Gregale names the migrations it undoes and the restore point, asks you to type
the app's name, then works in phases:

1. **Restore.** The database the app's release commands migrate is restored
   to the start of the earliest migration being undone, as a new database
   named like `orders-before-v42`.
2. **Stage and verify.** Gregale issues credentials on the copy for each of
   the app's bindings and checks them over SQL.
3. **Fence and drain.** The app stops serving; running instances stop.
4. **Switch.** The earlier release goes live and, in one transaction, the
   app's database variables point at the copy, under the same names.
5. **Resume.** The first request boots the earlier code on the restored
   database.

The app keeps serving its current release on the original database until the
copy is ready and its credentials work. Any failure before the switch, or
`gregale release rollback status my-api <id> --cancel`, puts everything back
as it was.

When the code is fine and the data is not, for example a mistaken `DELETE`
or an import that ran twice, restore the database and switch the app without
changing its code:

```sh
gregale postgres restore orders --name orders-0900 --point-in-time 2026-10-30T09:00:00Z --switch my-api
```

## Where writes go after a point-in-time restore

Suppose you restore to 10:00, the bad migration ran at 10:01, and a valid
order was written at 10:03. The restored copy does **not** have that order.
The original still does. After the switch, new writes go to the copy, so the
two histories can diverge further. Preserving the original is not the same
as recovering every order into the serving database.

Before switching, record the source and destination database identities,
restore point, and how you'll handle in-flight writes. Include workers,
webhooks and any clients that can write directly, not just the web app.
Keep the original available for read-only comparison. Identify legitimate
post-restore-point writes by stable IDs or an audit/event log, then reconcile
them idempotently and verify counts and business invariants. Do not replay
the destructive migration, duplicate external side effects, or delete the
original until reconciliation is complete.

## What we verified on Gregale

In our [PostgreSQL column rename drill](/articles/rename-postgres-column-rolling-deploy),
two FastAPI revisions accepted writes against the same managed PostgreSQL
database while traffic was split. After a **code-only** rollback, v1 still
read all **three** existing rows and accepted a fresh write. No database was
restored in that run. It shows why an additive, backward-compatible
migration can avoid a database cutover; it does not measure restore or switch
time.

For the destructive case, use the
[disposable FastAPI rollback starter](https://github.com/gregale-dev/postgres-migration-rollback-demo)
on a separate app and database. Record a marker row before the migration
and a second, legitimate write afterward. Verify the marker is in the
restored copy, the later write is still in the original, and the intended
app revision answers through the stable URL. Time recovery until the first
successful read and measure the period when the app could not serve
separately. These are instructions for a drill, not a published timing
benchmark.

## What to expect

- **Writes after the restore point stay in the original database.** They are
  not copied. The original is unchanged and no longer bound to the app, so
  you can compare it with the copy and move rows by hand.
- **A short outage.** The app is unavailable from the fence until the first
  successful request after the switch; measure that window on your workload.
- **One database per switch.** If release commands migrate more than one
  managed database, restore each with `gregale postgres restore` and roll back
  with `--acknowledge-releases`.
- **The restore point must be inside the 7-day restore window.** Otherwise
  the request is refused before anything changes.
- **An automatic switch needs room in your plan.** Both
  `rollback --restore-databases` and `restore --switch` require space for the
  copy within the database limit: 1 on Hobby, 3 on Pro, 10 on Scale.
- **If the plan is full, a plain restore can use a temporary slot.**
  `gregale postgres restore` without `--switch` creates a separate copy. For a
  manual cutover, stop writes, verify the copy and target release, attach the
  copy, and, if needed, roll back code with `--acknowledge-releases`. Verify
  reads and writes before reopening traffic. These steps are not an atomic
  switch and do not fence the app for you.
- **Check the slot deadline before attaching the copy.** Read
  `restore_slot_until` in `gregale postgres get`. If the copy is still in the
  temporary slot at expiry, Gregale removes its bindings and schedules it
  for deletion. Make room for both databases while reconciling later writes;
  don't delete the original just to free a slot before that work is done.

## Write migrations a rollback can survive

The release it replaces keeps serving while a migration runs and during the
rollout, so the old code always meets the new schema for a while. Add columns
and tables first, and remove what the old code uses only in a later release.
A rollback to the release that was serving when the migration ran then needs
nothing extra, and `--restore-databases` is for the cases that went wrong
anyway.

## How other platforms handle it

| Platform    | What a rollback restores                                                                                                        | Database recovery                                                                                                                    |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| **Gregale** | Code and config, and with `--restore-databases` the managed PostgreSQL database, in one step (needs room for one more database) | Point-in-time restore to a new database within 7 days, on Hobby, Pro and Scale                                                       |
| Heroku      | The release's slug or image and config vars; "any state stored in add-ons or externally" is not rolled back                     | Separate: reconciling add-ons after a rollback is your responsibility                                                                |
| Render      | Code only; the docs for database recovery do not cover deploy rollbacks                                                         | Point-in-time recovery for paid databases (3 days on Hobby workspaces, 7 on Pro and higher), as a new database you point services at |

On these platforms you can still get to the same place: restore the database
to a point in time, point the app at the copy, and roll back the code, by
hand and in the right order. Gregale runs those steps as one operation that
checks the copy's credentials before it switches and undoes itself if a step
fails.

Sources, checked 2026-11-25:
[Heroku releases and rollback](https://devcenter.heroku.com/articles/releases),
[Render PostgreSQL recovery and backups](https://render.com/docs/postgresql-backups).

## Pricing

Managed PostgreSQL and its 7-day restore window are on Hobby, Pro and Scale;
the Free plan has no managed PostgreSQL. A rollback that restores the database
needs room for one more database on your plan. If you're already at the
limit, check the temporary restore slot and manual cutover notes above. See
[Gregale pricing](/pricing), [Safe releases](/docs/releases) and
[Managed PostgreSQL](/docs/postgres) for every rule.

Planning a column rename? [Test that the old code survives a rolling PostgreSQL schema change](/articles/rename-postgres-column-rolling-deploy).
