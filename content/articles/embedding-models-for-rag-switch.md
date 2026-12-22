**Changing the embedding model usually means embedding every document again.
Unless the vendor says two models share one space, their vectors can't be
compared, even with the same number of dimensions, and nothing warns you: in
our test, asking an old index with a new model found the right document 0% of
the time, with no error. Build a second
index next to the first, compare both on your own questions, switch reads with
one setting, and keep the old index until you're sure.**

| What we searched                 | Right document in the top 5 |
| -------------------------------- | --------------------------- |
| Old index, old model             | 66%                         |
| New index, new model             | 98%                         |
| **Old index, new model**         | **0%, and no error**        |
| Half re-embedded, asked with old | 38%                         |
| Half re-embedded, asked with new | 48%                         |

## What we tested

On 22 December 2026 we compared two stand-in models on 5,000 synthetic
documents and 200 questions. Both produced 128 dimensions, and we made the new
one better on purpose. No commercial model was called. So 98% against 66% says
nothing about real models. The last three rows are the point: they show what
happens while indexes and models are mixed.

## What re-embedding costs

Two million chunks of 400 tokens are 800 million tokens. At list prices on 22
December 2026:

| Model                         | Per million tokens | Embedding all chunks | Dimensions              |
| ----------------------------- | ------------------ | -------------------- | ----------------------- |
| OpenAI text-embedding-3-small | $0.02              | $16                  | 1,536, can be shortened |
| OpenAI text-embedding-3-large | $0.13              | $104                 | 3,072, can be shortened |
| Voyage voyage-4-lite          | $0.02              | $16                  | 1,024 by default        |
| Voyage voyage-4               | $0.06              | $48                  | 1,024 by default        |
| Voyage voyage-4-large         | $0.12              | $96                  | 1,024 by default        |
| Gemini gemini-embedding-2     | $0.20              | $160                 | 3,072, can be shortened |

Voyage's first 200 million tokens are free, which lowers its three rows. The
queries hardly matter: a million questions of 30 tokens cost between $0.60 and
$6.00.

There is one useful exception: Voyage says all models in its 4 series are
compatible with each other. You can move questions from voyage-4 to
voyage-4-lite, or the other way, without embedding the documents again.

So the API bill is rarely the obstacle. Rate limits, a second index and a safe
switch are the work.

### Dimensions decide the storage

In our pgvector 0.8.7 test, per 100,000 vectors:

| Column type     | Table  | HNSW index             |
| --------------- | ------ | ---------------------- |
| `vector(512)`   | 288 MB | 274 MB                 |
| `vector(1024)`  | 563 MB | 820 MB                 |
| `vector(1536)`  | 838 MB | 820 MB                 |
| `halfvec(1536)` | 424 MB | 410 MB                 |
| `halfvec(3072)` | 838 MB | 820 MB                 |
| `vector(3072)`  | —      | Refused: 2,000 at most |

Sizes jump because rows are stored in pages of 8 KB: 1,024 dimensions need as
much index space as 1,536. If a model offers 3,072 dimensions, use `halfvec` or
ask the model for fewer.

## Choose with your questions, not a leaderboard

Public benchmarks such as MTEB show which models are worth trying. OpenAI lists
62.3% for its small model and 64.6% for the large one there, for 6.5 times the
price. That gap may be larger or zero on your documents.

1. Collect 100 to 200 real questions and mark the document that answers each.
   Include short questions, product codes and other languages you serve.
2. Embed the documents that matter, plus a few thousand others as distraction.
3. Compare how often the right document is in the top 5.
4. Look at the questions only one model gets right. Often they share a pattern,
   such as part numbers, which keyword search solves better than any model.

If the difference is under about 5 points on 200 questions, treat it as a tie
and keep what you have.

## Switch without a gap

Store the model with the vectors, in a table of its own:

```sql
create table embeddings_v2 (
  chunk_id bigint primary key references chunks (id) on delete cascade,
  model text not null default 'text-embedding-3-large@1536',
  embedding halfvec(1536) not null
);
```

1. **Write to both.** New and changed chunks get both embeddings from now on.
2. **Fill in the rest.** Work through old chunks in batches, and let the job
   continue from the last finished ID.
3. **Build the index** when the table is full. It's faster than updating it
   with each row.
4. **Compare in the background.** For a sample of live questions, search both
   and log the results. Users still get the old one.
5. **Switch reads.** One setting selects both the table and the query model.
   They must change together, or you get the 0% row above.
6. **Wait, then drop the old table.** Two weeks is a good default. Until then,
   going back is the same setting.

Add a guard so the two can't drift apart: at startup, read the model name from
one row, compare it with the setting, and refuse to start if they differ.

## Which to pick

- **Stay with your model** if its misses come from missing documents or poor
  splitting. A new model won't find text that isn't there.
- **A small model with keyword search** for product catalogs and support
  content. Start with this.
- **A larger model** when questions are phrased very differently from the
  documents and your own test shows a gain.
- **An open model you host** when text can't leave your network. You then own
  the server and its scaling.

## Verify it

Run your marked questions through all four combinations of model and index in
staging, and make sure your guard rejects the two mixed ones. Then rehearse the
way back: switch reads, ask ten questions, switch again, and check that no new
document is missing from the old index.

## On Gregale

With the Data API on Gregale (we run it), in beta from the Hobby plan,
`gregale data-api search add api.docs --embed-with text-embedding-3-small
--source title,body` embeds rows for you and again when they change. Managed
Postgres has pgvector, and a [database branch](/docs/postgres-branches) is a
good place to build and compare the second index first. Two indexes need twice
the space: Pro includes 5 GiB, which is enough for two sets of about 150,000
vectors at 1,536 dimensions, so check the size before you start.

Related: [separate RAG ingestion from live
questions](/articles/rag-deployment-architecture-ingestion), [pgvector vs
Pinecone](/articles/pgvector-vs-pinecone) and [HNSW or
IVFFlat](/articles/pgvector-ivfflat-vs-hnsw).

Sources: our measurements; OpenAI
[embeddings](https://developers.openai.com/api/docs/guides/embeddings) and
[pricing](https://developers.openai.com/api/docs/pricing); Voyage
[models](https://docs.voyageai.com/docs/embeddings) and
[pricing](https://docs.voyageai.com/docs/pricing); Gemini
[pricing](https://ai.google.dev/gemini-api/docs/pricing);
[pgvector](https://github.com/pgvector/pgvector).
