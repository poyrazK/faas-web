**Moving MongoDB documents to Postgres, a JSONB column takes every document
as it is, while relational tables make you decide what to do with documents
that don't fit. In our test on 100,000 exported orders, a strict table
schema would have rejected 11,546 of them: dead customer references, item
quantities stored as strings, and prices stored as floats. JSONB loaded all
of them and answered an indexed SKU lookup as fast as a B-tree, but a
monthly revenue report ran 2.7 times slower and a one-field update wrote
about six times more WAL.**

```sql
-- mongoexport writes one Extended JSON document per line
CREATE TABLE raw_orders (doc jsonb NOT NULL);
\copy raw_orders (doc) FROM 'orders.json'

-- Option A: keep documents, index them
CREATE TABLE orders_doc (id text PRIMARY KEY, doc jsonb NOT NULL);
INSERT INTO orders_doc SELECT doc->'_id'->>'$oid', doc FROM raw_orders;
CREATE INDEX ON orders_doc USING gin (doc jsonb_path_ops);

-- Option B: tables, unwrapping Extended JSON as you go
INSERT INTO order_items (order_id, line, sku, qty, price)
SELECT r.doc->'_id'->>'$oid', i.ord, i.e->>'sku', (i.e->>'qty')::int,
       round(coalesce(i.e->'price'->>'$numberDecimal', i.e->>'price')::numeric, 2)
FROM raw_orders r, jsonb_array_elements(r.doc->'items') WITH ORDINALITY i(e, ord);
```

`\copy` reads text format, where a backslash is an escape. If your
documents contain backslashes, load them with `format csv` and a quote and
delimiter character that never appears in the data.

## What we saw

PostgreSQL 17.12 on one machine, 20 December 2026. 100,000 orders and 4,900
customers in mongoexport's default relaxed Extended JSON, each order with 1
to 4 items. The data had the drift a long-lived collection collects:
customers deleted after ordering, some quantities saved as strings, some
prices saved as floats instead of decimals, missing shipping addresses and
an occasional extra field.

| Check                                | JSONB column + GIN                 | Tables + B-tree          |
| ------------------------------------ | ---------------------------------- | ------------------------ |
| Orders accepted by a strict load     | 100,000                            | 88,454                   |
| Size with indexes                    | 82 MB (GIN 19 MB)                  | 64 MB (SKU index 1.8 MB) |
| Orders containing one SKU (120 rows) | 0.235 ms                           | 0.273 ms                 |
| Revenue by month                     | 297 ms                             | 112 ms                   |
| Orders by city and status            | 7.8 ms, through the same GIN index | Needs its own index      |
| WAL for changing one item's quantity | 1,008–1,024 bytes                  | 176 bytes                |
| Revenue total                        | 37,886,841.487                     | 37,886,834.12            |

The tables kept every order in the end. We loaded them tolerantly: string
quantities cast to integers, 2,458 float prices rounded to cents, and 2,124
orders whose customer no longer existed loaded with a NULL customer and the
old ID kept in `legacy_customer_id`. The two revenue totals differ by those
rounded prices.

## Why the two shapes behave differently

### Tables force decisions that JSONB postpones

The 11,546 rejected orders broke three rules a table enforces: 2,124 pointed
at deleted customers, 7,354 had a quantity stored as a string, and 2,432 had
a float price. MongoDB stored them because nothing checked. JSONB stores
them too, so every query that sums prices or casts quantities has to handle
both forms, forever. Tables make you decide once, at load time.

### Containment queries suit GIN; aggregates suit columns

`doc @> '{"items": [{"sku": "SKU-0042"}]}'` used the `jsonb_path_ops` index
and matched the B-tree's speed, and the same index answered a city and
status filter with no extra index. Summing prices by month had to expand
every items array with `jsonb_array_elements` and cast each price, which
took 297 ms against 112 ms for a join on typed columns.

### JSONB rewrites the whole document on update

Postgres stores a JSONB value as one unit. Changing one item's quantity in a
456-byte order wrote about 1,000 bytes of WAL, against 176 bytes for
updating one `order_items` row. Documents that grow or update often pay
that on every write, and on every replica.

## Mongo types in an export

Checked 20 December 2026, against the [MongoDB Extended JSON
reference](https://www.mongodb.com/docs/manual/reference/mongodb-extended-json/)
and the [mongoexport
documentation](https://www.mongodb.com/docs/database-tools/mongoexport/),
which writes relaxed mode by default:

| BSON type         | In a relaxed export           | Postgres column                       |
| ----------------- | ----------------------------- | ------------------------------------- |
| ObjectId          | `{"$oid": "65a1..."}`         | `text`, or keep the time in a column  |
| Date              | `{"$date": "2026-01-01T…Z"}`  | `timestamptz`                         |
| Decimal128        | `{"$numberDecimal": "10.99"}` | `numeric`                             |
| Double            | `10.5`                        | `numeric` after rounding, or `float8` |
| Int32, Int64      | `10`                          | `integer`, `bigint`                   |
| Embedded document | An object                     | Columns, or `jsonb`                   |
| Array             | An array                      | A child table, or `jsonb`             |

## Verify it

Count what a strict schema would reject before choosing:

```sql
SELECT count(*) FROM raw_orders r, jsonb_array_elements(r.doc->'items') i
WHERE jsonb_typeof(i->'qty') <> 'number';
```

Then run your three most common queries and your largest report against
both shapes, with `EXPLAIN (ANALYZE, BUFFERS)`.

## On Gregale

Gregale (we run it) doesn't host MongoDB, and it rejects `mongo` base images
because apps there keep no local state. Its managed
[Postgres](/articles/managed-postgres-pricing-compared) handles both shapes
above: JSONB with GIN indexes or plain tables, and a [branch with a
time-to-live](/articles/test-migration-postgres-branch-ttl) lets you try both
on a copy before you choose. Our [jsonb_path_ops
guide](/articles/postgres-gin-jsonb-path-ops) covers which queries that
index can answer.

Related: [MySQL to Postgres with pgloader](/articles/mysql-to-postgres-pgloader-migration),
[SQLite to Postgres with pgloader](/articles/sqlite-to-postgres-pgloader-migration) and
[Neon alternatives](/articles/neon-alternatives).

Sources: measurements with PostgreSQL 17.12 on one machine, 20 December
2026, on generated mongoexport-style data; the MongoDB documentation linked
above.
