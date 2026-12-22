**Use pgvector if your data is already in Postgres and you have up to a few
million vectors: one query can filter, join and respect your access rules, and
there's no second store to keep in sync. Use Pinecone when you want search as a
separate service that you don't size or tune, or when each customer's vectors
can live in their own namespace. Pinecone bills a query by the size of its
namespace, so the same million queries cost about $107 in one large namespace
and $4 split across 100 customers.**

| Question                         | pgvector                           | Pinecone                                    |
| -------------------------------- | ---------------------------------- | ------------------------------------------- |
| Filter by customer or permission | SQL `where` and row-level security | Namespaces and metadata filters             |
| New data visible in search       | When the transaction commits       | Eventually; you can check a log number      |
| Dimensions with an HNSW index    | 2,000, or 4,000 at half precision  | Set per index                               |
| Backup                           | Part of your database backup       | From the Standard plan, $50 a month minimum |
| Who sizes the server             | You or your database host          | Pinecone                                    |
| Two systems to keep in sync      | No                                 | Yes                                         |

## What we compared

On 22 December 2026 we measured filtered search in pgvector 0.8.7, on Postgres
compiled to WebAssembly (PGlite), with 20,000 synthetic vectors of 64
dimensions and 50 queries. We didn't run Pinecone, so its rows come from its
documentation and price list, and we make no claim about which is faster. For
latency, test both with your own data and region.

## The filter problem in pgvector

An HNSW index finds the nearest vectors first and applies the `where` clause
afterwards. If the filter matches few rows, almost everything is thrown away:

| Customer's share of the rows | Rows returned of 10, default | Recall | With `strict_order` | Recall |
| ---------------------------- | ---------------------------- | ------ | ------------------- | ------ |
| All rows                     | 10                           | 1.00   | 10                  | 1.00   |
| 50%                          | 10                           | 1.00   | 10                  | 1.00   |
| 5%                           | 1.8                          | 0.18   | 10                  | 0.86   |
| 0.5%                         | 0.1                          | 0.01   | 10                  | 0.90   |

We forced the index for this table. Left alone, the planner chose an exact
search for the smallest customer, which returns the right rows. The dangerous
case is in the middle, where the index looks attractive and returns two results
instead of ten, with no error. One setting fixes most of it:

```sql
set hnsw.iterative_scan = strict_order;
select id, title from documents
where customer_id = $1
order by embedding <=> $2
limit 10;
```

If a few customers hold most of the data, give each of them a partial index or
a partition.

## What Pinecone costs

On the Standard plan, 1 million vectors of 1,536 dimensions with 500 bytes of
metadata are 6.7 GB, or $2.20 a month of storage at $0.33 per GB. Loading them
once costs about $27 in writes. Then it depends on how you divide them. A query
uses 1 read unit per GB of the namespace, at least 0.25, at $16 per million:

| Queries a month | One namespace | 10 namespaces | 100 namespaces |
| --------------- | ------------- | ------------- | -------------- |
| 100,000         | $10.66        | $1.07         | $0.40          |
| 1 million       | $106.62       | $10.66        | $4.00          |
| 10 million      | $1,066        | $106.62       | $40.00         |

Standard has a $50 minimum, so many small apps pay $50. Builder is $20 flat with
10 GB, 2 million read units and 5 million write units, then it stops.

A metadata filter doesn't lower the price, because the query is billed by the
namespace, not by what the filter leaves. If each customer only searches their
own data, one namespace per customer is both safer and less expensive.

### What pgvector costs

You pay for the database's memory and disk. In our size test, 100,000 vectors
of 1,536 dimensions took 838 MB for the table and 820 MB for the HNSW index.
At half precision they took 424 MB and 410 MB. So a million vectors need about
17 GB, or 8 GB with `halfvec`. The index should fit in memory for steady speed.
With frequent questions, that means a larger database than the rest of your app
needs.

## The cost of two stores

With Pinecone, every change to a document is two writes to two systems, and one
can fail. You need:

- an outbox table, written in the same transaction as the document;
- a worker that sends changes and retries them, with the document's version in
  the record ID or metadata;
- a nightly comparison of IDs in both stores;
- a rule for deleted documents, checked in Postgres before an answer uses them.

That last rule matters for access. If a user lost access to a document a second
ago, the vector store may still return it. With pgvector, the same transaction
covers both. Plan two to four days for this work, plus one more alert.

## Restoring

Restoring Postgres to 10:00 brings back documents and vectors from the same
moment. With two stores, you restore Postgres to 10:00 and Pinecone to its last
backup, then repair the difference. If you can rebuild all vectors from the
documents, you may skip the vector backup: embedding 400 million tokens with
`text-embedding-3-small` costs $8.

## Which to pick

- **pgvector** for most apps with fewer than a few million vectors, and when
  permissions live in Postgres.
- **Pinecone** for many separate customers with uneven traffic, for a team that
  doesn't want to tune an index, or when vector load would disturb the main
  database.
- **A separate Postgres for vectors** when you want to keep SQL but protect the
  main database. You then have two stores again.

## Verify it

Take 50 real questions with known answers. For your smallest, middle and largest
customers, compare the index result with an exact search (`set enable_indexscan =
off`) and count the rows returned. Then remove a user's access to a document and
search at once.

## On Gregale

Managed Postgres on Gregale (we run it) supports pgvector from the Hobby plan,
$10 a month with 1 GiB, and the [Data API](/docs/data-api-vector-search), in
beta, adds vector and hybrid search that follows your row-level security. Pro's
5 GiB fits about 300,000 vectors of 1,536 dimensions, or 600,000 at half
precision. The database sleeps when idle, so the first search after a pause is
slower. For many millions of vectors, Pinecone or a dedicated Postgres host is
the better fit, and an app on Gregale can call either.

Related: [HNSW or IVFFlat in pgvector](/articles/pgvector-ivfflat-vs-hnsw),
[hosting pgvector in production](/articles/pgvector-hosting-production) and
[separate RAG ingestion from
questions](/articles/rag-deployment-architecture-ingestion).

Sources: our measurements; [pgvector](https://github.com/pgvector/pgvector);
Pinecone [pricing](https://www.pinecone.io/pricing/), [cost
model](https://docs.pinecone.io/guides/manage-cost/understanding-cost), [data
freshness](https://docs.pinecone.io/guides/index-data/check-data-freshness) and
[backups](https://docs.pinecone.io/guides/manage-data/backups-overview).
