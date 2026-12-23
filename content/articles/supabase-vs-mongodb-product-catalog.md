**For a product catalog whose attributes differ by category and keep
changing, Postgres with a JSONB column, as on Supabase, handles the same
work a MongoDB collection does: flexible attributes, an index over all of
them, and new fields without a migration. In our Postgres test on 200,000
products, a filtered search over JSON attributes took 6.1 ms with one GIN
index, and 2.6 ms once the two most-filtered attributes became columns.
MongoDB wins when documents are the whole model and you want its query
language and scaling; Postgres wins when the catalog sits next to orders,
stock and prices that need joins and constraints.**

```sql
CREATE TABLE products (
  id       bigserial PRIMARY KEY,
  category text NOT NULL,
  name     text NOT NULL,
  price    numeric(10,2) NOT NULL,
  attrs    jsonb NOT NULL          -- {"color": "silver", "ram_gb": 32, ...}
);
CREATE INDEX ON products USING gin (attrs jsonb_path_ops);

SELECT id, name, price FROM products
WHERE category = 'laptop'
  AND attrs @> '{"color": "silver"}'
  AND (attrs->>'ram_gb')::int >= 32
  AND price < 1500;
```

## What we saw

PostgreSQL 17.12 on one machine, 20 December 2026: 200,000 products in 5
categories of 40,000, each category with its own attributes. The search
asked for silver laptops with at least 32 GB of RAM under $1,500, which
matched 4,938 products. We compared a JSONB-only table with a hybrid that
moved `color` and `ram_gb` into columns and kept the rest in JSONB.

| Check                                    | JSONB only               | Hybrid: hot attributes as columns     |
| ---------------------------------------- | ------------------------ | ------------------------------------- |
| Filtered search, GIN index only          | 6.1 ms                   | —                                     |
| Plus a partial index on RAM for laptops  | 5.0 ms (index 288 kB)    | —                                     |
| Composite B-tree on category, color, RAM | —                        | 2.6 ms (index 1,424 kB)               |
| GIN index on attributes                  | 880 kB                   | —                                     |
| Table size                               | 23 MB                    | 20 MB                                 |
| WAL for one price update                 | 184 bytes                | 176 bytes                             |
| New attribute for 40,000 lamps           | 23 MB of WAL to backfill | `ADD COLUMN` in 0.478 ms, no backfill |

We didn't run MongoDB; its column in the comparison below comes from its
documentation.

## Why the two models behave alike

### Both index attributes they don't know in advance

MongoDB's wildcard index (`{"$**": 1}`) covers arbitrary or unknown fields.
Postgres's GIN index with `jsonb_path_ops` covers containment queries on any
key in the JSONB column. In both, you add a new attribute by writing it on
new products; no migration runs.

### Hot attributes pay off as real fields

Most catalog traffic filters on a few attributes. Promoting `color` and
`ram_gb` to columns with one B-tree halved our search time, at the cost of a
schema change when the hot set changes. MongoDB's equivalent is a compound
index on those fields.

### Backfills cost the same in either

Giving 40,000 existing lamps an `energy_label` meant rewriting each row's
JSONB, 23 MB of WAL. A nullable column added in under a millisecond because
Postgres only changes the catalog. A MongoDB `updateMany` that sets the
field on every lamp rewrites those documents too.

### Prices change often; attributes don't

Price lives in a column in both our tables, so an update writes under 200
bytes of WAL. Keep fast-changing values such as price and stock out of the
JSON document in either database.

## Side by side

Checked 20 December 2026, against [MongoDB Atlas
pricing](https://www.mongodb.com/pricing), MongoDB's [wildcard index
documentation](https://www.mongodb.com/docs/manual/core/indexes/index-types/index-wildcard/),
[Supabase pricing](https://supabase.com/pricing) and its [compute
rates](https://supabase.com/docs/guides/platform/manage-your-usage/compute):

| Question                      | Supabase (Postgres + JSONB)              | MongoDB Atlas                                |
| ----------------------------- | ---------------------------------------- | -------------------------------------------- |
| Flexible attributes           | JSONB column                             | Documents                                    |
| Index over unknown attributes | GIN, `jsonb_path_ops`                    | Wildcard index                               |
| Joins to orders and stock     | SQL joins, foreign keys                  | `$lookup`, or embed                          |
| Smallest production price     | Pro $25 a month; $10 credit covers Micro | Dedicated from $0.08 an hour, $56.94 a month |

MongoDB is the better fit when the catalog is a self-contained document
store, read by key or by document queries, and your team already works in
its query language. Postgres is the better fit when a product row joins to
orders, inventory and prices, and you want one transaction across them.

## Verify it

Load a sample of your catalog both ways and run your five most common
filters with `EXPLAIN (ANALYZE, BUFFERS)`. If one or two attributes appear in
most filters, try them as columns.

## On Gregale

On Gregale (we run it), [managed
Postgres](/articles/managed-postgres-pricing-compared) supports JSONB, GIN
indexes and the hybrid layout above, and our [jsonb_path_ops
guide](/articles/postgres-gin-jsonb-path-ops) covers which queries that index
answers. Gregale doesn't host MongoDB. Hobby at $10 a month includes one
database with 1 GiB of storage, enough for a catalog like ours.

Related: [MongoDB to Postgres: JSONB or tables](/articles/mongodb-to-postgres-jsonb-or-tables),
[PlanetScale vs Supabase for schema changes](/articles/planetscale-vs-supabase-schema-changes) and
[moving an internal tool from Airtable to Supabase](/articles/airtable-to-supabase-internal-tool).
Choosing a backend: [Supabase vs Firebase offline](/articles/supabase-vs-firebase-offline-mobile) and
[Convex vs Supabase](/articles/convex-vs-supabase-last-booking-slot).

Sources: measurements with PostgreSQL 17.12 on one machine, 20 December
2026; the MongoDB and Supabase documentation linked above.

For the search box of a catalog, see [how to add search with Postgres](/articles/add-search-to-postgres-without-elasticsearch).
