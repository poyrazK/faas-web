**Put a gateway between your apps and the model provider, and give each app its
own list of allowed models, a top size for answers and a number of calls per
minute.** Then a wrong setting or a copied line of code can't turn a small
feature into your biggest bill. With the Gregale AI gateway (we make it) one
command sets all three for one app. In our test a call to a model that wasn't on
the list was refused after 12 ms, before it reached the provider. The gateway is
in beta on Hobby, Pro and Scale.

```sh
gregale ai guardrails <integration-id> --app support-bot \
  --models 'gpt-5-mini,claude-*' --max-output-tokens 500 --rpm 60
```

| The app asks for                      | It gets                                       |
| ------------------------------------- | --------------------------------------------- |
| `gpt-5-mini`, up to 500 output tokens | The answer                                    |
| Another model, such as `gpt-5`        | `403`, code `outbound_ai_model_not_allowed`   |
| More output tokens than allowed       | `400`, code `outbound_ai_max_tokens_exceeded` |
| Too many calls in a minute            | `429`, code `outbound_rate_limited`           |

## How the bill grows by accident

It is rarely an attack. The usual stories are:

- A developer tries the largest model on Friday and forgets to change it back.
- The model name comes from the browser, so a user can change it.
- A loop asks again and again because an answer isn't valid JSON.
- One prompt asks for "a detailed report", and the answer is ten times as long.

A provider key can't tell these apart. All your apps use the same key, so the
provider sees one customer who suddenly spends more.

## Choose the three limits

**Models.** List what the app needs today. A name ending in `*` allows a family:
`claude-*` covers every Claude model, including the expensive ones, so prefer
full names when money is the point. A new model has to be added on purpose. That
takes a minute and starts a useful conversation.

**Answer size.** Output usually costs several times more than input. Look at the
longest useful answer your app has given and add a bit. An app that asks for
more gets an error at once, so set `max_tokens` in your code to the same number.

**Calls per minute.** This stops loops. Take the busiest minute of a normal day
and double it.

There is also `--tpm` for tokens per minute, if a few calls can be very large.

## Connect an app

```sh
OPENAI_API_KEY=... gregale add ai --app support-bot --provider openai
gregale app restart support-bot --fresh
```

This stores the provider key in Gregale and gives your app a new base URL. The
official SDK picks it up from the environment, so the code stays the same. The
app no longer has the real key, and that is why it can't go around the limits.

An OpenAI-compatible provider works too. Add its address with `--origin`.

## Handle the errors

A limit is only friendly if the app reacts well. The three errors need three
different reactions:

```js
const { code } = await response.json();

if (code === 'outbound_rate_limited') {
  // Wait for the time in the Retry-After header, then try once more.
} else if (code === 'outbound_ai_max_tokens_exceeded') {
  // Our own mistake. Lower max_tokens; trying again won't help.
} else if (code === 'outbound_ai_model_not_allowed') {
  // Fall back to the default model and tell the team.
}
```

Never send the model name from the browser. Send a word such as `fast` or
`careful`, and choose the model on the server.

## This is not a spending limit

These limits slow spending down. They don't stop it at an amount. An app that
makes 60 allowed calls every minute, all month, stays within every rule and
still costs money. Set an amount as well:

```sh
gregale ai policy <integration-id> --daily-cost 25 --monthly-cost 300
gregale ai usage <integration-id>
```

`usage` shows calls, tokens and cost for each app and model. To limit each of
your users and not only the app, see
[token limits per user](/articles/ai-gateway-token-caps-per-user).

## What we tested

We ran this on production on December 23, 2026, with a small Node.js app and a
stand-in for the model, so no real provider was called:

- A model that wasn't listed got `403` after 12 ms, and the stand-in never saw
  the call.
- A call for 200 output tokens with a limit of 150 got `400` after 6 ms.
- With `--rpm 5`, we sent eight calls in a row. Five were answered and three got
  `429`.
- After we removed the limits, the same app could use any model again.

The limits took effect within two seconds, without a restart. We didn't test
`--tpm`, and we didn't check whether a waiting time was sent with the `429`.

## How the options compare

| Option               | Limits models for               | Good to know                                         |
| -------------------- | ------------------------------- | ---------------------------------------------------- |
| Gregale AI gateway   | Each app, without a key in it   | Beta; for apps on Gregale                            |
| LiteLLM proxy        | Each virtual key, user or team  | Open source; you run it, with a database for budgets |
| Provider projects    | Each project at that provider   | No extra service; one provider only                  |
| A check in your code | Wherever you remember to add it | Fine for one app; easy to miss in the fifth          |

Checked on December 23, 2026.

**Choose LiteLLM when** your apps run in many places and you're happy to run
one more service. **Choose provider projects when** you use a single provider
and have two or three apps.

## Check it yourself

1. List your apps and the model each one uses. Look in the code, not in a
   document.
2. Set the list for one app and call a model that isn't on it.
3. Ask for a very long answer.
4. Send ten quick calls with `--rpm 5`.
5. Look at the usage page a day later and adjust the numbers.

## Sources

Gregale facts come from the run above and
[the guardrails guide](/docs/ai-gateway-guardrails). Others, checked December
23, 2026: [LiteLLM virtual keys](https://docs.litellm.ai/docs/proxy/virtual_keys),
[OpenAI rate limits](https://platform.openai.com/docs/guides/rate-limits).

## Related

- [Remove personal data from prompts](/articles/remove-personal-data-from-prompts-before-model)
- [Token limits for each user](/articles/ai-gateway-token-caps-per-user)
- [Build or buy an LLM router](/articles/build-vs-buy-llm-router)
- [Change an AI prompt without redeploying](/articles/change-ai-prompt-without-redeploying)
