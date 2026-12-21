**OpenAI's Batch API costs half the standard price and finishes within 24
hours. For 20,000 documents a night on GPT-6.1 Terra, that's $825 a month
instead of $1,650. Use it when nobody waits for the result and your job can
handle records that come back late, failed or in a different order. If you need
results the same morning, a background request with a 2-hour or 8-hour window
costs 30% or 40% less than standard. Below about 2,000 records a night on a
small model, the saving won't pay for the extra code.**

| 20,000 records a night, 30 nights | GPT-6 Luna | GPT-6.1 Terra | GPT-6.2 Sol |
| --------------------------------- | ---------- | ------------- | ----------- |
| Standard, your own queue          | $165.00    | $1,650        | $3,300      |
| Background, 2-hour window         | $115.50    | $1,155        | $2,310      |
| Background, 8-hour window         | $99.00     | $990          | $1,980      |
| Batch API, 24-hour window         | $82.50     | $825          | $1,650      |

## What we modeled

Prices are from OpenAI's pricing page on 22 December 2026, per million input
and output tokens: Luna $0.10 and $0.50, Terra $1 and $5, Sol $2 and $10. Each
record has 1,500 input and 250 output tokens, with no caching. We tested the
result handling on 20,000 synthetic records with a mock of the Batch API's
output, where 3% expired, 1.5% failed and 0.5% returned unusable JSON. We
chose those rates; they aren't OpenAI's. We didn't time real batches.

## The arithmetic

20,000 records × 30 nights is 600,000 records: 900 million input tokens and
150 million output tokens. On Terra, that's $900 + $750 = $1,650, and half of
that in a batch.

**If the volume changes:** at 2,000 records a night, a batch saves $8.25 a month
on Luna, $82.50 on Terra and $165 on Sol. A day of engineering to add
resubmission and monitoring takes years to earn back on Luna, and a few months
on Sol.

## Why price alone can't decide

### How long each one takes

A live queue is limited by tokens per minute. 20,000 records at 1,750 tokens
are 35 million tokens: at least 35 minutes at 1 million TPM on Terra's first
tier, and 17.5 minutes at Luna's 2 million, if nothing else uses the limit. A
batch may finish in an hour or in 23. Only the 24 hours are stated, so plan for
that.

Batches use separate limits, so a nightly job there can't slow down your live
users. In your own queue it can.

### Results come back out of order

The output file may be in any order, and failed rows are in a second file. In
our test, matching output to input by line number attached all 19,094 results
to the wrong record. Always match on `custom_id`.

### Some rows won't be finished

When a batch expires, OpenAI keeps and bills the completed rows and lists the
rest with the code `batch_expired`. Resubmit only what's missing:

| After failures                  | Rows paid for | Paid rows per accepted record | Still missing |
| ------------------------------- | ------------- | ----------------------------- | ------------- |
| Resubmit missing rows, 4 rounds | 20,099        | 1.005                         | 0             |
| Send the whole file once more   | 38,145        | 1.91                          | 51            |

Resending everything nearly cancels the discount.

## A job that survives both

Store one row per record, and let that table decide what to send:

```sql
create table enrichment (
  record_id text not null,
  prompt_version int not null,
  state text not null default 'pending'
    check (state in ('pending', 'submitted', 'done', 'failed')),
  attempts int not null default 0,
  result jsonb,
  primary key (record_id, prompt_version)
);
```

1. Take the pending rows and write one request line each, with `record_id` and
   `prompt_version` in the `custom_id`.
2. Save the batch ID before you mark the rows `submitted`.
3. When the batch ends, read both files. Validate each result and store it with
   an update by key, so handling the same file twice changes nothing.
4. Set failed and expired rows back to `pending`, up to three attempts.
5. Before your deadline, send what's still pending through the live API at full
   price. Usually that's a few rows.

One file holds up to 50,000 requests and 200 MB, for one model. Output files
expire after 30 days by default, so save the results in your own storage.

## Which to pick

| Your situation                             | Use                         |
| ------------------------------------------ | --------------------------- |
| Results by tomorrow, thousands of records  | Batch API                   |
| Results in a few hours                     | Background, 2 or 8 hours    |
| Each record is started by a user who waits | Live queue                  |
| One record's result feeds the next         | Live queue                  |
| A few hundred records on a small model     | Live queue; saving is cents |

The background windows are in beta and work on some models only. They share
the queue limit with batches, so a large batch can hold them up. Flex
processing had similar savings, but OpenAI now recommends the windows instead.

## Verify it

Submit 100 records and give one a broken schema. Download both files and check
that 99 results landed on the right `record_id` and one is back in `pending`.
Then process the same output file again and confirm no row changes. Last, cancel
a batch halfway: finished rows should be stored and the rest resubmitted.

## On Gregale

On Gregale (we run it), a [cron](/docs/crons) can start the submission each
evening and check for finished batches every ten minutes. The app is paused in
between, so 24 hours of waiting costs nothing for compute. The AI gateway, in
beta on paid plans, applies its cost cap to OpenAI batches before they're
created, and settles them at the batch price. If you already run a scheduler,
one more cron job there does the same.

Related: [retry only the failed inputs of a batch
job](/articles/batch-jobs-fan-out-retry-failed-inputs), [Cloud Run Jobs, Railway
or Render for a nightly
batch](/articles/nightly-batch-cloud-run-jobs-railway-render) and [handling
incomplete structured
outputs](/articles/openai-structured-outputs-incomplete-refusal).

Sources: our model and test; OpenAI
[pricing](https://developers.openai.com/api/docs/pricing), [Batch
API](https://developers.openai.com/api/docs/guides/batch), [background
mode](https://developers.openai.com/api/docs/guides/background) and [rate
limits](https://developers.openai.com/api/docs/guides/rate-limits).
