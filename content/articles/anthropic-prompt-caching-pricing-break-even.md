**Anthropic's prompt caching saves money when the same prefix is reused often
enough. For Claude Sonnet 5.6, writing to the 5-minute cache costs 1.25 times
the input price and reading costs 0.05 times, so you need about a 21% hit
rate, or roughly three requests an hour with random arrivals. The 1-hour cache
costs twice the input price to write and paid for itself below one request an
hour. At 60 requests an hour, our example fell from $45.00 to about $7 per
1,000 requests.**

| Requests per hour | No cache | 5-minute cache    | 1-hour cache      |
| ----------------- | -------- | ----------------- | ----------------- |
| 1                 | $45.00   | $50.00 (10% hits) | $33.99 (65% hits) |
| 2                 | $45.00   | $47.62            | $18.22            |
| 4                 | $45.00   | $41.93            | $8.47             |
| 12                | $45.00   | $24.47 (64% hits) | $7.03             |
| 30                | $45.00   | $10.90 (92% hits) | $7.01             |
| 60                | $45.00   | $7.33 (99% hits)  | $7.01             |

Cost per 1,000 requests on Sonnet 5.6: 20,000 tokens of shared prefix, 500
tokens of new input and 400 of output.

## What we modeled

We used Anthropic's published prices on 22 December 2026 and simulated random
arrivals over 200 hours. We made no calls to Anthropic, so we haven't measured
real hit rates or latency. Office-hours traffic comes in bursts, which gives
more hits than the table at the same daily volume.

## The prices

US dollars per million tokens:

| Model                         | Input | 5-minute write | 1-hour write | Cache read | Output |
| ----------------------------- | ----- | -------------- | ------------ | ---------- | ------ |
| Opus 5.6                      | $4.00 | $5.00          | $8.00        | $0.20      | $20.00 |
| Sonnet 5.6                    | $2.00 | $2.50          | $4.00        | $0.10      | $10.00 |
| Haiku 5.5, prompts up to 100K | $0.10 | $0.125         | $0.20        | $0.01      | $0.50  |

Reads cost 0.1 times the input price on most models, and 0.05 times on Opus
and Sonnet 5.5 and 5.6.

### The arithmetic for one request

On Sonnet 5.6, the 20,000-token prefix costs 4.0 cents without a cache, 5.0
cents to write for five minutes, and 0.2 cents to read. The rest of the request
is always 0.5 cents. A write followed by one hit costs 5.2 cents for the
prefix, against 8.0 cents for two uncached requests. That's why Anthropic says
the 5-minute cache pays off after one read and the 1-hour cache after two.

To find your own break-even hit rate, divide the extra cost of a write by the
difference between a write and a read: 0.25 ÷ 1.20 is 21% for five minutes,
and 1.00 ÷ 1.95 is 51% for one hour. The 1-hour cache needs a higher hit rate
and still wins at low traffic, because it stays alive between requests. Every
hit also restarts the clock at no extra cost.

## What breaks the cache

### Anything that changes near the top

The cache matches an exact prefix, in the order tools, system prompt, then
messages. A change invalidates everything after it. With today's date and time
in the first line of the system prompt, every request becomes a write: $55.00
per 1,000 in our example, worse than no cache at all. Put fixed text first and
anything that varies after the last cache marker.

| What you change      | Tools cache | System cache | Messages cache |
| -------------------- | ----------- | ------------ | -------------- |
| A tool's description | Lost        | Lost         | Lost           |
| Web search on or off | Kept        | Lost         | Lost           |
| `tool_choice`        | Kept        | Kept         | Lost           |
| The new user message | Kept        | Kept         | Kept up to it  |

### A prompt that's too short

Current models such as Opus 5.6, Sonnet 5.6 and Haiku 5.5 need at least 512
tokens. Older ones need more: 1,024 on Sonnet 4.6 and 4,096 on Haiku 4.5.
Below the minimum, the request works, nothing is cached and there's no error.

### Requests that start together

An entry becomes available only after the first response begins. If you send
20 parallel requests with a new prefix, all 20 can pay for a write. Send one,
wait for its first token, then send the others.

### Long conversations

The lookup goes back at most 20 blocks from a cache marker. If a turn adds more
than that, for example many tool results, add a second marker earlier in the
conversation. You can use up to four.

## A response cache is a different thing

Prompt caching saves the cost of _reading_ the same prefix. The model still
writes a new answer, and you pay for output. A gateway's response cache returns
a stored answer for a repeated request and skips the model.

| Your traffic                                      | Use              |
| ------------------------------------------------- | ---------------- |
| Long shared instructions, different questions     | Prompt cache     |
| Identical requests, where an older answer is fine | Response cache   |
| Short prompts, all different                      | Neither          |
| Work that can wait hours                          | Batch processing |

## Which to pick

- **5-minute cache:** chat and agents with a request at least every few
  minutes. Start here.
- **1-hour cache:** a shared prefix used a few times an hour, or users who
  pause to read and think.
- **No cache:** fewer than one request an hour, or a prompt that changes from
  the top.

One more reason to use it: on current models, cache reads don't count toward
the input-tokens-per-minute limit.

## Verify it

Send the same request twice and read `usage` in both responses. The first
should show `cache_creation_input_tokens`, the second
`cache_read_input_tokens`. If both are zero, the prompt is too short. If you
see a write every time, compare the two request bodies byte by byte. In
production, track reads divided by reads plus writes, and compare it with your
break-even rate.

## On Gregale

Gregale (we run it) has an AI gateway in beta that can mark prompts for you:
with `--prompt-cache on`, it adds the cache markers to Claude requests and
Anthropic bills the lower rate to your own key. It also has a [response
cache](/docs/ai-gateway-caching) for repeated requests, and on Pro and Scale one
that matches similar questions. If your SDK already sets `cache_control`, you
don't need a gateway for this.

Related: [OpenAI Batch API or a live
queue](/articles/openai-batch-api-pricing-vs-live-queue), [gateways with
customer spend
limits](/articles/vercel-ai-gateway-alternatives-customer-spend-limits) and
[budgets for AI agent hosting](/articles/ai-agent-hosting-budget).

Sources: our model; Anthropic [prompt
caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching),
[pricing](https://platform.claude.com/docs/en/about-claude/pricing) and [rate
limits](https://platform.claude.com/docs/en/api/rate-limits).
