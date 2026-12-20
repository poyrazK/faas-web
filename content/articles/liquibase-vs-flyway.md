**If reviewers need to see the exact SQL a release will run before it
runs, Liquibase does that in its free edition: `updateSQL` printed the
pending change and left the database alone, and `rollback` undid the last
change. Flyway's open-source edition refused both: dry-run output and undo
need a paid edition. For apply, failure and checksum handling the two
behaved the same, so choose on the review workflow your team wants.**

```bash
# Liquibase: SQL for review, apply, undo one change
mvn liquibase:updateSQL          # writes target/liquibase/migrate.sql
mvn liquibase:update
mvn liquibase:rollback -Dliquibase.rollbackCount=1

# Flyway OSS: list pending, apply, check history
mvn flyway:info                  # shows pending versions, not their SQL
mvn flyway:migrate
mvn flyway:validate
```

## What we saw

Flyway 13.15.0 (open-source Maven plugin with the PostgreSQL module) and
Liquibase 5.0.5 (Maven plugin, formatted SQL changelog), on JDK 25, Maven
3.9.11 and PostgreSQL 16.15, on 20 December 2026. Each tool got the same
four changes: create `orders`, add a `status` column with a default, add
`total_cents` with a backfill `UPDATE`, and add `shipped_at` with a typo
in its second statement.

| Test                               | Flyway 13.15.0 OSS                                | Liquibase 5.0.5                              |
| ---------------------------------- | ------------------------------------------------- | -------------------------------------------- |
| SQL of the pending change          | "dryRunOutput is not supported by OSS"            | `updateSQL` wrote it; database unchanged     |
| Apply change 3                     | "now at version v3"                               | "ran successfully in 16ms"                   |
| Comment added to applied change 2  | Blocked: checksum mismatch                        | Blocked: `ValidationFailedException`         |
| Clear that                         | `repair`                                          | `clearCheckSums` (every changeset)           |
| Change 4 fails on statement 2      | Rolled back, no history row                       | Rolled back, no changelog row, lock released |
| Undo change 3                      | "undo is not supported by OSS Edition"            | `rollback` removed it with its rollback SQL  |
| Manual `ALTER TABLE` in production | `validate`: "Successfully validated 3 migrations" | `diff` listed the extra column               |

Liquibase's review file held the lock update, the changeset header, both
statements of change 3 and the `INSERT` into `databasechangelog` with the
checksum. It also held the host name and IP address of the machine that
wrote it, so redact it before posting it to a pull request.

Both tools stopped the next deploy after a one-line comment was added to an
already-applied file. Flyway printed:

```text
Migration checksum mismatch for migration version 2
-> Applied to database : 1021627319
-> Resolved locally    : -2128924885
Either revert the changes to the migration, or run repair to update the
schema history.
```

The failed change left both databases as they were before it: no
`shipped_at` column and no history row, because PostgreSQL ran the file in
one transaction. Flyway said so: "Changes successfully rolled back."

Drift was the other difference. After someone added a column by hand,
Flyway's `validate` passed, because it compares files with its history
table, not with the schema. Liquibase's `diff` against a reference database
listed the column.

## Why database reviews miss things

### 1. A version number isn't the SQL

`flyway:info` lists pending versions. Reviewers need the statements, and
with Flyway OSS that means reading the files in the pull request.
Liquibase can render the statements against the real changelog state.

### 2. Rollback is something you write

Liquibase's `rollback` ran the `--rollback` SQL we wrote under the
changeset. Undoing a backfill or a dropped column still needs a data plan;
neither tool can recreate lost rows.

### 3. History checks are not schema checks

Checksums catch edited files. They don't catch a hotfix applied by hand.
Run a schema diff, or rebuild a copy from migrations and compare.

## Side by side

Checked 20 December 2026, against the [Flyway
docs](https://documentation.red-gate.com/flyway) and the [Liquibase
docs](https://docs.liquibase.com/):

| Criterion                 | Flyway OSS                        | Liquibase (free)                      |
| ------------------------- | --------------------------------- | ------------------------------------- |
| Change format             | SQL files, `V2__name.sql`         | SQL, XML, YAML or JSON changelogs     |
| Preview SQL before apply  | Paid editions                     | `updateSQL`                           |
| Undo                      | Paid editions                     | `rollback` with authored rollback SQL |
| Drift against live schema | Not in OSS                        | `diff` against a reference            |
| Edited applied file       | Blocked; `repair`                 | Blocked; `clearCheckSums`             |
| Spring Boot               | Runs on startup when on classpath | Runs on startup when on classpath     |
| Wins when                 | Plain SQL files, minimal setup    | Reviewed, reversible changes          |

## On Gregale

Run either tool as the release task, not at app startup. Gregale runs it
once per deploy, before the new version takes traffic, with a
`MIGRATION_DATABASE_URL` that only the release task receives; the app's
`DATABASE_URL` can't `CREATE`, `ALTER` or `DROP`. If the task fails, the
previous version keeps serving. For Spring Boot, turn off the startup run
(`spring.flyway.enabled=false` or `spring.liquibase.enabled=false`) and
call the tool from the release command. See [running migrations on
deploy](/docs/postgres-migrations).

To review a change against real data before merging, apply it to a
[Postgres branch](/docs/postgres-branches) first, which also gives
Liquibase's `diff` a reference to compare with.

Related: [Spring Boot Flyway migrations not running](/articles/spring-boot-flyway-not-running), [testing a migration on a Postgres branch](/articles/test-migration-postgres-branch-ttl), [rolling back code and the database together](/articles/rollback-code-and-database), [where to host Spring Boot](/articles/where-to-host-spring-boot) and [Goose migrations in a Go binary](/articles/goose-migrations-go-container).

Sources: the Flyway and Liquibase docs linked above, checked 20 December 2026. Results reproduced locally with Flyway 13.15.0, Liquibase 5.0.5,
pgjdbc 42.7.15 and PostgreSQL 16.15.
