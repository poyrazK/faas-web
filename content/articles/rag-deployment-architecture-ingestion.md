**Split a RAG app into two parts: one answers questions, the other prepares
documents. Never let the second change what the first is reading. Write the new
documents as a complete second generation, check it, and then change one
pointer. In our test, updating documents in place mixed old and new content in
about half of the answers during the refresh. Building a second generation and
switching mixed none, and the switch took under a millisecond.**

| How the refresh was written       | Half-updated document | Old and new documents mixed | Consistent | Rows stored |
| --------------------------------- | --------------------- | --------------------------- | ---------- | ----------- |
| Overwrite chunk by chunk          | 0.7%                  | 48.7%                       | 50.6%      | 1,200       |
| One transaction for each document | 0%                    | 49.2%                       | 50.8%      | 1,200       |
| New generation, then switch       | 0%                    | 0%                          | 100%       | 2,400       |

## What we tested

On 22 December 2026 we refreshed 300 documents of four chunks each in a local
Postgres (PGlite) with pgvector, while about 1,600 questions were asked. Every
topic appeared in two documents, a policy and its FAQ, as it often does in real
help centers. 3% of the embedding calls failed and were retried. Vectors were
synthetic, and no language model was used, so this measures which documents a
question gets, not the quality of an answer.

## Why updating in place goes wrong

### Transactions protect a document, not a topic

One transaction per document removed the half-updated ones. But the policy was
updated at the start of the run and its FAQ near the end. In between, the model
received a new refund period from one and an old one from the other, and had to
pick.

### Retries stretch the window

Each failed embedding call leaves the refresh waiting in the middle. With a
rate limit from the embedding provider, a refresh that normally takes ten
minutes can take an hour, and the mixed state lasts just as long.

### Ingestion competes with questions

Parsing PDFs uses a lot of memory and embedding uses your provider's rate
limit. In one process with the question service, a large upload slows down or
kills live answers.

## The architecture

```text
upload -> object storage -> ingest worker -> chunks (generation 8, building)
                                                    |
                                             checks pass -> switch
                                                    |
question -> question service -> chunks (generation = live) -> model -> answer
```

| Part             | Job                                        | Scale it by             |
| ---------------- | ------------------------------------------ | ----------------------- |
| Object storage   | Keep the original files                    | Nothing to do           |
| Ingest worker    | Parse, split, embed, write                 | Number of new documents |
| Postgres         | Chunks, generations, jobs                  | Size of the index       |
| Question service | Embed the question, search, call the model | Questions per second    |

The tables:

```sql
create table generations (
  id int primary key,
  state text not null default 'building'
    check (state in ('building', 'live', 'retired')),
  documents_expected int not null
);
create unique index one_live on generations (state) where state = 'live';

create table chunks (
  generation int not null references generations (id),
  document_id text not null,
  ord int not null,
  content_hash text not null,
  body text not null,
  embedding vector(1536) not null,
  primary key (generation, document_id, ord)
);
```

The question service always filters on the live generation:

```sql
select document_id, body from chunks
where generation = (select id from generations where state = 'live')
order by embedding <=> $1 limit 8;
```

The primary key makes a repeated job safe: it writes the same chunks again
with `on conflict ... do update`. And `content_hash` keeps the bill down. If a
document hasn't changed, copy its rows from the live generation instead of
embedding it again.

With an HNSW index over both generations, the filter is applied during the
search and can return too few rows. Create one partial index per generation
(`where generation = 8`), use that value in the query, or turn on
`hnsw.iterative_scan`. [pgvector vs Pinecone](/articles/pgvector-vs-pinecone)
has measurements.

## The switch

Before switching, check three things: the document count matches, no chunk is
missing an embedding, and a fixed set of questions still finds its known
documents. Then:

```sql
begin;
update generations set state = 'retired' where state = 'live';
update generations set state = 'live' where id = 8;
commit;
```

Keep the retired generation for a day. Going back is the same transaction with
the old number.

**The price is storage.** Two generations of a million 1,536-dimension vectors
need about 17 GB each with their index, so 34 GB during the overlap. Half
precision (`halfvec`) cuts that roughly in half.

## Which to pick

- **Two generations and a switch** when answers must agree with each other:
  policies, prices, product documentation.
- **In-place updates per document** when documents are independent, such as
  support tickets, or change every minute.
- **A small patch path** next to generations, for urgent corrections: update
  one document in the live generation and in the one being built.
- **No vector index** when everything fits in the prompt. Below a few hundred
  pages, a [cached prompt](/articles/anthropic-prompt-caching-pricing-break-even)
  may be simpler.

## Verify it

Change one fact in two documents. Start a refresh and ask about that fact every
second until it ends. Every answer must be fully old or fully new. Then stop the
worker halfway: questions should still get the old answer, and starting it again
should finish without duplicate chunks.

## On Gregale

On Gregale (we run it) the two parts can be two apps in one project. A
[bucket](/docs/object-storage-upload-triggers) can call the ingest app when a
file arrives, and both apps pause when idle. One ingest request may run up to 5
minutes on Pro with 1,024 MB of memory, or 15 minutes on Scale with 2,048 MB, so
handle one document per request. Managed Postgres supports pgvector, but Pro
includes 5 GiB of storage, which holds roughly 300,000 full-precision vectors in
one generation, or half as many in two. For tens of millions of chunks, use a
dedicated database host.

Related: [change your embedding model
safely](/articles/embedding-models-for-rag-switch), [pgvector vs
Pinecone](/articles/pgvector-vs-pinecone) and [RAG evaluation as a release
gate](/articles/rag-evaluation-metrics-release-gate).

Sources: our measurements; [pgvector
README](https://github.com/pgvector/pgvector).
