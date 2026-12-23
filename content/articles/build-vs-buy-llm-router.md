**Build your own LLM router when you have two providers, one app and simple
rules: ours is about 25 lines and answered in 25 ms while the main provider was
failing. Buy or adopt one when several apps share it, when you need budgets and
cost per customer, or when nobody will keep the price list up to date. The
routing code is the small part. Most of the work is what surrounds it.**

| While provider A was failing     | A returns `503`     | A accepts and never answers    |
| -------------------------------- | ------------------- | ------------------------------ |
| SDK retries, then provider B     | 1,347 ms median     | 7,337 ms median                |
| No retries, 500 ms limit, then B | 27 ms               | 526 ms                         |
| Same, plus a circuit breaker     | 25 ms, 3 calls to A | 24 ms (95th percentile 525 ms) |

## What we tested

On 22 December 2026 we ran two mock model endpoints on a laptop, each
answering in 20 ms when healthy, and called them with the official OpenAI Node
client 7.80.0. We sent 30 requests one after another per case, and 3 for the
slowest one. The numbers show what each policy adds; real models take seconds,
so a real limit must be far longer than 500 ms.

## Why the default behavior is slow

The OpenAI client retries twice by default. That's sensible with one provider.
With two, it means waiting through three attempts at the broken one: 90 calls
for 30 requests in our `503` test. When the provider hangs instead of failing,
each attempt also waits for the whole timeout.

A circuit breaker fixes that. After three failures in a row, it skips the
provider for a few seconds:

```js
import OpenAI from 'openai';

const a = new OpenAI({
  apiKey: process.env.A_KEY,
  baseURL: process.env.A_URL,
  maxRetries: 0,
  timeout: 8_000,
});
const b = new OpenAI({
  apiKey: process.env.B_KEY,
  baseURL: process.env.B_URL,
  maxRetries: 1,
  timeout: 30_000,
});

let failures = 0;
let skipUntil = 0;
const canRetry = (e) => !e.status || e.status === 429 || e.status >= 500;

export async function chat(body) {
  if (Date.now() >= skipUntil) {
    try {
      const answer = await a.chat.completions.create({ ...body, model: 'model-a' });
      failures = 0;
      return { answer, provider: 'a' };
    } catch (e) {
      if (!canRetry(e)) throw e; // a bad request is bad everywhere
      if (++failures >= 3) skipUntil = Date.now() + 5_000;
    }
  }
  const answer = await b.chat.completions.create({ ...body, model: 'model-b' });
  return { answer, provider: 'b' };
}
```

Three things in it are easy to get wrong. A `400` must not move to the other
provider. Every result must say which provider answered, or your costs can't
be explained. And a request that timed out may still be billed by A, so one
slow answer can cost twice.

### Streaming changes the rule

Once the first words reach the user, you can't switch providers without
starting the answer again. Set a limit on the time to the first token, and
treat a failure after that as an error to show.

### Two models aren't interchangeable

The fallback model reads the same prompt differently. If your app expects JSON
or tool calls, run your evaluation set against model B before the day you need
it. A fallback nobody has tested is a second outage.

## Compare the ownership, not the code

Fill in this table with your own hours. Ours are estimates for one engineer
who knows the code, not measurements:

| Work                                    | Build           | Self-host LiteLLM | Hosted gateway |
| --------------------------------------- | --------------- | ----------------- | -------------- |
| First version with failover             | 1–2 days        | 1 day             | 1–2 hours      |
| Cost per customer and per feature       | 3–5 days        | Included          | Included       |
| Budgets that hold with concurrent calls | 3–5 days        | Included          | Varies         |
| A new model's prices and parameters     | 1–2 h each      | Upgrade           | Vendor's work  |
| Service to run                          | None, a library | Proxy, Postgres   | None           |
| Monthly upkeep                          | 2–4 h           | 3–6 h             | Under 1 h      |

At $100 an hour, three hours a month is $300. OpenRouter's 5.5% fee costs that
much at about $5,450 of monthly model spend. Below it, a hosted gateway
usually costs less than your time. Above it, fees matter, but several gateways
charge no percentage at all when you use your own provider keys.

## Which to pick

- **Build** for one app and two providers, when the policy is part of your
  product, or when an extra network hop isn't acceptable. Keep it as a
  library.
- **Self-host LiteLLM** when many teams share it and prompts must stay inside
  your network.
- **Use a hosted gateway** when you want budgets, logs and failover this week.
  [Compare the ones with per-customer
  limits](/articles/vercel-ai-gateway-alternatives-customer-spend-limits).
- **Use one provider and a queue** when the work isn't interactive. Retrying in
  ten minutes is simpler than routing.

The usual mistake is building the first version and then, over a year, adding
budgets, dashboards and key rotation to it. Decide in advance what will make
you switch, for example the third app or the first customer who needs a cap.

## Verify it

Point provider A at a server that returns `503`, then at one that accepts the
connection and never answers. Send 30 requests in each case. Record the median
and 95th percentile, how many calls still reached A, and whether your cost
report names the provider that answered. Then restore A and check that traffic
returns to it.

## On Gregale

Gregale (we run it) has [model routes](/docs/ai-gateway-model-canaries) in its
AI gateway, in beta on paid plans. A route has two or more targets, picked by
weight or by cost, with a limit on the time to the first byte:

```sh
gregale ai routes set <route-id> --target <openai-id> --target <claude-id> \
  --strategy cost --max-ttfb-ms 1500
```

It retries only calls the provider can't have run, such as a refused
connection or a `429`, and it can send 10% of calls to a new model and roll
back by itself. It works for apps hosted on Gregale, with your own provider
keys. For an app hosted elsewhere, use one of the other options.

Related: [LiteLLM with budgets that survive a
restart](/articles/litellm-proxy-docker-persistent-budgets), [roll back an
agent's code, prompt and model
together](/articles/roll-back-ai-agent-code-prompt-model) and [sharing OpenAI
rate limits](/articles/openai-api-rate-limits-multi-tenant-fairness).

Sources: our measurements; [OpenAI Node
client](https://github.com/openai/openai-node); [LiteLLM
routing](https://docs.litellm.ai/docs/routing); [OpenRouter
pricing](https://openrouter.ai/pricing); [Cloudflare AI Gateway
pricing](https://developers.cloudflare.com/ai-gateway/reference/pricing/).

We tested the limits for one app: [how to stop it from calling an expensive model](/articles/limit-which-ai-models-an-app-can-call).

To compare a new model on real calls, see [how to try it on 10% of traffic](/articles/try-new-ai-model-on-10-percent-of-traffic).
