**Postgres has a search engine built in. Add one column and one index to your
table, and it finds words, handles plurals and puts the best match first.** For
a shop, a help center or a list of customers that is usually enough, and you
have no second system to keep in sync. In our test a search over 20,002 products
took 0.7 ms in the database, instead of 8 ms with `LIKE`. It has one real
weakness: it doesn't forgive typos. For those there is an extension, and we
tested that too.

```sql
ALTER TABLE products ADD COLUMN search_text tsvector
  GENERATED ALWAYS AS (
    setweight(to_tsvector('english', name), 'A') ||
    setweight(to_tsvector('english', description), 'B')
  ) STORED;

CREATE INDEX products_search ON products USING gin (search_text);
```

## Ask it a question

```sql
SELECT id, name
FROM products
WHERE search_text @@ websearch_to_tsquery('english', $1)
ORDER BY ts_rank_cd(search_text, websearch_to_tsquery('english', $1)) DESC
LIMIT 20;
```

`websearch_to_tsquery` reads what people type into a search box. It never fails
on strange input, so you can give it the text as it is.

| The user types        | It finds                           |
| --------------------- | ---------------------------------- |
| `waterproof backpack` | Rows with both words, in any order |
| `backpacks`           | Also `backpack`                    |
| `"rain cover"`        | The two words next to each other   |
| `shoes -running`      | Shoes without the word running     |
| `the`                 | Nothing: such words are left out   |

The letters `A` and `B` are weights. A word in the name counts more than the
same word in the description.

Because the column is generated, it is always up to date. No code has to fill
it.

## Pick the right language

`'english'` decides how words are cut to their stem. It turns "running" into
"run". For German text use `'german'`. With names, product codes or mixed
languages use `'simple'`, which doesn't change the words.

If each row has its own language, keep it in a column of the type `regconfig`
and use that column in place of `'english'`.

## Typos and half words

In our test `bckpack` found nothing. Full-text search compares whole words.
There are two ways to help:

**Similar words.** The `pg_trgm` extension compares groups of three letters. Run
this second search when the first one finds nothing:

```sql
CREATE EXTENSION pg_trgm;
CREATE INDEX products_name_trgm ON products USING gin (name gin_trgm_ops);

SELECT name FROM products
WHERE 'bckpack' <% name
ORDER BY word_similarity('bckpack', name) DESC LIMIT 3;
```

It found "Winter backpack", "City backpack" and "Trail backpack". Use
`word_similarity` here and not `similarity`, which compares the typo with the
whole name and gives low values for long names.

**Search while typing.** Add `:*` to the last word to find beginnings:
`to_tsquery('english', 'backp:*')`. Clean the input yourself here, because
`to_tsquery` fails on text it can't read.

## Add it to a table that is in use

Adding a generated column writes the whole table again and blocks it during that
time. With 20,000 rows nobody notices. With 20 million it is an outage. Then do
it in steps: add an empty column, fill it in small parts, keep it fresh with a
trigger, and create the index with `CONCURRENTLY`. See [how to create an index without blocking writes](/articles/postgres-create-index-concurrently).

On Gregale (we make it) the command below writes such a migration for a table
and a search function to go with it. It belongs to the Data API, which is in
beta:

```sh
gregale data-api search add api.products --text name,description --print
```

## When you need a real search engine

Move on when one of these is true, and not before:

- Search is the product, as in a job portal or a large shop.
- People must find things in spite of typos, in many languages.
- You need filters with counts next to them, such as "Red (42)", over millions
  of rows.
- Searches slow down the rest of your database.

The price is a copy of your data that has to follow every change. Most bugs in
search are old copies.

## What we tested

We ran this on production on December 23, 2026, on a small managed Postgres 17
with 20,002 products:

- A search with the index took 0.68 ms in the database. `LIKE '%...%'` on the
  same rows took 8.05 ms.
- Through the app, a search took 15 to 19 ms after the first one.
- "waterproof backpack" put the product "Rain cover" first: "A waterproof cover
  for your backpack".
- "zipper repair" found "Repair kit", with the text "Fix a broken zipper".
- "backpacks", quotes and a minus sign worked as in the table above.
- With `pg_trgm`, the typo "bckpack" found backpacks in 9.8 ms with the index,
  and in 32 ms without it.
- The table and the search index together were 6.1 MB. The search index was 1.4
  MB of that.

Our product texts were generated, so they are more alike than real ones. We
didn't test a table with millions of rows.

## How the options compare

| Option                  | Finds typos      | Good to know                                            |
| ----------------------- | ---------------- | ------------------------------------------------------- |
| Postgres full-text      | No               | No extra service; always up to date                     |
| Postgres with `pg_trgm` | Yes, by letters  | Good for names and short texts                          |
| Meilisearch             | Yes, by default  | Open source; needs a copy of the data                   |
| Elasticsearch           | If you set it up | Strongest for large data and analysis; most work to run |

Checked on December 23, 2026.

**Choose Meilisearch when** the search box is a main part of your product.
**Choose Elasticsearch when** you also want to analyze logs, or search over many
millions of documents.

## Check it yourself

1. Write down the 20 searches that your users type most.
2. Add the column and the index to a copy of your table.
3. Run the 20 searches and look at the first three results of each.
4. Run `EXPLAIN ANALYZE` and check that the index is used.
5. Log searches without a result. They tell you what to do next.

## Sources

Gregale facts come from the run above and
[the Data API guide](/docs/data-api-vector-search). Others, checked December 23,
2026:
[Postgres: controlling text search](https://www.postgresql.org/docs/current/textsearch-controls.html),
[Postgres: text search indexes](https://www.postgresql.org/docs/current/textsearch-indexes.html),
[pg_trgm](https://www.postgresql.org/docs/current/pgtrgm.html),
[Meilisearch typo tolerance](https://www.meilisearch.com/docs/capabilities/full_text_search/relevancy/typo_tolerance_settings).

## Related

- [Create an index without blocking writes](/articles/postgres-create-index-concurrently)
- [Switch the embedding model for RAG](/articles/embedding-models-for-rag-switch)
- [Give a reporting tool read-only access](/articles/give-reporting-tool-read-only-access-postgres)
