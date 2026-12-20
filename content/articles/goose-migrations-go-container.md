**Embed the Goose migrations in your Go binary with `//go:embed`, give it
a `migrate` subcommand, and run that subcommand once per deploy before the
new version takes traffic. The container then needs no SQL files and no
goose CLI: our static Linux binary was 11.2 MB. Watch two cases Goose
handles differently than you'd expect: a migration merged out of order
stops `migrate` with an error, while an old binary against a newer
database exits 0 without a word.**

```go
//go:embed migrations/*.sql
var embedded embed.FS

func migrate(ctx context.Context, db *sql.DB) error {
	fsys, err := fs.Sub(embedded, "migrations")
	if err != nil {
		return err
	}
	p, err := goose.NewProvider(goose.DialectPostgres, db, fsys)
	if err != nil {
		return fmt.Errorf("goose provider: %w", err)
	}
	_, err = p.Up(ctx)
	return err
}
```

```dockerfile
FROM golang:1.26 AS build
WORKDIR /src
COPY . .
RUN CGO_ENABLED=0 go build -ldflags "-s -w" -o /out/server ./cmd/server

FROM gcr.io/distroless/static
COPY --from=build /out/server /server
ENTRYPOINT ["/server"]
CMD ["serve"]
```

## What we saw

Goose v3.30.2 with pgx v5.13.0, Go 1.26.11 and PostgreSQL 16.15, on 20
December 2026. The binary had `migrate`, `status` and `serve`
subcommands. The Docker engine on our test machine wasn't responding, so
instead of building the image we copied the static binary alone into an
empty directory and ran it there.

| Test                                         | Result                                          |
| -------------------------------------------- | ----------------------------------------------- |
| `migrate` on an empty database               | Applied 00001 and 00002; "database version 2"   |
| `migrate` again                              | "database version 2"; nothing applied           |
| 00004 merged first, then a build with 00003  | Error: missing (out-of-order) migration, exit 1 |
| Build that knows 1–2 against a database at 4 | "database version 4", exit 0                    |
| Second statement of a file fails             | File rolled back; version unchanged             |
| `CREATE INDEX CONCURRENTLY`                  | Error 25001 until `-- +goose NO TRANSACTION`    |
| `migrate` as a login without `CREATE`        | `permission denied for schema public`           |

The out-of-order case comes from parallel branches. Branch B added 00004
and reached staging first; main then shipped 00003 and 00004 together:

```text
migrate: detected 1 missing (out-of-order) migration lower than database
version (4): version 3
```

`goose.WithAllowOutofOrder(true)` applied 00003 and left the database at
version 4. Decide that once per project; don't flip it during an incident.

The reverse case is quieter. A build that knew only versions 1 and 2,
pointed at a database at version 4, printed "database version 4" and
exited 0. That is what happens after a code rollback, so the old code keeps
running against the newer schema without a warning from Goose. We added a
check at `serve` start that compares the database version with the highest
embedded one and logs a warning, so the rollback shows up in the logs.

A failed file left no trace. With a typo in its second statement, the
first statement's new column wasn't created either:

```text
partial migration error (type:sql,version:5): ERROR: column "shiped_at"
does not exist (SQLSTATE 42703)
```

## Why Goose releases fail

### 1. Goose runs each file in a transaction

That makes failures clean, and it makes `CREATE INDEX CONCURRENTLY` fail
with "cannot run inside a transaction block". Put `-- +goose NO
TRANSACTION` on the first line of such a file, and keep it to that one
statement, since nothing rolls it back.

### 2. Numbering collides across branches

`goose create` names files with a timestamp by default, which makes
collisions rarer; `-s` gives sequential numbers, and `goose fix` renumbers
timestamped files in order before a release. Either way, let CI run
`status` against a copy of production before merging.

### 3. The serving login shouldn't run DDL

Our app login, with only `SELECT` and row writes, could run the start-up
version check, but `migrate` failed creating `goose_db_version`. That is
the point: migrations run with a stronger login, once.

## Goose compared

Checked 20 December 2026, against the [Goose
README](https://github.com/pressly/goose), the [golang-migrate
FAQ](https://github.com/golang-migrate/migrate/blob/master/FAQ.md) and the [Atlas apply
docs](https://atlasgo.io/versioned/apply):

| Criterion                  | Goose                         | golang-migrate             | Atlas                             |
| -------------------------- | ----------------------------- | -------------------------- | --------------------------------- |
| Migrations in the binary   | `embed.FS` with a provider    | `iofs` source driver       | CLI, or Go SDK                    |
| Go functions as migrations | Yes                           | No                         | No                                |
| Failed migration           | Rolled back, per file         | Database marked dirty      | Rolled back, per file (default)   |
| Out-of-order files         | Error, or `-allow-missing`    | Not detected (one version) | Error by default (`--exec-order`) |
| Wins when                  | Plain SQL plus Go, one binary | Many database drivers      | Schema diffing and linting        |

## On Gregale

Run `/server migrate` as the release task. Gregale runs it once per
deploy, before the new version takes traffic, with a separate
`MIGRATION_DATABASE_URL`; the app's `DATABASE_URL` can't `CREATE`, `ALTER`
or `DROP`. If the task fails, the previous version keeps serving. See
[running migrations on deploy](/docs/postgres-migrations):

```yaml
release:
  command: /server migrate
databases:
  - database: orders
    env: DATABASE_URL
  - database: orders
    env: MIGRATION_DATABASE_URL
    access: migration
```

Have `migrate` read `MIGRATION_DATABASE_URL` and `serve` read
`DATABASE_URL`. A static Go binary in a distroless image starts quickly
when a parked app wakes; see [hosting a Go API with scale to
zero](/articles/host-go-api-scale-to-zero).

Related: [CREATE INDEX CONCURRENTLY in Postgres](/articles/postgres-create-index-concurrently), [separate migration and app roles](/articles/postgres-separate-migration-role-vs-app-role), [rolling back code and the database together](/articles/rollback-code-and-database) and [Drizzle vs Prisma migrations](/articles/drizzle-vs-prisma-production-migrations).

Sources: the Goose, golang-migrate and Atlas docs linked above, checked 20
December 2026. Results reproduced locally with Goose v3.30.2, pgx v5.13.0,
Go 1.26.11 and PostgreSQL 16.15.
