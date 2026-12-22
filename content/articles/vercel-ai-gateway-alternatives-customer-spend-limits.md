**Vercel AI Gateway can limit spend per team, project, API key, team member
or Vercel app, but it has no budget for one of your own customers. If you
resell AI inside your product, look at Cloudflare AI Gateway, LiteLLM or
Gregale, which take a customer ID on each request, or give every customer
their own OpenRouter or OpenAI key. Then check one more thing: whether the
gateway reserves money before a call or adds it up afterwards. In our model of
200 calls at once, adding it up afterwards turned a $5.00 cap into $8.80.**

| Option                    | Limit for one of your customers           | Windows                        | Behavior at the limit           |
| ------------------------- | ----------------------------------------- | ------------------------------ | ------------------------------- |
| Vercel AI Gateway         | One API key per customer                  | Daily, weekly, monthly, none   | `402`, checked at request start |
| Cloudflare AI Gateway     | Yes, from request metadata                | Hourly, daily, weekly, monthly | `429`; can run slightly over    |
| OpenRouter                | One API key per customer, made by API     | Daily, weekly, monthly         | `403`                           |
| LiteLLM, self-hosted      | Yes, customer organizations and members   | Your choice                    | `422`; reserves an estimate     |
| Gregale AI gateway (beta) | Yes, from a request header                | Daily                          | `429`; reserves before the call |
| OpenAI                    | One project or key per customer           | Monthly                        | `429`; not instantaneous        |
| Anthropic                 | One workspace per customer, 1,000 at most | Monthly                        | `400` for a limit you set       |
| Gemini API                | One project per customer, experimental    | Monthly                        | About 10 minutes behind         |

## What we compared

We read each vendor's documentation on 22 December 2026 and modeled the two
ways a gateway can enforce a cap. We didn't send paid traffic through the
hosted gateways, so the last column is what their documentation says, except
LiteLLM, which we [ran against a mock
provider](/articles/litellm-proxy-docker-persistent-budgets).

## Why the way a cap is checked matters

A gateway knows the exact price of a call only when the answer has finished.
There are two ways to deal with that:

- **Check, then record.** Allow the call if the customer is under the cap now,
  and add the real cost at the end.
- **Reserve, then settle.** Set aside the most the call could cost, refuse it
  if that doesn't fit, and return the difference at the end.

We simulated a customer with a $5.00 cap who had already spent $4.80. Each
call could cost up to 4 cents and really cost 2 cents.

| Calls started together | Check, then record | Reserve, then settle |
| ---------------------- | ------------------ | -------------------- |
| 1                      | $5.00              | $4.98                |
| 10                     | $5.00              | $4.98                |
| 50                     | $5.80              | $4.98                |
| 200                    | $8.80              | $4.94                |

One person chatting won't notice the difference. A customer who starts an
import of 200 documents will. The price of reserving is that it refuses the
last few cents, and that it needs a maximum output length for every call.

Vercel says its budget "is a soft cap, not a hard limit". Cloudflare says
concurrent requests can push spend over before enforcement catches up, and
OpenAI says enforcement isn't instantaneous. Those are fine for protecting
your own account. They are weaker as a promise to a customer.

### Your own provider keys may not count

On Vercel, spend on your own provider keys doesn't count toward any budget.
On OpenRouter it's left out unless you turn on `include_byok_in_budgets`. If
you bring your own key for a negotiated price, test the cap with that key.

### A key per customer works, up to a point

It is simple and it isolates customers well. You then store, rotate and
revoke one secret for each of them, and move the cap when they change plan.
That's reasonable for 30 business customers and awkward for 5,000 self-serve
ones.

## What the gateways charge

| Gateway    | Fee on top of model prices                                                       |
| ---------- | -------------------------------------------------------------------------------- |
| Vercel     | No token markup; own keys without fallback $0.20 per 1,000 requests              |
| Cloudflare | Core features free; 5% on credits bought through Unified Billing                 |
| OpenRouter | 5.5% on credits (Standard); own keys free to $25,000 list price a month, then 5% |
| LiteLLM    | None; you run the proxy, Postgres and, with several workers, Redis               |
| Gregale    | No fee per token; needs a paid plan, from $10 a month, and your own provider key |

At $2,000 of model spend a month, OpenRouter's Standard fee is $110 and
Cloudflare's Unified Billing fee is $100. With your own keys, Cloudflare adds
nothing.

## Which to pick

- **Stay on Vercel** when the limit you need is per project or per developer.
  It's the least work if your app is already there.
- **Pick Cloudflare** for hourly to monthly budgets per customer without
  running anything. Turning on your first policy denies every request that no
  policy allows, so add the broad allow rule first.
- **Pick LiteLLM** when prompts can't pass through another company, or you
  need several levels of budget under one customer.
- **Pick OpenRouter** when choice of models matters more than exact caps.
- **Use provider limits alone** when you have one provider and a few large
  customers.

Whatever you choose, keep a monthly limit at the provider as the last line of
defense. If you're thinking of writing your own, first read [build or buy an LLM
router](/articles/build-vs-buy-llm-router). It protects you when the gateway itself is misconfigured.

## Verify it

Create a test customer with a $0.10 cap. Send 50 requests at the same time,
then compare three numbers: what the gateway says was spent, what the
provider's usage page says, and the cap. Repeat with your own provider key.
Then check that a second customer can still make calls.

## On Gregale

Gregale (we run it) has an AI gateway in beta on Hobby, Pro and Scale. Your
app names the customer in a header, and Gregale reserves the call's largest
possible cost before the provider sees it:

```sh
gregale ai policy <integration-id> \
  --customer-daily-tokens 500000 --customer-daily-cost 5
gregale ai customer-limits <integration-id> --set ref:acme:cost=20
```

Every customer gets $5.00 a day and Acme gets $20.00. A refused call returns
`429` with `Retry-After` set to midnight UTC. Customer caps are daily only, up
to 1,000 customers per integration can have limits of their own, and the
gateway covers production deployments of apps hosted on Gregale. If your app
runs elsewhere, or you need hourly budgets, choose one of the others. The
[customer spend guide](/docs/ai-gateway-customer-spend) has the details.

For limits on your own users, and what happened when 20 calls arrived at once,
see [token limits for each user](/articles/ai-gateway-token-caps-per-user).

Related: [AI gateway vs MCP gateway](/articles/ai-gateway-vs-mcp-gateway),
[sharing OpenAI rate limits between
customers](/articles/openai-api-rate-limits-multi-tenant-fairness) and [hard
cloud spend caps](/articles/hard-cloud-spend-caps).

Sources: our model; Vercel
[budgets](https://vercel.com/docs/ai-gateway/observability-and-spend/budgets)
and [pricing](https://vercel.com/docs/ai-gateway/pricing); Cloudflare
[policies](https://developers.cloudflare.com/ai-gateway/features/policies/)
and [pricing](https://developers.cloudflare.com/ai-gateway/reference/pricing/);
OpenRouter [guardrails](https://openrouter.ai/docs/guides/features/guardrails)
and [pricing](https://openrouter.ai/pricing); [LiteLLM
customers](https://docs.litellm.ai/docs/proxy/customers); OpenAI [spend
limits](https://developers.openai.com/api/docs/guides/spend-limits); Anthropic
[rate limits](https://platform.claude.com/docs/en/api/rate-limits); Gemini
[billing](https://ai.google.dev/gemini-api/docs/billing).
