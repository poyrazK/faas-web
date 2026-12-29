**Most managed Postgres hosts now run a recent pgvector. Before you pick
one for production vector search, check three things the price page
doesn't show. First, whether the HNSW graph fits in the memory you can give
`maintenance_work_mem`. Second, how long a restore takes, because a
logical restore rebuilds every vector index. Third, whether your embedding
width can be indexed at all. In our test the same 20,000-row index built in
9 seconds with 512 MB of build memory and in 35 seconds with the 64 MB
default.**

```sql
CREATE EXTENSION IF NOT EXISTS vector;
-- Give this session enough build memory for the graph
SET maintenance_work_mem = '512MB';
CREATE INDEX ON docs USING hnsw (embedding vector_cosine_ops);
```

## What we saw

pgvector 0.8.0 on PostgreSQL 16.15, on one machine, 20 December 2026. The
table held 20,000 rows of 1,536-dimension embeddings, the width of
`text-embedding-3-small`, drawn from 200 clusters. The table took 160 MB.

| `maintenance_work_mem` | HNSW build time | Index size | Notice                                                                  |
| ---------------------- | --------------- | ---------- | ----------------------------------------------------------------------- |
| 64 MB (the default)    | 34.9 s          | 156 MB     | `hnsw graph no longer fits into maintenance_work_mem after 9753 tuples` |
| 512 MB                 | 9.0 s           | 156 MB     | None                                                                    |

The index came out the same size either way: about 7.8 KB per row, a little
more than the 6 KB vector itself. With too little memory, PostgreSQL warns
once and then builds about four times slower.

### What that means at a million rows

These are calculations from the rows above, not measurements. One million
rows of the same width need an index of about 7.8 GB. Building it in memory
needs `maintenance_work_mem` near that size. Neon's pgvector guide says to
keep `maintenance_work_mem` under 50–60% of the compute's RAM, so a fast
build needs roughly 16 GB of RAM while it runs. A restore from `pg_dump`
ships the rows but not the index, so it runs that build again before the
database can answer vector queries at speed.

## Why hosts differ for vector search

### 1. Build memory is set per session, but RAM isn't

`maintenance_work_mem` is a session setting on every host we checked, so
you can raise it before `CREATE INDEX`. What you can't raise is the
instance's RAM. Set it past the memory the instance has free and the build
competes with your queries and the cache for the same RAM.

### 2. Embedding width has a hard limit

pgvector indexes `vector` columns up to 2,000 dimensions. A 3,072-dimension
`text-embedding-3-large` column can't take an HNSW index as `vector`. Store
or index it as `halfvec`, which goes up to 4,000 dimensions and halves the
size.

### 3. Scale to zero empties the cache

A database that suspends when idle starts again with a cold cache. The
first queries after a wake read index pages from disk, so measure the first
query after a pause, not only the warm ones.

## Test a host before you commit

Run the same check on each candidate with your own embedding width and a
slice of real rows:

```sql
\timing on
SET client_min_messages = notice;
SET maintenance_work_mem = '512MB';
CREATE INDEX ON docs USING hnsw (embedding vector_cosine_ops);
SELECT pg_size_pretty(pg_relation_size('docs_embedding_idx'));
```

Watch for the `no longer fits` notice, note the build time, and multiply
the index size by your expected row count. Then leave the database idle
past its suspend timeout and time the first vector query after it wakes.

## Hosts compared

Checked 20 December 2026, against [Neon's extension
list](https://neon.com/docs/extensions/pg-extensions), [Neon's pgvector
guide](https://neon.com/docs/extensions/pgvector), [Neon scale to
zero](https://neon.com/docs/introduction/scale-to-zero), [Amazon RDS
extension versions](https://docs.aws.amazon.com/AmazonRDS/latest/PostgreSQLReleaseNotes/postgresql-extensions.html)
and [Cloud SQL extensions](https://cloud.google.com/sql/docs/postgres/extensions):

| Host                      | pgvector version                  | Suspends when idle              | What sets your build memory          |
| ------------------------- | --------------------------------- | ------------------------------- | ------------------------------------ |
| Neon                      | 0.8.7 on every Postgres version   | Yes, after 5 minutes by default | Compute size; default scales with it |
| Amazon RDS for PostgreSQL | 0.8.0 to 0.8.6, by minor version  | No                              | Instance class                       |
| Google Cloud SQL          | 0.8.7 on PostgreSQL 13 and later  | No                              | Machine type                         |
| Gregale (we run it)       | 0.8.7 on PostgreSQL 16, 17 and 18 | Yes, after 2 minutes by default | Compute class                        |

RDS and Cloud SQL win when the database is busy around the clock and you
want a fixed instance with the RAM for a large index. Neon and Gregale fit
vector search that is idle most of the day, such as an internal RAG tool,
where paying for compute only while it runs matters more than a warm cache.

## On Gregale

Enable pgvector on a managed database with
`gregale postgres extensions enable <database> vector`. A [Data API
search](/docs/data-api-vector-search) adds an `embedding` column, an HNSW
index for cosine distance and a `match_*` function that runs under row-level
security, and it can compute embeddings for you. Hobby, Pro and Scale
include managed PostgreSQL, and compute suspends after 2 minutes idle by
default; see the [plans table](/docs/postgres#plans). Gregale doesn't
publish RAM per compute class, so test your index build on the class you
plan to use.

Related: [search by meaning, tested on 60 help articles](/features/vector-search),
[pgvector vs Pinecone](/articles/pgvector-vs-pinecone),
[pgvector IVFFlat vs HNSW](/articles/pgvector-ivfflat-vs-hnsw),
[changing the embedding model](/articles/embedding-models-for-rag-switch),
[GIN jsonb_path_ops vs jsonb_ops](/articles/postgres-gin-jsonb-path-ops),
[scale-to-zero pricing compared](/articles/which-hosting-platforms-scale-to-zero#three-monthly-bills-worked-out)
and [restoring a single table with pg_restore](/articles/pg-restore-single-table).

Sources: the host pages linked above and the [pgvector
README](https://github.com/pgvector/pgvector), checked 20 December 2026.
Results reproduced locally with pgvector 0.8.0 and PostgreSQL 16.15.
