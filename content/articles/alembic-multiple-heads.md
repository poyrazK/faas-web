**Alembic's `Multiple head revisions are present` error means two migration
files both claim the same parent revision, so Alembic's history has forked
and `upgrade head` doesn't know which branch to follow.** It usually happens
when two branches of the code each added a migration and were merged. Fix it
by creating a merge revision that has both heads as parents, with
`alembic merge heads`, and committing it.

```bash
alembic heads                         # lists every head
alembic merge -m "merge coupon and shipping" heads
alembic heads                         # one head again
```

## What we saw

We reproduced the fork with Alembic 1.20.1 on 19 December 2026. Revision
`a1` created an `orders` table. Two branches then each added a column, `b2`
(`coupon`) and `c3` (`shipped_at`), both with `down_revision = "a1"`:

```text
$ alembic heads
b2 (head)
c3 (head)

$ alembic upgrade head
FAILED: Multiple head revisions are present for given argument 'head'; please
specify a specific target revision, '<branchname>@head' to narrow to a specific
head, or 'heads' for all heads
```

Creating the next migration failed the same way:

```text
$ alembic revision -m next
FAILED: Multiple heads are present; please specify the head revision on which
the new revision should be based, or perform a merge.
```

`alembic merge -m "merge coupon and shipping" b2 c3` wrote a new revision,
`cb90777395bd_merge_coupon_and_shipping.py`, whose `down_revision` is the
tuple `("b2", "c3")`. After that, `alembic heads` showed one head,
`cb90777395bd (head)`, and both kinds of database upgraded cleanly:

| Database started at                 | Ran                                 | Ended with columns       |
| ----------------------------------- | ----------------------------------- | ------------------------ |
| `a1`, an older copy                 | `b2` and `c3`, then the merge point | `id, shipped_at, coupon` |
| `b2`, already had the coupon branch | `c3`, then the merge point          | `id, coupon, shipped_at` |

The schema is the same either way, but the column order differs, which
matters only if code depends on `SELECT *` order.

## Common causes

### 1. Two branches each added a migration

Each `alembic revision` sets `down_revision` to the head it saw. Two
developers working from the same `main` both get the same parent. Git merges
the two files without a conflict because they are different files, so
nothing warns you until a migration command runs.

### 2. A rebase or cherry-pick kept an old parent

Moving a migration onto newer code doesn't update its `down_revision`. If
another migration landed in between, the moved file still points at the
older revision and forks the history.

### 3. A migration file was copied

Duplicating a migration file to start a new one copies its `down_revision`
too. Alembic sees two children of the same parent.

## Don't use upgrade heads as the fix

`alembic upgrade heads` (plural) applies every branch and succeeds, but the
history stays forked. The next `alembic revision` and every
`alembic upgrade head` keep failing until someone merges. Use `heads` for a
deliberate multi-branch setup, not to silence this error.

If the two migrations touch the same table in conflicting ways, a merge
revision isn't enough. Then edit one migration's `down_revision` to point at
the other, so they run in a defined order, but only if neither has reached a
shared database yet.

## Catch it before deploy

Add a check to CI that fails when there's more than one head:

```bash
test "$(alembic heads | wc -l)" -eq 1
```

Other migration tools handle parallel branches differently. Checked 19
December 2026:

| Tool    | How migrations are ordered                                          | What happens with parallel branches                                              |
| ------- | ------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Alembic | Each revision points at its parent with `down_revision`             | Two children of one parent make two heads; `alembic merge` joins them            |
| Django  | Each migration lists the migrations it depends on in `dependencies` | Two leaf migrations conflict; `makemigrations --merge` creates a merge migration |
| Rails   | Each file starts with a UTC timestamp                               | No parent pointers, so no fork; pending migrations run in timestamp order        |

## On Gregale

Gregale runs Alembic as a [release command](/docs/postgres-migrations): once
per deploy, after the build and before the new version serves, using a
`migration` credential that only the release task receives. In a Procfile:

```text
web: uvicorn main:app --host 0.0.0.0 --port $PORT
release: alembic upgrade head
```

```sh
gregale postgres attach orders my-api --access migration --env MIGRATION_DATABASE_URL
```

If the history has two heads, `alembic upgrade head` fails as shown above, so
the release command fails, the deploy fails, and the previous version keeps
serving. See why with:

```sh
gregale postgres doctor orders --app my-api
```

Merge the heads, commit the merge revision and deploy again. To check
migrations against a copy of production data first, run them on a
[branch](/docs/postgres-branches). The [FastAPI guide](/docs/deploy-fastapi)
shows the full setup.

Related: [Error loading ASGI app](/articles/error-loading-asgi-app),
[test a migration on a Postgres branch](/articles/test-migration-postgres-branch-ttl),
[Postgres CREATE INDEX CONCURRENTLY](/articles/postgres-create-index-concurrently) and
[separate migration and app roles](/articles/postgres-separate-migration-role-vs-app-role).

Sources: Alembic's [working with branches](https://alembic.sqlalchemy.org/en/latest/branches.html),
Django's [migrations](https://docs.djangoproject.com/en/5.2/topics/migrations/) and
[django-admin](https://docs.djangoproject.com/en/5.2/ref/django-admin/) docs, and
Rails's [migrations guide](https://guides.rubyonrails.org/active_record_migrations.html),
checked 19 December 2026. Errors reproduced locally with Alembic 1.20.1 and
SQLAlchemy 2.1.10.
