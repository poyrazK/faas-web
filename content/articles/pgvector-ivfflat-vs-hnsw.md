**Pick HNSW unless the index build time or size is what hurts.** On our
100,000-row test table, HNSW reached 0.97 recall at 0.5 ms per query with no
tuning, but took 4 to 5 times as long to build as IVFFlat, was 24% larger
and made each insert about 4 times slower than with IVFFlat. IVFFlat built in under 5 seconds, but
needed `ivfflat.probes` raised to 40 to match HNSW's recall, and it lost
recall when it was built before most of the data arrived.

```sql
CREATE EXTENSION IF NOT EXISTS vector;

-- HNSW: build any time, even on an empty table
SET maintenance_work_mem = '1GB';
CREATE INDEX ON items USING hnsw (embedding vector_cosine_ops);
SET hnsw.ef_search = 40;          -- default; raise for recall

-- IVFFlat: build after the data is loaded
CREATE INDEX ON items USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);
SET ivfflat.probes = 10;          -- default is 1 before pgvector 1.0
```

Use the operator class that matches your query operator: `vector_cosine_ops`
for `<=>`, `vector_l2_ops` for `<->`, `vector_ip_ops` for `<#>`. A query with a
different operator than the index can't use it and falls back to a full scan.

## What we saw

pgvector 0.8.0 on PostgreSQL 16.15, an M3 Pro laptop with 12 cores, 20
December 2026. The table had 100,000 rows of 384-dimension vectors drawn
from 1,000 clusters, cosine distance, 158 MB. Recall@10 is the share of the
true 10 nearest neighbours each query returned, averaged over 100 queries,
against an exact search (16 ms a query as a parallel sequential scan).

| Index                            | Build       | Size   | Recall@10   | p50 query |
| -------------------------------- | ----------- | ------ | ----------- | --------- |
| IVFFlat, lists 100, probes 1     | 4.7 s       | 157 MB | 0.787       | 0.6 ms    |
| IVFFlat, probes 10               |             |        | 0.900       | 3.5 ms    |
| IVFFlat, probes 20               |             |        | 0.939       | 6.0 ms    |
| IVFFlat, probes 40               |             |        | 0.977       |           |
| IVFFlat, probes 100 (every list) |             |        | 1.000       |           |
| HNSW, m 16, ef_search 10         | 20.4–22.8 s | 195 MB | 0.754       |           |
| HNSW, ef_search 40 (default)     |             |        | 0.967–0.970 | 0.5 ms    |
| HNSW, ef_search 100              |             |        | 0.981       | 0.9 ms    |
| HNSW, ef_search 400              |             |        | 0.989       |           |

Build times are with `maintenance_work_mem = 1GB` and the default 2
parallel maintenance workers. Without parallel workers the HNSW build took
46.9 s. With the default 64 MB it took 39.1 s and printed:

```text
NOTICE:  hnsw graph no longer fits into maintenance_work_mem after 28365 tuples
DETAIL:  Building will take significantly more time.
```

IVFFlat with 64 MB took 5.4 s; it needs far less memory to build.

Writes, 2,000 single-row inserts each:

| Index on the table | Per insert |
| ------------------ | ---------- |
| None               | 0.33 ms    |
| IVFFlat            | 0.42 ms    |
| HNSW               | 1.70 ms    |

## When IVFFlat goes wrong

### 1. It was built before the data arrived

IVFFlat picks its list centres from the rows that exist when you build it.
On an empty table pgvector warns you:

```text
NOTICE:  ivfflat index created with little data
DETAIL:  This will cause low recall.
```

We built it on 1% of the rows and then inserted the other 99%. At probes 10
it found 0.883 of the neighbours; after `REINDEX` it found 0.930. If the data
keeps changing shape, rebuild it on a schedule or use HNSW, which has no
training step.

### 2. Probes were left at 1

Before pgvector 1.0, `ivfflat.probes` defaults to 1, which gave us 0.787
recall. pgvector 1.0.0 (8 December 2026) changed the default to the square
root of `lists`. Set it per session or per transaction (`SET LOCAL`) to the
recall you need.

### 3. A filter removed most of the candidates

An approximate index returns its candidates first and the `WHERE` clause
filters them after. With a selective filter, a query can return fewer rows
than its `LIMIT`. pgvector 0.8 added iterative index scans
(`SET hnsw.iterative_scan = relaxed_order` or `ivfflat.iterative_scan`),
and 1.0 turns them on for HNSW by default. On older versions, raise
`ef_search` or `probes`, or index the filtered subset with a partial index.

## When HNSW goes wrong

### 1. The build doesn't fit in `maintenance_work_mem`

The notice above is the sign. Set `maintenance_work_mem` large enough for
the graph in the session that builds the index, and keep
`max_parallel_maintenance_workers` above 0.

### 2. A restore takes much longer than expected

`pg_restore` rebuilds every index with the server's settings. Restoring our
101 MB dump with the HNSW index took 51.0 s at the default 64 MB and 23.4 s
with `PGOPTIONS='-c maintenance_work_mem=1GB' pg_restore …`.

### 3. Insert-heavy tables slow down

Each insert walks and updates the graph. At 1.7 ms an insert in our test,
a bulk load is faster without the index: load, then `CREATE INDEX`.

## Which one to pick

Checked 20 December 2026:

| Situation                                    | Index                                               |
| -------------------------------------------- | --------------------------------------------------- |
| Mixed reads and writes, data keeps growing   | HNSW                                                |
| Index has to exist before the data does      | HNSW                                                |
| Large static set, build time or RAM is tight | IVFFlat, built after loading                        |
| Fewer than ~10,000 rows                      | Try none: our exact scan of 100,000 rows took 16 ms |
| You need exact results                       | None, or probes = lists                             |

Recall depends on your data. On an easier synthetic set we tried first,
IVFFlat with 1 probe scored 0.997; on a noisier one HNSW at the default
scored 0.437. Measure on your own embeddings: run 100 queries with the
index and with `SET enable_indexscan = off`, and compare the ids.

## On Gregale

Enable pgvector once per database with
`gregale postgres extensions enable shop-db vector`. With a Data API,
`gregale data-api search add api.docs --dimensions 1536` writes a migration
that adds an `embedding vector(1536)` column, an HNSW index for cosine
distance and an `api.match_docs` function that runs as the caller, so row
level security decides which rows match. Index builds run in the release
task with the migration login, so the `maintenance_work_mem` setting above
belongs at the top of that migration.

Related: [pgvector vs Pinecone](/articles/pgvector-vs-pinecone),
[refreshing RAG documents without mixed
answers](/articles/rag-deployment-architecture-ingestion),
[CREATE INDEX CONCURRENTLY](/articles/postgres-create-index-concurrently),
[restoring a single table](/articles/pg-restore-single-table),
[Postgres table bloat](/articles/postgres-table-bloat) and
[Postgres statement timeouts](/articles/postgres-statement-timeout).

Sources: the [pgvector README](https://github.com/pgvector/pgvector) and
[changelog](https://github.com/pgvector/pgvector/blob/master/CHANGELOG.md),
checked 20 December 2026. Numbers reproduced locally with pgvector 0.8.0 and
PostgreSQL 16.15.

Choosing where to run it? [pgvector hosting for production](/articles/pgvector-hosting-production) checks whether each host's memory fits the HNSW graph.
