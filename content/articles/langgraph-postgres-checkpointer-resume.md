**To let a LangGraph run survive a restart, compile the graph with
`PostgresSaver`, give every run a stable `thread_id`, and after the
restart call the graph again with the same `thread_id`:
`Command(resume=…)` for a run waiting at an `interrupt()`, or `None` for a
run that was cut off mid-way. LangGraph saves a checkpoint after each node,
so a killed node runs again from its start: keep side effects inside a
node idempotent.**

```python
from langgraph.checkpoint.postgres import PostgresSaver
from langgraph.types import Command, interrupt

def review(state):
    decision = interrupt({"question": f"Send the {state['topic']} summary?"})
    return {"decision": decision}

with PostgresSaver.from_conn_string(DATABASE_URL) as checkpointer:
    checkpointer.setup()                      # once: creates the tables
    graph = builder.compile(checkpointer=checkpointer)
    config = {"configurable": {"thread_id": "invoices-2026-12"}}

    state = graph.get_state(config)
    if state.next and any(t.interrupts for t in state.tasks):
        graph.invoke(Command(resume="approved"), config)   # answer the interrupt
    elif state.next:
        graph.invoke(None, config)                         # continue a cut-off run
```

## What we saw

LangGraph 1.3.5 with langgraph-checkpoint-postgres 3.3.0, psycopg 3.3.10
and PostgreSQL 16, on 20 December 2026. The graph ran `plan`, `draft` and
`review`, where `review` called `interrupt()` to ask for approval. Each
node logged when it ran.

The first process started two threads. Thread `t1` ran to the interrupt.
Thread `t2` entered `draft`, which took 30 seconds, and we killed the
process with `SIGKILL` 4 seconds in, as a crashed or replaced instance
would be. A new process then read both threads back:

| Thread | `get_state` in the new process              | What we did                          | Result                                                     |
| ------ | ------------------------------------------- | ------------------------------------ | ---------------------------------------------------------- |
| `t1`   | `next=('review',)`, interrupt pending       | `invoke(Command(resume="approved"))` | `review` ran with `approved`; done                         |
| `t2`   | `next=('draft',)`, `steps=['plan:refunds']` | `invoke(None)`                       | `draft` ran again from its start, then stopped at `review` |
| `t2`   | interrupt pending                           | `invoke(Command(resume="rejected"))` | Done, with `rejected`                                      |

`plan` ran once per thread. `draft` on `t2` started twice: the killed run
never finished it, so the last checkpoint was the one after `plan`, and
the new process redid the whole node. Each thread kept only its own steps.

Each thread ended with 5 checkpoints. The tables held 10 rows in
`checkpoints`, 10 in `checkpoint_blobs` and 24 in `checkpoint_writes`.

We ran the same sequence through PgBouncer 1.26.1 in transaction mode, with
a pool of 2 server connections: `setup()`, start, resume, and three
threads at once all worked.

## Why runs don't resume

### 1. No checkpointer, or one in memory

Without a checkpointer, an `interrupt()` has nowhere to save the run.
`InMemorySaver` (or `MemorySaver`) keeps checkpoints in the process,
so a restart loses them; LangGraph's persistence docs list this among
common issues.

### 2. A new `thread_id`

The `thread_id` is how LangGraph finds the saved state. Generate it once,
store it with the conversation or job, and pass the same one when you
resume. A fresh id starts a fresh run.

### 3. Work inside a node repeats

Checkpoints are written between nodes. A node killed mid-way, or a node
resumed after an `interrupt()`, runs again from its first line. LangGraph's
interrupts docs say side effects before an `interrupt()` should be
idempotent. Split slow or costly work into its own node, and give external
calls an idempotency key.

### 4. Connection settings

The checkpointer's README says to call `.setup()` the first time, and that
a connection you create yourself needs `autocommit=True` and
`row_factory=dict_row`. `from_conn_string` sets both, and also turns off
psycopg's automatic prepared statements (`prepare_threshold=0`).

## Checkpointers compared

Checked 20 December 2026, against LangGraph's persistence docs:

| Checkpointer    | Survives a restart | Several processes | Use for           |
| --------------- | ------------------ | ----------------- | ----------------- |
| `InMemorySaver` | No                 | No                | Tests, notebooks  |
| `SqliteSaver`   | Yes, on one disk   | One machine       | Local development |
| `PostgresSaver` | Yes                | Yes               | Production        |

Checkpoints accumulate on long threads; the docs suggest pruning old ones
or setting a retention policy.

## On Gregale

Attach a managed PostgreSQL database and pass its URL to
`PostgresSaver.from_conn_string`. The pooled `read_write` URL runs through
a transaction-mode pooler, which the checkpointer handled in our PgBouncer
test. Run `setup()` in your [release task](/docs/postgres-migrations),
since the tables only need creating once. An app parks when idle and a
deploy replaces instances, so an interrupted run is the normal case: resume
it by `thread_id` from the next request. Raise the app's request timeout if
one graph run takes longer than 30 seconds to start answering (up to 1, 5
or 15 minutes on Hobby, Pro and Scale), or stream its progress.

Related: [streaming LangGraph from FastAPI with reconnects](/articles/langgraph-streaming-fastapi-reconnect),
[LangGraph vs CrewAI for approvals](/articles/langgraph-vs-crewai-approval),
[retrying a failed workflow step](/articles/retry-failed-workflow-step),
[API idempotency keys](/articles/api-idempotency-key)
and [deploying FastAPI with SSE streaming](/articles/websockets-sse-scale-to-zero#streaming-a-short-answer-from-fastapi).

Sources: LangGraph's [persistence docs](https://docs.langchain.com/oss/python/langgraph/persistence),
[interrupts docs](https://docs.langchain.com/oss/python/langgraph/interrupts)
and the [langgraph-checkpoint-postgres README](https://github.com/langchain-ai/langgraph/tree/main/libs/checkpoint-postgres),
checked 20 December 2026. Results reproduced locally with LangGraph 1.3.5,
langgraph-checkpoint-postgres 3.3.0, psycopg 3.3.10, PostgreSQL 16.15 and
PgBouncer 1.26.1.
