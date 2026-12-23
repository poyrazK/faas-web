**Track four numbers before you release a change to a RAG app: whether the right
document was found, whether the answer is supported by it, whether the app says
"I don't know" when nothing fits, and the cost and time per answer. Never use
one average. In our example, a release looked 3.7 points better overall, while
its answers from outdated documents got 26.7 points worse. And use at least 200
questions: with 50, a gate that blocks a 5-point drop stopped one in five
releases that hadn't changed at all.**

| Question type                  | Questions | Release A | Release B | Change | 95% range     |
| ------------------------------ | --------- | --------- | --------- | ------ | ------------- |
| All                            | 240       | 83.3%     | 87.1%     | +3.7   | -2.5 to +10.4 |
| Has an answer                  | 180       | 80.6%     | 92.8%     | +12.2  | +5.6 to +18.9 |
| An old document says otherwise | 30        | 90.0%     | 63.3%     | -26.7  | -46.7 to -6.7 |
| No document has the answer     | 30        | 93.3%     | 76.7%     | -16.7  | -36.7 to +3.3 |

## What we modeled

On 22 December 2026 we simulated two releases on 240 marked questions, with
success rates we chose, and calculated the ranges by resampling 4,000 times. No
model or retrieval system was tested. The example shows how a real gain on
common questions can hide a loss on rare ones, and how much noise a small set
has.

## The metrics that decide a release

| Metric           | What it asks                                              | How to measure it                  |
| ---------------- | --------------------------------------------------------- | ---------------------------------- |
| Retrieval recall | Is the marked document among those sent to the model?     | Compare IDs; no model needed       |
| Groundedness     | Is each claim in the answer supported by those documents? | A judge model, checked by a person |
| Correct refusal  | Does it decline when no document has the answer?          | Marked questions with no source    |
| Freshness        | Does it use the current document, not the replaced one?   | Marked pairs of old and new        |
| Cost and time    | What do the median and slowest 5% of answers take?        | Your logs                          |

### Measure retrieval by itself

If the right document wasn't found, no prompt can fix the answer. Recall needs no
judge, costs almost nothing and gives the same result each time, so run it on
every commit. Run the judge only when recall holds.

### Judges need checking too

A model that grades answers makes mistakes and tends to like long answers. Mark
50 answers yourself and compare. If you and the judge agree on fewer than nine
in ten, fix its instructions before you let it block a release. Keep the judge
model and its prompt fixed. When either changes, grade the old release again.

## Build a set that can catch a bad release

240 questions are a few days of work. Take them from real logs, with personal
data removed:

- **180 with an answer**, across your main topics, each with the ID of the
  document that answers it.
- **30 where an older document disagrees**, for example last year's refund
  period. Leave both documents in the index.
- **30 with no answer** in your documents, including some that sound close.

Add one question each time a user reports a wrong answer. Keep 40 questions
aside that nobody looks at while tuning, or the set slowly becomes a list of
things you've already fixed.

## How big must it be?

We simulated a gate that blocks a release when the score falls 5 points or more,
starting from 90%:

| Questions | Blocks a release that didn't change | Catches a real 10-point drop |
| --------- | ----------------------------------- | ---------------------------- |
| 50        | 20.6%                               | 77.6%                        |
| 100       | 15.2%                               | 88.7%                        |
| 200       | 5.1%                                | 93.2%                        |
| 400       | 1.1%                                | 97.4%                        |
| 800       | 0.1%                                | 99.9%                        |

With 50 questions, people soon learn to run the gate again until it passes, and
then it protects nothing. If 200 is too many, use the set to find examples for
a person to read, not as an automatic gate.

Our groups of 30 are small as well, which is why their ranges are so wide. The
range for outdated documents stays below zero, so that loss is real. The range
for "no answer" includes zero: that's a reason to add questions, not proof of a
problem.

## A gate you can start with

```yaml
# rag-gate.yaml: block the release when any rule fails
retrieval_recall_at_8: { min: 0.92, max_drop: 0.03 }
grounded: { min: 0.90, max_drop: 0.05 }
superseded_correct: { min: 0.85 }
refuses_without_source: { min: 0.90 }
p95_seconds: { max: 6 }
cost_per_answer_usd: { max_increase: 0.20 } # 20%
```

Set the minimums from your current release, not from an ideal. Each rule names
one group, so a failure tells you where to look. Compare both releases on the
same questions, on the same day, against the same documents.

## Which to pick

- **Recall only** while you change splitting, indexes or [embedding
  models](/articles/embedding-models-for-rag-switch).
- **The full gate** for changes to prompts, answer models or ranking.
- **A canary as well** for model changes. A fixed set can't show questions you
  haven't seen.
- **A library such as Ragas** when you want ready-made metrics. You still need
  your own marked questions; no library can supply those.

## Verify it

Test the gate before you trust it. Run the same release twice: it must pass.
Then break something on purpose. Remove the current refund policy from a test
index and leave the old one, and the freshness rule must fail. Swap in a prompt
that always answers, and the refusal rule must fail.

## On Gregale

Gregale (we run it) can hold a release on one part of this. Its AI gateway, in
beta on paid plans, has a release gate for cost per call and can compare a new
model on up to 50 recorded calls with a judge before it starts a canary:

```sh
gregale release gate create --app my-api --name ai-cost \
  --ai cost_per_call --max-increase 30
```

It has no marked set for retrieval, and 50 calls are a smoke test by the numbers
above. Run your own evaluation in CI, then deploy if it passes. A [pull request
preview](/docs/preview-environments) gives you a running copy to test before you
merge.

Related: [separate RAG ingestion from live
questions](/articles/rag-deployment-architecture-ingestion), [roll back an
agent's code, prompt and model](/articles/roll-back-ai-agent-code-prompt-model)
and [LangSmith vs Langfuse](/articles/langsmith-vs-langfuse).

Sources: our simulation; Ragas [list of
metrics](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/);
Gregale docs on [model canaries](/docs/ai-gateway-model-canaries).

After the evaluation, [try the new model on 10% of traffic](/articles/try-new-ai-model-on-10-percent-of-traffic) before you switch.
