**`jsonb_path_ops` is a GIN operator class for `jsonb` that builds a
smaller, faster index than the default `jsonb_ops`, but supports fewer
operators: containment (`@>`) and JSON path matches (`@?`, `@@`), not the
key-exists operators (`?`, `?|`, `?&`).** Use it when your queries filter
with `@>`. Keep the default when you test whether a key exists. Neither one
helps `attrs->>'color' = 'red'`; that query needs a B-tree index on the
expression.

```sql
-- containment queries only: smaller and faster
CREATE INDEX products_attrs_path_idx ON products USING gin (attrs jsonb_path_ops);

-- you also query key existence with ?
CREATE INDEX products_attrs_idx ON products USING gin (attrs);

-- equality on one extracted field
CREATE INDEX products_color_idx ON products ((attrs->>'color'));
```

## What we saw

400,000 products with a `jsonb` column of attributes (brand, color, tags,
sku, sometimes a `discontinued` key), 68 MB of table, on PostgreSQL 16.15
on 19 December 2026. We built each GIN index on its own and ran the same
queries:

| Measure                                                   | `jsonb_ops` (default)       | `jsonb_path_ops`            |
| --------------------------------------------------------- | --------------------------- | --------------------------- |
| Build time                                                | 3.3 s                       | 1.6 s                       |
| Index size                                                | 36 MB                       | 28 MB                       |
| Insert 50,000 more rows (3 runs)                          | 728 / 590 / 681 ms          | 305 / 233 / 282 ms          |
| `attrs @> '{"brand":"acme","color":"red"}'` (11,428 rows) | Bitmap Index Scan, ~17.9 ms | Bitmap Index Scan, ~18.4 ms |
| `attrs @> '{"sku":"…"}'` (one row)                        | 0.192 ms                    | 0.052 ms                    |
| `attrs ? 'discontinued'`                                  | Index used, 17.9 ms         | Parallel Seq Scan           |
| `attrs @? '$.tags[*] ? (@ == "t7")'`                      | Index used, 24.9 ms         | Index used, 33.6 ms         |
| `attrs->>'color' = 'red'`                                 | Seq Scan                    | Seq Scan                    |

`jsonb_path_ops` built in half the time, came out 22% smaller and made
inserts more than twice as fast, which matters on a write-heavy table. On
a broad `@>` match the two were within a millisecond of each other; on a
one-row lookup `jsonb_path_ops` was almost four times faster. On `?` it couldn't help at all, and the planner
fell back to scanning the table.

The last row catches people out. `->>` extracts a text value, and no GIN
operator class indexes that. A B-tree expression index on
`(attrs->>'color')` turned the same query into an index scan, 18.4 ms. Or
rewrite the query as containment, `attrs @> '{"color":"red"}'`, which
either GIN index can serve.

## Why the difference

`jsonb_ops` adds a separate index entry for every key and every value.
`jsonb_path_ops` adds one entry per value, a hash of the value and the
path of keys leading to it. Fewer, more specific entries make it smaller
and faster for `@>`. But the index no longer has entries for keys on their
own, so it can't answer "does this key exist?".

The PostgreSQL docs note the flip side: a `jsonb_path_ops` search for a
structure with no values, such as `{"a": {}}`, has to scan the whole
index, because no value hashes to look up.

## Common mistakes

### 1. Querying with ->> and indexing with GIN

`WHERE attrs->>'status' = 'active'` can't use a GIN index on `attrs`. Use
`attrs @> '{"status":"active"}'`, or add a B-tree index on
`(attrs->>'status')` if that one field is filtered on all the time.

### 2. Using jsonb_path_ops for key-existence queries

If any hot query uses `?`, `?|` or `?&`, a `jsonb_path_ops` index won't
serve it. Check the plan with `EXPLAIN` after switching.

### 3. Indexing the whole document for one field

When every query filters on the same one or two fields, a B-tree index on
those expressions is smaller still and supports ranges and sorting, which
GIN doesn't.

### 4. Building the index with writes blocked

A plain `CREATE INDEX` blocks writes to the table while it builds. On a
live table use `CREATE INDEX CONCURRENTLY`, outside a transaction block.

## Choose an index

Checked 19 December 2026, against PostgreSQL's GIN and JSON docs:

| Your queries                                  | Index                                   |
| --------------------------------------------- | --------------------------------------- |
| `@>` containment only                         | GIN with `jsonb_path_ops`               |
| `@>` and `?` / `?                             | `/`?&`                                  | GIN with the default `jsonb_ops` |
| `@?` and `@@` JSON path                       | Either GIN class                        |
| `->>` equality or ranges on one or two fields | B-tree on the expression                |
| Full-text search inside a JSON value          | GIN on `to_tsvector(...)` of that value |

## On Gregale

On a managed database, an index counts toward your plan's pooled storage
the same as table data: 1 GiB on Hobby, 5 GiB on Pro and 20 GiB on Scale.
A smaller index leaves more of it for data. See
[usage and limits](/docs/postgres-usage-limits).

To compare both operator classes on your real data before changing
production, build them on a [branch](/docs/postgres-branches), then put the
index you pick in a migration your release command runs:

```sh
gregale postgres branch orders gin-test --ttl 1d
```

The release command gets the `migration` login, which
[connects directly](/docs/postgres-migrations), so
`CREATE INDEX CONCURRENTLY` and session settings work there.

Related: [table bloat](/articles/postgres-table-bloat),
[test a migration on a Postgres branch](/articles/test-migration-postgres-branch-ttl),
[slow first query after idle](/articles/postgres-slow-first-query-after-idle),
[pgvector IVFFlat vs HNSW](/articles/pgvector-ivfflat-vs-hnsw)
and [rename a column during a rolling deploy](/articles/rename-postgres-column-rolling-deploy).

Sources: PostgreSQL's [JSON types and indexing](https://www.postgresql.org/docs/current/datatype-json.html#JSON-INDEXING),
[GIN indexes and their built-in operator classes](https://www.postgresql.org/docs/current/gin.html)
and [indexes on expressions](https://www.postgresql.org/docs/current/indexes-expressional.html)
docs, checked 19 December 2026. Sizes, timings and plans reproduced locally
with PostgreSQL 16.15.
