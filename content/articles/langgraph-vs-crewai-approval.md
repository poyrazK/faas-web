**Both LangGraph and CrewAI can wait days for a person's approval and continue
in a new process. Pick LangGraph when a step must be recoverable after a crash:
in our test it continued at the step that failed. Pick CrewAI Flows when you
want less code around approvals and can rebuild a failed run yourself: after a
crash in the last step, our CrewAI run couldn't be resumed from its saved
approval. In both, the final action needs its own protection against running
twice.**

| What we did                                    | LangGraph 1.3.5                     | CrewAI 1.15.54 Flows                         |
| ---------------------------------------------- | ----------------------------------- | -------------------------------------------- |
| Stopped the process while waiting for approval | Continued in a new process          | Continued in a new process                   |
| Notification sent just before the pause        | **Sent twice**, once more on resume | Sent once                                    |
| Clicked "approve" again after the run ended    | Nothing happened                    | Error: no pending feedback found             |
| Crashed while publishing                       | Continued at the publish step       | **Saved approval was gone**; couldn't resume |
| Saved history of the run                       | 7 checkpoints                       | 2 saved states                               |

## What we tested

On 22 December 2026 we built the same process in both: draft a policy, ask
legal, ask finance, publish. Each step ran in a new Python 3.12 process on a
laptop, with SQLite for storage. No model was called: the drafts were fixed
text and each answer matched one of the allowed outcomes. This tests pausing
and resuming, not how well agents write.

## Why they behave differently

### LangGraph repeats the step that paused

LangGraph saves the state after every step. `interrupt()` pauses inside a step,
and when you resume, that step runs again **from its first line**. Anything
before the `interrupt()` happens twice:

```python
def ask_legal(state):
    send_email("legal@example.com", state["draft"])   # runs again on resume
    answer = interrupt({"question": "Approve?", "draft": state["draft"]})
    return {"legal": answer}
```

Put the email in a step of its own before the pause:

```python
def notify_legal(state):
    send_email("legal@example.com", state["draft"])
    return {}

def ask_legal(state):
    return {"legal": interrupt({"question": "Approve?", "draft": state["draft"]})}

graph.add_edge("draft", "notify_legal")
graph.add_edge("notify_legal", "ask_legal")
```

It's documented, and it's still the bug we'd expect to see first in review.

### CrewAI treats approval as a finished step

In a CrewAI flow, a method returns its result and the `@human_feedback`
decorator asks for a decision about it. The provider that sends the request
runs once. On resume, the answer selects the next method. This is close to how
people describe the process, and there's no hidden repeat.

The saved approval is removed when it's used. That's why the crash hurt: the
approval had been used, the publish step hadn't finished, and
`Flow.from_pending()` had nothing to load. We also tried CrewAI's checkpoints
with one setting, a checkpoint after each finished method. Restoring the latest
one ran the draft again and asked legal a second time. Other settings may do
better, so test yours.

### A crash is not the same as a pause

Both frameworks handle the planned wait well. The difference appears when the
process stops at an unplanned moment, which includes every deploy. LangGraph
continued at the publish step when we called it again with the same thread ID
and no input. The publish step had then started twice, so it needs a key:

```sql
insert into published_policies (run_id, version, body)
values ($1, $2, $3)
on conflict (run_id) do nothing;
```

## Approval needs more than a pause

Neither framework decides who may approve. Whatever you choose, your app must:

- check that the person clicking has the role, on the server;
- save who approved, when, and a hash of the exact text they saw;
- refuse the approval if the draft changed since then;
- set a deadline, with a reminder and a default of "no".

Send the reviewer a link to a page, not a link that approves when opened. Some
mail scanners open every link.

## Which to pick

| Your situation                                       | Pick                                 |
| ---------------------------------------------------- | ------------------------------------ |
| Long runs with paid steps you can't afford to repeat | LangGraph                            |
| Branches, loops and several pauses in one run        | LangGraph                            |
| A few steps, one or two approvals, a small team      | CrewAI Flows                         |
| Several role-based agents that work together         | CrewAI, with a flow around the crew  |
| Two steps and one approval                           | Neither: a table and a status column |

The last row is worth a second look. If an agent writes a draft and a person
approves it, a `pending` row and a button do the job, and there's no framework
to upgrade.

For production, replace SQLite. LangGraph has a [Postgres
checkpointer](/articles/langgraph-postgres-checkpointer-resume); CrewAI lets you
write your own storage class.

## Verify it

Run your process to the approval, stop it, start it again and approve. Then do
it once more and kill the process in the middle of the last step. Count four
things: notifications sent, model calls paid for, actions done and approvals
asked. Then click the approval link twice. Do this again after each framework
upgrade, because the behavior above belongs to the versions we ran.

## On Gregale

Both frameworks run on Gregale (we run it) as a normal Python app. The app
pauses about a second after its last request, so a run that waits three days
for finance uses no compute meanwhile, and the click on "approve" wakes it. Keep
state in Postgres, since local files don't survive a restart. One request may
last up to 5 minutes on Pro and 15 on Scale; longer steps need to be split. If
you already have an always-on server, either framework works there without any
of this.

Related: [an agent workflow that waits for
approval](/articles/workflow-human-approval-step#approvals-inside-an-ai-agent), [n8n vs LangGraph for
approvals](/articles/n8n-vs-langgraph-human-approval), [LangGraph's Postgres
checkpointer](/articles/langgraph-postgres-checkpointer-resume) and [LangSmith
vs Langfuse](/articles/langsmith-vs-langfuse).

Sources: our measurements; LangGraph
[interrupts](https://docs.langchain.com/oss/python/langgraph/interrupts) and
[persistence](https://docs.langchain.com/oss/python/langgraph/persistence);
CrewAI [human feedback in
flows](https://docs.crewai.com/en/learn/human-feedback-in-flows) and
[checkpointing](https://docs.crewai.com/en/concepts/checkpointing).
