**OpenAI's structured outputs guarantee your schema only when the answer is
complete and isn't a refusal. Your code has to handle three more cases: a
refusal, an answer cut off at the token limit, and a valid object with a wrong
value. In our test, the official client returned `null` for the first two
without throwing, so code that checks only for exceptions would save an empty
record. Check `status`, then the refusal, then the parsed object, then your own
business rules.**

| What came back              | `status`     | `output_parsed` | Threw?          | What to do                     |
| --------------------------- | ------------ | --------------- | --------------- | ------------------------------ |
| Valid object                | `completed`  | The object      | No              | Check the values, then save    |
| Refusal                     | `completed`  | `null`          | No              | Send to a person; don't retry  |
| Cut off at the token limit  | `incomplete` | `null`          | No              | Retry once with a higher limit |
| Object from an older schema | `completed`  | None            | Yes, `ZodError` | Fix the version mismatch       |
| Right shape, wrong amount   | `completed`  | The object      | No              | Only your own checks catch it  |

## What we tested

On 22 December 2026 we called `responses.parse` in the official OpenAI Node
client 7.80.0 with a Zod 4.6 schema, against a local mock that returned one
fixed response for each case. No real model was called, so this shows how the
client and your code behave, not how often a model refuses or gets a value
wrong.

We also ran the shortcut many services start with,
`JSON.parse(response.output_text)`. It threw on the refusal and on the cut-off
answer with a confusing syntax error, and accepted the old schema silently.

## Why each case needs its own rule

### A refusal is an answer

The request succeeded, you pay for it, and `status` says `completed`. The
content has the type `refusal` with a short text. Sending the same document
again usually gives the same refusal and a second bill. Store the text, mark
the record for review, and continue with the next one.

### Truncation is your limit, not an error

The response has `status: 'incomplete'` and
`incomplete_details.reason: 'max_output_tokens'`. Some records are simply
longer: an invoice with 80 lines needs more output than one with 3. A retry
with the same limit fails the same way. Raise the limit once, and if it still
fails, split the document.

### A schema change meets old data

Cached answers, queued jobs and stored batch files can hold results from the
previous schema. Save a `schema_version` with each request and check it before
you parse. For a new required field, accept both versions until the queue is
empty.

### Valid isn't correct

In our last case the invoice total was $1,234.00 and the object said 1234
cents. The schema was satisfied. Compare extracted values with each other:
line items should add up to the total, dates should be in a sensible order, and
the invoice number should appear in the source text.

## Code that separates the cases

```js
import OpenAI from 'openai';
import { zodTextFormat } from 'openai/helpers/zod';
import { z } from 'zod';

const Invoice = z.object({
  invoice_no: z.string(),
  total_cents: z.number().int(),
  currency: z.enum(['USD', 'EUR']),
  lines: z.array(z.object({ text: z.string(), cents: z.number().int() })),
});
const client = new OpenAI();

export async function extract(text, limit = 2_000) {
  const r = await client.responses.parse({
    model: 'gpt-6-luna',
    input: [
      { role: 'system', content: 'Extract the invoice. Amounts are in cents.' },
      { role: 'user', content: text },
    ],
    max_output_tokens: limit,
    text: { format: zodTextFormat(Invoice, 'invoice') },
  });

  if (r.status === 'incomplete') {
    if (r.incomplete_details?.reason === 'max_output_tokens' && limit < 8_000)
      return extract(text, 8_000);
    return { state: 'needs_split' };
  }
  const refusal = r.output
    .flatMap((o) => (o.type === 'message' ? o.content : []))
    .find((c) => c.type === 'refusal');
  if (refusal) return { state: 'refused', reason: refusal.refusal };
  if (!r.output_parsed) return { state: 'failed' };

  const sum = r.output_parsed.lines.reduce((t, l) => t + l.cents, 0);
  if (sum !== r.output_parsed.total_cents) return { state: 'review', data: r.output_parsed };
  return { state: 'accepted', data: r.output_parsed };
}
```

Every record ends in one of five states, and each can be counted. "Failed" as a
single number hides whether you should raise a limit, rewrite the prompt or
hire a reviewer.

If you use a reasoning model, `max_output_tokens` includes its reasoning. An
incomplete response can then have no text at all, which is why the code checks
`status` before it looks for output.

## What retries cost

With 1,200 input and 60 output tokens per record, 100,000 records cost $15.00
on GPT-6 Luna and $150.00 on GPT-6.1 Terra, at prices from 22 December 2026.
Suppose 2% are cut off:

| Retry rule                   | Extra calls | Extra cost on Terra    | Records recovered |
| ---------------------------- | ----------- | ---------------------- | ----------------- |
| Same limit, three more times | 6,000       | About $9.00            | None              |
| Higher limit, once           | 2,000       | $3.00 or a little more | Most              |

The money is small. The 2,000 records that quietly become empty rows are the
real cost.

## Which to pick

- **Structured outputs** for extraction and classification, with the four
  checks above.
- **A tool call with strict arguments** when the model should decide whether to
  act at all.
- **Plain text and a parser of your own** only for formats a schema can't
  describe.

A JSON schema on your public API is a separate thing. It checks what callers
send you, not what a model sends back.

## Verify it

Set `max_output_tokens` to 20 and run ten real documents: none may be saved as
accepted. Change one required field name in the schema and replay yesterday's
stored answers. Then edit a total in a test document so the lines no longer add
up, and check that it lands in `review`.

## On Gregale

Gregale (we run it) has an AI gateway, in beta on paid plans, that flags
answers which stopped at the token limit, were refused, came back empty or
broke their JSON, and shows the counts per model and tag. That tells you which
of the cases above is growing. See [usage and
quality](/docs/ai-gateway-usage-quality). It doesn't know your invoice rules, so
keep the sum check in your code. For a single service, counting the five states
in your own database works as well.

Related: [streaming tool calls with partial
arguments](/articles/openai-streaming-tool-calls-partial-arguments), [Batch API
pricing and resubmission](/articles/openai-batch-api-pricing-vs-live-queue) and
[retry only failed inputs](/articles/batch-jobs-fan-out-retry-failed-inputs).

Sources: our measurements; OpenAI [structured
outputs](https://developers.openai.com/api/docs/guides/structured-outputs) and
[pricing](https://developers.openai.com/api/docs/pricing).
