**To stop one user, or one bug, from running up your AI bill, put a gateway
between your app and the model provider that refuses a call before it is
sent.** On Gregale (we run it) one command adds that to an app, and the OpenAI
or Anthropic SDK keeps working without a code change. In our test a user with a
250-token daily limit got two answers and then a refusal in 11 ms. Twenty calls
sent at once against a limit of 1,000 tokens stopped at exactly 1,000. The AI
gateway is in beta on Hobby, Pro and Scale.

| What we sent                               | Answered | Refused | Reached the provider |
| ------------------------------------------ | -------: | ------: | -------------------: |
| Ada, 3 calls of 100 tokens, limit 250      |        2 |       1 |                    2 |
| Ben, 1 call, his own limit of 250          |        1 |       0 |                    1 |
| 20 users at once, 700 tokens left that day |        7 |      13 |                    7 |

## Add it to an app

```sh
OPENAI_API_KEY=… gregale add ai --app my-api --provider openai
gregale ai policy <integration-id> --daily-cost 25 --user-daily-tokens 200000
gregale app restart my-api
```

The first command stores your provider key encrypted, connects the gateway to
the app and sets `OPENAI_BASE_URL` and a placeholder `OPENAI_API_KEY`. The
official SDK reads both, so it calls the gateway by itself. The real key never
enters your app, so it can't leak from there.

It works with OpenAI and services that copy its API, Anthropic, Google Gemini,
Azure OpenAI, AWS Bedrock and Google Vertex AI. You pay the provider directly.
Gregale adds nothing to the token price.

To limit each user, say who is asking:

```js
const answer = await openai.chat.completions.create(
  { model: 'gpt-5-mini', max_tokens: 500, messages },
  { headers: { 'X-Gregale-AI-User': user.id } }
);
```

Use an opaque ID, not an email address.

## Why refusing first matters

A gateway learns the real price of a call when the answer is finished. If it
only adds up finished calls, twenty that start together all see the same
unspent budget and all go through. That is how a small limit turns into a
larger bill.

Gregale sets aside the most a call could use before sending it: the prompt
plus `max_tokens`. If that doesn't fit, the call is refused. When the answer
arrives, the unused part goes back. In our burst each call set aside 100 tokens
and 700 were left, so seven went through.

This has one effect to plan for. A call without `max_tokens` has to set aside
the longest answer the model can give. Near the end of a budget Gregale lowers
that ceiling to fit, and tells you in a response header, so an answer may be cut
short. Set `max_tokens` yourself and you decide where it ends.

## Handle a refusal in your app

A refused call returns `429` with a code:

| Code                                     | Meaning                               | What to do                         |
| ---------------------------------------- | ------------------------------------- | ---------------------------------- |
| `outbound_ai_reservation_exceeds_budget` | This call doesn't fit in what is left | Ask for a shorter answer           |
| `outbound_budget_exhausted`              | The day's budget is used or reserved  | Read `Retry-After`; show a message |
| `outbound_rate_limited`                  | Too many calls in a short time        | Wait and try again                 |

Tell the user what happened. "You've used today's AI allowance; it resets at
midnight UTC" is better than a spinner. The OpenAI SDK retries a 429 twice on
its own. The gateway sets `X-Should-Retry: false` when a retry can't help.

## What else it does

- **Limits by app or customer.** Requests and tokens per minute, allowed
  models and an output ceiling for each app, plus daily limits for each of your
  customers.
- **Personal data.** Redact or block email addresses, card numbers, IBANs and
  API keys before a request leaves.
- **Another provider when one fails.** A route tries your targets in order and
  can translate an OpenAI-format call for Anthropic, Gemini, Bedrock or Vertex.
- **Trying a new model.** Send 10% of calls to it, compare errors, speed and
  cost, and go back automatically if it does worse.
- **Runaway agents.** Stop a task after a number of calls, a cost, or the same
  tool call repeated.

`gregale ai usage <integration-id>` shows calls, tokens and cost by app and
model. This is ours after the test:

```text
Provider: openai   Day: 2026-12-22   Tokens: 1000 / 1000
CALLER  MODEL        REQUESTS  CACHE HITS  ERRORS  INPUT  CACHED  OUTPUT  COST
b15-ai  gpt-4o-mini  10        0           0       400    0       600     USD 0.00042
```

## What we tested

We ran this in production on December 22, 2026, with a Node.js 24 app and the
OpenAI request format. The provider was a stand-in of ours that counted calls
and reported 40 prompt and 60 answer tokens each time, so no paid model was
used and we could see exactly what got through. The first call took 189 ms
inside the app and later ones 19 to 25 ms, including the stand-in's work.

We didn't test real providers, streaming, fallback or redaction in this run.

## How the options compare

| Option                | Limit per user                    | Who runs it          | Good to know                                     |
| --------------------- | --------------------------------- | -------------------- | ------------------------------------------------ |
| Gregale AI gateway    | Daily tokens or cost, by header   | We do, with your app | Beta; production apps only, not previews         |
| Cloudflare AI Gateway | Budgets by request metadata       | Cloudflare           | Any host; a burst can briefly pass the limit     |
| LiteLLM               | Budgets for users, keys and teams | You                  | Open source; you run the server and its database |
| Limits in your code   | Whatever you build                | You                  | Fine for one app, hard with many calls at once   |

Checked on December 22, 2026. [How eight gateways handle customer spending
limits](/articles/vercel-ai-gateway-alternatives-customer-spend-limits) has the
longer comparison.

**Choose another option when:**

- **Your apps run somewhere else.** Cloudflare's gateway sits in front of any
  host. Ours can be called from outside with an access token, but it's built
  for apps on Gregale.
- **Nothing may leave your network.** Run LiteLLM yourself.
- **Your previews need the same limits.** Our gateway refuses preview
  environments. Give them their own provider key with a low limit.

## Check it yourself

1. Set `--user-daily-tokens` to about two calls' worth.
2. Call three times as the same user. The third should return `429`.
3. Call once as another user. It should work.
4. Send 20 calls at once and compare `gregale ai usage` with your provider's
   own usage page.
5. Put the real limit back.

Also set a spending limit at the provider. It's a second lock, and covers keys
you use outside the gateway.

## Sources

Gregale facts come from the run above and the
[AI gateway guide](/docs/ai-gateway). Others, checked December 22, 2026:
[Cloudflare AI Gateway spend limits](https://developers.cloudflare.com/ai-gateway/features/spend-limits/), which Cloudflare is replacing with policies,
[LiteLLM budgets](https://docs.litellm.ai/docs/proxy/budgets).

## Related

- [Gregale for products with AI in them](/solutions/ai-products)
- [The Gregale AI gateway: limits, providers and plans](/features/ai-gateway)
- [AI gateways with a spending limit per customer](/articles/vercel-ai-gateway-alternatives-customer-spend-limits)
- [Build or buy an LLM router](/articles/build-vs-buy-llm-router)
- [A hard monthly limit on your hosting bill](/articles/hard-cloud-spend-caps)
- [Limit which AI models an app can call](/articles/limit-which-ai-models-an-app-can-call)
