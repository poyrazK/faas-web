**Don't run a tool while its arguments are still streaming. The arguments
arrive in fragments, and a half-finished number is still a valid number: in our
test, code that repaired partial JSON refunded 125 cents instead of 125,000.
Collect the fragments, wait for `response.completed`, validate the arguments
against your schema, and give every action a key so a reconnect can't run it
twice.**

| When the tool runs                         | Normal stream | Two calls at once | Cut in the middle | Output limit reached | Connection lost before the end |
| ------------------------------------------ | ------------- | ----------------- | ----------------- | -------------------- | ------------------------------ |
| As soon as partial JSON parses             | Wrong amount  | Both wrong        | Wrong, ran twice  | Wrong amount         | Wrong, ran twice               |
| On `response.function_call_arguments.done` | Correct       | Correct           | Correct           | Didn't run           | **Refunded twice**             |
| After `response.completed`, schema and key | Correct       | Correct           | Correct           | Didn't run           | Correct                        |

## What we tested

On 22 December 2026 we sent the same refund tool call through a local mock of
the Responses API and read it with the official OpenAI Node client 7.80.0. The
arguments were `{"order_id":"A-1042","amount_cents":125000,"reason":"damaged"}`,
sent three characters at a time. After a broken connection, the client asked
again. The mock follows OpenAI's documented event order, but fragments from the
real API have other sizes, and no real model was called.

## How the stream is built

| Event                                    | What it means                                | Safe to act?      |
| ---------------------------------------- | -------------------------------------------- | ----------------- |
| `response.output_item.added`             | A call started: name and `call_id` are known | No, only show it  |
| `response.function_call_arguments.delta` | One more fragment of the arguments           | No                |
| `response.function_call_arguments.done`  | This call's arguments are complete           | Not yet           |
| `response.completed`                     | The whole response is complete               | Yes, after checks |
| `response.incomplete`                    | It stopped early, for example at a limit     | No                |

## Why early execution goes wrong

### Partial JSON can look complete

After a few fragments, the text is `{"order_id":"A-1042","amount_cents":125`.
A "helpful" parser adds the missing brace and returns a valid object with the
amount 125. No error, wrong refund. Partial parsing is fine for showing
progress on screen. It must never start an action.

### Two calls are mixed together

When the model asks for two refunds, fragments of both arrive interleaved.
Joining all fragments into one string gives nonsense. Keep a separate buffer
per `item_id`, or skip buffers and read the finished items from
`response.completed`.

### A finished call isn't a finished response

This is the trap in the second row. The `done` event arrives, the tool runs,
then the connection drops before `response.completed`. Your retry logic sees a
failed request and asks the model again. The new response has a new `call_id`,
so checking for a repeated `call_id` doesn't help. The customer got two
refunds.

## Code that handles all five cases

```js
import OpenAI from 'openai';
import Ajv from 'ajv';

const client = new OpenAI({ maxRetries: 0 });
const valid = new Ajv().compile({
  type: 'object',
  required: ['order_id', 'amount_cents', 'reason'],
  additionalProperties: false,
  properties: {
    order_id: { type: 'string', pattern: '^A-\\d+$' },
    amount_cents: { type: 'integer', minimum: 1 },
    reason: { enum: ['damaged', 'late', 'other'] },
  },
});

export async function runTurn(taskId, request, refundOnce) {
  const stream = await client.responses.create({ ...request, stream: true });
  let final;
  for await (const event of stream) {
    if (event.type === 'response.output_text.delta') process.stdout.write(event.delta);
    if (event.type === 'response.completed') final = event.response;
  }
  if (!final) throw new Error('stream ended early: safe to retry, nothing ran');

  for (const item of final.output) {
    if (item.type !== 'function_call') continue;
    const args = JSON.parse(item.arguments);
    if (!valid(args)) throw new Error('arguments failed validation');
    await refundOnce(`${taskId}:refund:${args.order_id}`, args);
  }
}
```

`refundOnce` inserts the key into a table with a unique constraint, in the same
transaction as the refund record, and does nothing if the key exists:

```sql
insert into refunds (action_key, order_id, amount_cents)
values ($1, $2, $3)
on conflict (action_key) do nothing;
```

Build the key from your own task and the business object, never from
`call_id`. If one task may refund an order twice on purpose, add a step number
that your app assigns. When an outside service does the refund, send it the
same key as its idempotency key.

Strict mode in the tool definition makes the arguments match your schema once
the call is complete. It can't make a cut-off call complete, and it can't tell
that 125 should have been 125,000. Compare the amount with the order total
before you refund anything.

## Which to pick

- **Wait for `response.completed`** for anything that writes, sends or pays.
  The extra wait is the rest of the response, often well under a second after
  the last tool call.
- **Start at `done`** only for lookups that can run twice without harm, such as
  search, when the time matters.
- **Don't stream** when nobody is watching. A normal response arrives complete
  or not at all, and removes this whole class of bugs.

## Verify it

Put a small proxy between your app and the API that closes the connection at a
chosen point: in the middle of the arguments, right after the `done` event, and
right after `response.completed`. Each time, count rows in the refunds table.
The answer must be zero or one, never two, with the right amount.

## On Gregale

Gregale (we run it) runs the app around this code, and streaming responses work
without extra setup on every plan. Its AI gateway, in beta on paid plans, flags
answers that stopped at the token limit or broke their JSON, which helps you
find how often this happens. It never runs your tools, so the checks above stay
in your code wherever you host it.

Related: [handling refusals and cut-off structured
outputs](/articles/openai-structured-outputs-incomplete-refusal), [LangGraph
streaming with FastAPI and
reconnects](/articles/langgraph-streaming-fastapi-reconnect) and [FastAPI SSE
streaming](/articles/websockets-sse-scale-to-zero#streaming-a-short-answer-from-fastapi).

Sources: our measurements; OpenAI [function
calling](https://developers.openai.com/api/docs/guides/function-calling) and
[streaming](https://developers.openai.com/api/docs/guides/streaming-responses).
