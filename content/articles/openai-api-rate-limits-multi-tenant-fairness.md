**OpenAI's rate limits apply to your organization and project, not to your
customers, so one busy customer can use the whole allowance and everyone else
gets `429`. Give each customer their own queue and take one request from each
in turn. In our simulation, that raised completed requests for the nine quiet
customers from 46% to 100%, with 95% of them waiting 0.4 seconds or less, and
the busy customer still got everything left over.**

| How calls are scheduled        | Quiet customers served | Their wait, 95th percentile | Busy customer served   |
| ------------------------------ | ---------------------- | --------------------------- | ---------------------- |
| No scheduling, `429` when full | 833 of 1,796 (46%)     | No wait, but 962 got `429`  | 4,173 of 9,063         |
| One shared queue               | 822 of 1,796 (46%)     | 309 s                       | 4,185 of 9,063         |
| Fixed tenth for each customer  | 1,796 of 1,796 (100%)  | 1.9 s                       | 500, and 8,563 refused |
| One queue each, in turn        | 1,796 of 1,796 (100%)  | 0.4 s                       | 3,211 of 9,063         |

## What we tested

On 22 December 2026 we simulated ten minutes of traffic, five times with
different random arrivals, and averaged the results. The limit was 2 million
tokens a minute, OpenAI's limit for GPT-6 Luna on the Build tier. Every request
used 4,000 tokens, so 500 fit in a minute. One customer sent 900 requests a
minute and nine sent 20 each. No calls went to OpenAI. Your request sizes will
vary, which makes the shared queue worse, not better.

## The limits you are sharing

| Usage tier | Reached at | Monthly usage limit | GPT-6.1 Terra       | GPT-6 Luna           |
| ---------- | ---------- | ------------------- | ------------------- | -------------------- |
| Build      | $5 paid    | $500                | 5,000 RPM, 1M TPM   | 5,000 RPM, 2M TPM    |
| Launch     | $100       | $5,000              | 10,000 RPM, 4M TPM  | 10,000 RPM, 10M TPM  |
| Grow       | $500       | $200,000            | 15,000 RPM, 40M TPM | 30,000 RPM, 180M TPM |

RPM is requests per minute and TPM is tokens per minute. You hit whichever
comes first. With 4,000-token requests on Build, Luna's token limit allows 500
a minute, a tenth of the request limit. Check your own numbers on the limits
page of your account, because they differ by model and can change.

More projects or API keys don't add capacity: the organization's limit still
covers them all.

## Why the obvious fixes don't work

### One queue is fair to requests, not to customers

A single queue stops the `429`s, and then the quiet customers wait behind
hundreds of someone else's requests. The median wait was 161 seconds. For
someone watching a chat window, that's an outage.

### A fixed share wastes capacity

Ten customers with a tenth each protects everyone, but it refused 8,563
requests while more than half of the limit went unused. It fits contracts that
promise a fixed rate. For normal use, it throws away capacity you have.

### Retrying makes it worse

Failed requests still count against the per-minute limit. If every client
retries after one second, you spend the next minute's allowance on refusals.
Read the `x-ratelimit-reset-tokens` header, wait that long with some random
delay added, and let the scheduler retry, not each caller.

A `429` with the code `slow_down` means traffic rose too fast, even though
you're under the limit. OpenAI's advice above 1 million TPM is to grow no more
than 50% in 15 minutes. A `429` that names a spend limit won't clear by
waiting, so don't retry that one.

## How to share the limit

Keep one queue per customer and visit them in turn. This is the policy from our
fourth row:

```js
const queues = new Map(); // customer -> waiting jobs
const TPM = 2_000_000 * 0.9; // leave 10% for retries and bad estimates
let budget = TPM / 60;

export function enqueue(customer, tokens, run) {
  return new Promise((resolve, reject) => {
    const q = queues.get(customer) ?? [];
    if (q.length >= 200) return reject(new Error('customer queue is full'));
    q.push({ tokens, start: () => run().then(resolve, reject) });
    queues.set(customer, q);
  });
}

setInterval(() => {
  budget = Math.min(TPM / 60, budget + TPM / 600);
  while (queues.size) {
    const [customer, q] = queues.entries().next().value;
    if (q[0].tokens > budget) return; // wait for the next refill
    queues.delete(customer);
    const job = q.shift();
    budget -= job.tokens;
    job.start();
    if (q.length) queues.set(customer, q); // back of the line
  }
}, 100);
```

Estimate `tokens` as input plus `max_output_tokens`. A single request must fit
in one second's budget here, 30,000 tokens; raise the cap on `budget` if yours
are larger. This version works in one process. With several, keep the queues in
Postgres or Redis, so all of them share one budget.

Then add two rules that no scheduler gives you:

- **Separate interactive from background work.** Serve chat first, and move
  imports and nightly jobs to the [Batch
  API](/articles/openai-batch-api-pricing-vs-live-queue), which has its own
  limits.
- **Cap waiting time.** After ten seconds in the queue, tell the user it's
  busy instead of holding the connection.

## Which to pick

- **Turn-by-turn queues** for a product where customers share a plan.
- **Weighted turns** when some customers pay for more: visit them twice per
  round.
- **Fixed shares** only when a contract promises a rate.
- **A higher tier** when the limit is reached with normal traffic from
  everyone. Fairness decides who waits; it doesn't create capacity.

## Verify it

In staging, set `TPM` to a tenth of your real limit. Let one test customer send
500 requests at once while another sends one every five seconds. Compare the
second customer's wait with and without the scheduler. Track wait time per
customer in production: an average across all of them hides exactly this
problem.

## On Gregale

Gregale (we run it) can limit AI use per customer at its gateway, in beta on
paid plans. It caps tokens per customer per day, plus requests and tokens per
minute per app. An extra provider key can take over when one gets a `429`. It
doesn't queue customers in turn, so you still need code like the above, in one
always-on instance or with shared state. Daily caps stop a customer from using
up the month; they don't make a busy minute fair.

The setup is in [token limits for each
user](/articles/ai-gateway-token-caps-per-user).

Related: [gateways with a spend limit per
customer](/articles/vercel-ai-gateway-alternatives-customer-spend-limits),
[rate limits for expensive MCP
tools](/articles/mcp-server-rate-limit-expensive-tools) and [retrying failed
inputs in batch jobs](/articles/batch-jobs-fan-out-retry-failed-inputs).

Sources: our simulation; OpenAI [rate
limits](https://developers.openai.com/api/docs/guides/rate-limits) and [spend
limits](https://developers.openai.com/api/docs/guides/spend-limits).

For one app with a daily limit for each person, see [how to build an AI assistant with memory and limits](/articles/build-ai-assistant-with-history-and-limits).
