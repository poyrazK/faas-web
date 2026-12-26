<!--
Suggested title: How to test PostgreSQL backups without touching production
Suggested slug: test-postgresql-backups-restore-drill
Suggested description: Restore a temporary PostgreSQL copy, verify that a table is readable, and make CI fail when your last restore drill is stale or unsuccessful.
Publication gate: Run the named-table drill on a disposable hosted Gregale database. Confirm missing evidence fails, a completed SQL check passes, the copy is cleaned up, and the source and any test app binding are unchanged. Keep this draft off the public article registry until then.
-->

A backup setting tells you what should happen. A restore drill tells you what you could actually recover. On Gregale, a PostgreSQL restore drill brings up a temporary copy at a chosen point in time, runs a read-only SQL check, and removes the copy. It doesn't restore over the source or move any app to the copy.

| Your question                                   | The check                                                                                                                   |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Can we restore to this time?                    | Pick a point within the confirmed recovery window and run a drill.                                                          |
| Can the copy read our orders table?             | Add `--expect-table public.orders`. A readable empty table passes, so this doesn't prove row counts or business invariants. |
| Has the current database passed a recent drill? | Run `gregale postgres drill check` in CI and use its exit status.                                                           |

## Plan the restore before starting it

Use a managed Gregale database in a region that supports point-in-time restore and managed read-only queries. Rehearse first with a disposable database seeded with a harmless table. A temporary copy of real data is still real data; only drill an authorized source and don't give the copy to another environment. A drill uses a short-lived branch slot and standard branch usage billing, with a two-hour expiry as a cleanup backstop. See the [managed PostgreSQL documentation](/docs/postgres#plan-a-restore-drill).

Set `DB_ID` to the exact database ID and `TABLE` to an existing, unquoted `schema.table` name, such as `public.orders`. Use the same account and, for an organization database, the same explicit `--org` on each command.

```bash
gregale postgres drill plan "$DB_ID" --expect-table "$TABLE" --json
```

A plan can return `ready`, `blocked`, or `unknown`. It can successfully return JSON even when it is not ready, so use the status, code, and next action, not just the command's exit status. Inspect the point and available branch capacity. If the provider can't confirm exact bounds, the plan is not proof that a given timestamp is recoverable. Don't have CI guess one.

## Run the drill and keep its receipt

Set `RECOVERY_POINT` to the reviewed RFC 3339 timestamp and `RUN_ID` to a newly generated UUID saved with the point and table. A deploy or a change to your application's database binding isn't part of this drill.

```bash
gregale postgres drill run "$DB_ID" --point-in-time "$RECOVERY_POINT" \
  --expect-table "$TABLE" --run-id "$RUN_ID" --wait --json
```

Look for `status: passed` and `step: complete`. A successful check can appear while cleanup is pending. `--wait` waits for both the check and cleanup; `cleaned_at` records confirmed cleanup. If the terminal disconnects, read the original run instead of making another copy:

```bash
gregale postgres drill status "$DB_ID" "$RUN_ID" --json
```

If you didn't receive the start response and cannot find the run, use the same UUID, database, timestamp, and table when retrying the same request. Run history can distinguish older results from runs for the current source data.

## Fail CI when the latest evidence is no longer good

Run the drill on a separate schedule using a credential with PostgreSQL management access. In the release workflow, use a read-only PostgreSQL credential to check the evidence. Choose an age that matches your recovery policy. Here, the maximum age is seven days:

```bash
gregale postgres drill check "$DB_ID" --max-age 7d --json
```

Let the command's nonzero exit fail the CI step. Don't hide it behind `|| true`, a pipeline that drops the exit code, or a non-blocking step. Fresh, successful evidence returns `restore_drill_fresh`. Missing or stale evidence and a newer failed or running attempt block the gate, even if an older drill passed recently. An API or auth error is not a passing check either. Inspect the latest attempt and fix the cause before relying on the backup.

## What a passed drill does and doesn't prove

It proves that one copy at one restore point accepted read-only SQL and, if specified, that the named table could be read. It doesn't measure how long production would take to recover, validate individual rows, or recover the newest writes after the restore point. Keep a separate [code and database rollback runbook](/articles/rollback-code-and-database). If you need an isolated environment for testing schema changes rather than backup evidence, [use a short-lived PostgreSQL branch](/articles/test-migration-postgres-branch-ttl).
