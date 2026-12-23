**Put both models behind one address, send one call in ten to the new model, and
compare errors, speed and cost before you switch.** Your app keeps calling the
same address, so you can move the share up or down without a release. With an AI
route on Gregale (we make it) one command starts the trial. In our run a new
model that always failed was removed by itself within a minute, and none of 200
calls from the app got an error. The AI gateway is in beta on Hobby, Pro and
Scale.

```sh
gregale ai routes canary <route-id> --position 2 --percent 10 \
  --min-calls 50 --window 30
gregale ai routes canary <route-id> status
gregale ai routes canary <route-id> promote    # or: stop
```

## What a benchmark can't tell you

A new model is announced. It costs less and scores higher. Then you
switch, and your summaries come back in a different format, or the slowest
answers take twice as long. Public scores say little about your prompts.

A test set of your own questions is the first step. The second step is real
traffic, because users write things that nobody puts in a test set. Ten percent
is enough to learn from and small enough to survive.

## Create a route with two models

```sh
gregale ai routes create --name support --format openai \
  --target <integration-id>:gpt-5-mini \
  --target <integration-id>:gpt-5-nano
```

The first target answers all calls. The second one waits in line and helps out
if the first one fails. Point the app at the route once, and later model changes
don't touch the app.

The two targets can belong to different providers. A route in OpenAI format
translates chat completions for Anthropic, Gemini and others.

## Start the trial and read the numbers

`canary` sends the share you name to the target in position 2. After some time,
`status` and `stats` show both side by side. Look at three things:

| Number                 | What it tells you                                         |
| ---------------------- | --------------------------------------------------------- |
| Errors                 | The new model refuses your parameters or is overloaded    |
| Time to the first byte | Whether people wait longer before they see text           |
| Cost per call          | The real price, with your prompts and your answer lengths |

Cost per call matters more than the price list. A model with a lower price per
token can write longer answers.

These numbers don't measure whether an answer is right. Read twenty answers from
each model on the same day. Or let a third model compare them before the trial
starts:

```sh
gregale ai evaluate <route-id> --position 2 --judge <integration-id> \
  --judge-model gpt-5 --canary-percent 10
```

## Let it stop by itself

A trial that needs a person to watch it will be forgotten on a Friday. The
gateway compares the new target with the current one as soon as it has
`--min-calls` calls within the `--window`, in minutes. If the new one has
clearly more errors, or is slower than you allow, the share goes back to zero.

With few calls, a wider window is better than a lower minimum. Two errors in
five calls prove nothing.

## Things that spoil the comparison

- **Conversations.** The share is per call. One chat can get answers from both
  models. For a chat product, choose the model per conversation in your code.
- **Caching.** Providers charge less for repeated prompt parts. A model with 10%
  of the calls has fewer repeats, so it can look more expensive than it will be.
- **Different settings.** Some models ignore or refuse a parameter such as
  `temperature`. Check that both get the settings you think they get.

## What we tested

We ran this on production on December 23, 2026, with a small Node.js app. A
stand-in played both models, so the speed says nothing about real models:

- At 10%, 200 calls were split into 178 for the first model and 22 for the
  second.
- `status` showed errors, time to the first byte and cost for both. With the
  price list of the two model names, the mean cost per call was $0.00046 and
  $0.00009.
- `promote` made the second model the first one. The app wasn't restarted.
- Then we added a model that always failed and gave it 20%. All 200 calls from
  the app were answered, because the route tried the first model after each
  failure. All 25 trial calls failed, and the trial was rolled back by itself
  within a minute.

We didn't test two real providers, and we didn't run `evaluate`.

## How the options compare

| Option                  | Splits calls                      | Good to know                                                    |
| ----------------------- | --------------------------------- | --------------------------------------------------------------- |
| Gregale AI route        | By percent, with automatic stop   | Beta; for apps and tokens on Gregale                            |
| LiteLLM router          | By a `weight` on each deployment  | Open source; you run it and watch the numbers yourself          |
| Langfuse labels         | Your code picks a label at random | Compares versions of a prompt, with cost and scores             |
| A random number in code | However you write it              | Free and simple; you build the comparison and the stop yourself |

Checked on December 23, 2026.

**Choose LiteLLM when** you already run it or your apps live in many places.
**Choose the random number when** you have one call in one app and look at the
logs anyway.

## Check it yourself

1. Put your current model behind a route and check that nothing changed.
2. Add the new model as the second target.
3. Start at 10% on a quiet weekday.
4. Add a target with a wrong model name and watch the trial stop.
5. Read twenty answers from each model before you promote.

## Sources

Gregale facts come from the run above and
[the model canaries guide](/docs/ai-gateway-model-canaries). Others, checked
December 23, 2026: [LiteLLM routing](https://docs.litellm.ai/docs/routing),
[Langfuse A/B testing](https://langfuse.com/docs/prompt-management/features/a-b-testing).

## Related

- [Change an AI prompt without redeploying](/articles/change-ai-prompt-without-redeploying)
- [Build or buy an LLM router](/articles/build-vs-buy-llm-router)
- [Use evaluation scores as a release gate](/articles/rag-evaluation-metrics-release-gate)
