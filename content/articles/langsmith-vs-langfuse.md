**Choose Langfuse when you want traces to cost little at volume, or the option
to host them yourself under an MIT license. Choose LangSmith when your team
builds with LangChain or LangGraph and uses its evaluation and deployment
tools. For 100,000 agent runs a month and five people, we calculated $136 on
Langfuse Core and $645 on LangSmith Plus. Few people and very detailed traces
narrow the gap.**

| Agent runs a month | Langfuse Core | LangSmith Plus, 1 seat | LangSmith Plus, 5 seats |
| ------------------ | ------------- | ---------------------- | ----------------------- |
| 5,000              | $29           | $39                    | $195                    |
| 20,000             | $45           | $89                    | $245                    |
| 100,000            | $136          | $489                   | $645                    |
| 500,000            | $556          | $2,489                 | $2,645                  |

## What we compared

Prices, limits and features are from both vendors' pages on 22 December 2026.
We didn't send traces to either service, so there's no comparison of search
speed or of the interfaces. Try both with your own traces for that; each has a
free plan. One run in our example is a trace with 12 steps and 2 evaluation
scores.

## Why the bills differ

### They count different things

LangSmith bills **traces and people**: $39 per seat a month, 10,000 base traces
included, then $0.005 per trace, whatever is inside it. Langfuse bills
**units**, and every trace, step and score is one. Our run is 15 units. Core
costs $29 with 100,000 units and unlimited users, then $8 per 100,000, falling
to $7 after a million.

So a simple chatbot with 3 units per run costs $45 on Langfuse for 100,000
runs, and an agent with 60 units costs $451. LangSmith is $645 for both. For one
or two people with extremely detailed traces, LangSmith can cost less.

### Retention changes the total

| Plan                | Price         | How long traces are kept                       |
| ------------------- | ------------- | ---------------------------------------------- |
| LangSmith Developer | Free, 1 seat  | 14 days for base traces                        |
| LangSmith Plus      | $39 per seat  | 14 days, or 180 for an extra $0.0025 per trace |
| Langfuse Hobby      | Free, 2 users | 30 days                                        |
| Langfuse Core       | $29           | 90 days                                        |
| Langfuse Pro        | $199          | 3 years                                        |

Some LangSmith traces are extended for you. Online evaluators and new
automation rules extend the traces they touch by default, and so do
experiments. If all 100,000 were extended, the five-seat bill would go from $645
to $895. Fourteen days is short when a customer reports a problem from last
month, so decide which traces to keep.

## Can you take your traces with you?

This matters more than the price, because traces turn into test data.

| Question                   | LangSmith                                                  | Langfuse                                      |
| -------------------------- | ---------------------------------------------------------- | --------------------------------------------- |
| Accepts OpenTelemetry      | Yes, over HTTP                                             | Yes, over HTTP only, not gRPC                 |
| Scheduled bulk export      | Enterprise only for customers who joined after Aug 3, 2026 | Pro with the $300 Teams add-on, or Enterprise |
| Export from the interface  | Not compared                                               | All plans                                     |
| Run it yourself            | Enterprise plan                                            | Yes, MIT license                              |
| Mask data before it leaves | Yes, in the SDK                                            | Yes, in the SDK                               |

Both accept OpenTelemetry, so instrument your code with it rather than with one
vendor's SDK. Then switching is a change to an address, and you can send the
same traces to both during a trial:

```yaml
# otel-collector.yaml
receivers:
  otlp: { protocols: { http: { endpoint: 0.0.0.0:4318 } } }
processors:
  attributes/remove:
    actions:
      - { key: user.email, action: delete }
exporters:
  otlphttp/langsmith:
    endpoint: https://api.smith.langchain.com/otel
    headers: { x-api-key: '${env:LANGSMITH_API_KEY}' }
  otlphttp/langfuse:
    endpoint: https://cloud.langfuse.com/api/public/otel
    headers:
      Authorization: 'Bearer ${env:LANGFUSE_SECRET_KEY}'
      langfuse-project-id: '${env:LANGFUSE_PROJECT_ID}'
      x-langfuse-ingestion-version: '4'
service:
  pipelines:
    traces:
      receivers: [otlp]
      processors: [attributes/remove]
      exporters: [otlphttp/langsmith, otlphttp/langfuse]
```

Removing personal data in the collector means neither vendor gets it. It
removes only the fields you name. An email address inside a prompt needs a
pattern check in your app.

## What self-hosting Langfuse takes

The software is free, but it's six parts: a web container, a worker container,
Postgres, ClickHouse, Redis or Valkey, and S3-compatible storage. ClickHouse is
the one most teams haven't run before. Below a few million units a month, the
cloud plan costs less than an engineer's time. Self-host for data location or
policy, not for savings.

## Which to pick

- **LangSmith** if you use LangGraph, want hosting for its agents from the same
  vendor, or have one or two people and huge traces.
- **Langfuse** if many people need access, if volume is high, or if you may
  need to host it yourself.
- **Neither yet** if you have one prompt and a few hundred calls a day. Log
  model, tokens, cost and result in your own database first.

## Verify it

Send one week of real traffic to both through the collector. Count billable
units after the week, not before. Then ask a colleague to find the trace behind
one customer complaint in each tool, and time it. Last, export the week from
both and open the file.

## On Gregale

Gregale (we run it) doesn't replace either tool. Its AI gateway, in beta on
paid plans, records calls, tokens, cost and traces for 7 days, and can forward
its log over OpenTelemetry without prompts. That's enough for cost questions.
For evaluation work and annotation, use LangSmith or Langfuse; an app on
Gregale can send traces to both. Langfuse itself needs persistent volumes for
ClickHouse, which Gregale doesn't offer.

Related: [LangGraph or CrewAI for work that needs
approval](/articles/langgraph-vs-crewai-approval), [RAG evaluation as a release
gate](/articles/rag-evaluation-metrics-release-gate) and [logging MCP tool
failures](/articles/mcp-tool-failure-logging).

Sources: our arithmetic; LangSmith [pricing](https://www.langchain.com/pricing),
[usage and
retention](https://docs.langchain.com/langsmith/usage-and-billing), [bulk
export](https://docs.langchain.com/langsmith/data-export) and
[OpenTelemetry](https://docs.langchain.com/langsmith/trace-with-opentelemetry);
Langfuse [pricing](https://langfuse.com/pricing), [billable
units](https://langfuse.com/docs/administration/billable-units),
[export](https://langfuse.com/docs/api-and-data-platform/features/export-to-blob-storage),
[OpenTelemetry](https://langfuse.com/integrations/native/opentelemetry) and
[self-hosting](https://langfuse.com/self-hosting).
