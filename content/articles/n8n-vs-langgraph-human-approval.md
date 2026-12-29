**Both can pause for a person, survive a restart and continue. Pick n8n when the
approval sits between business apps and people want to see the flow: its saved
run is also the record of what happened. Pick LangGraph when the agent's logic
is code and a crash must not lose the approval. In our test, n8n could not
continue after a crash in the last step, and LangGraph could.**

| What we did                                   | n8n 2.50.18                          | LangGraph 1.3.5                 |
| --------------------------------------------- | ------------------------------------ | ------------------------------- |
| Stopped everything while waiting for approval | Continued after the restart          | Continued in a new process      |
| Notification before the pause                 | Sent once                            | **Sent twice**, again on resume |
| Clicked "approve" twice                       | Second click refused (409)           | Second call did nothing         |
| Crashed while publishing                      | **Marked crashed**, approve refused  | Continued at the publish step   |
| Publish step started                          | Once                                 | Twice                           |
| History                                       | One execution with every step's data | 7 saved checkpoints             |
| Who may approve                               | You add it                           | You add it                      |

## What we tested

On 22 December 2026, on a laptop, once each: draft a text, notify a reviewer,
wait for approval, publish. No model was called, because we wanted to test the
pause and not the writing.

- **n8n 2.50.18** in queue mode with Postgres and Redis. The flow used a Wait
  node with a resume URL. We killed the main process and the workers with
  `kill -9` during the wait, and in a second run during "publish".
- **LangGraph 1.3.5** in Python with SQLite, from the same day's test of
  [LangGraph and CrewAI](/articles/langgraph-vs-crewai-approval). Its flow had
  two approvals, legal and finance.

n8n 3 is out and needs Docker, which we couldn't use. Repeat the crash test on
your version.

## Why they recover differently

### The planned pause works in both

For waits of 65 seconds or more, n8n's Wait node writes the run to the database
and frees the worker. A request to the resume URL loads it and goes on with the
next node. The notification node had finished before, so it wasn't repeated.

LangGraph saves a checkpoint after each node. `interrupt()` pauses **inside** a
node, and on resume that node runs again from its first line. An email sent
before the pause goes out twice. Put it in its own node.

### The crash after the approval

This case matters most. The reviewer clicked, the approval was used, and the
process died during "publish".

- **n8n** marked the run as crashed. A second click on the approval link got a 409. Someone has to find the run and repeat the work by hand. We didn't test
  whether n8n's "Retry execution" can continue such a run.
- **LangGraph** continued at the publish node when we called it again with the
  same thread ID. "Publish" then started a second time, so it needs a key that
  refuses duplicates.

One loses time, and the other can publish twice. In n8n, add an alert for
crashed runs. In LangGraph, add the key, and something that finds threads which
stopped:

```sql
insert into published (run_id, body) values ($1, $2)
on conflict (run_id) do nothing;
```

### Approval history

In n8n, a reviewer can open the execution and see each step's input and output.
Cloud plans delete old executions, after 7 days on Starter and 30 on Pro, and
self-hosted n8n also removes old ones by default. LangGraph keeps its
checkpoints until you delete them, but they are data for programs, and nobody in
legal will read them.

Neither is an audit record. Save who approved, when, and the exact text in a
table of your own.

## What a run costs

|                         | n8n                                     | LangGraph                               |
| ----------------------- | --------------------------------------- | --------------------------------------- |
| Software                | Community Edition free for internal use | Free, MIT license                       |
| Hosted                  | 20 euros for 2,500 runs: 0.8 cents each | Your server, or LangSmith by usage      |
| Self-hosted minimum     | About $31: a 2 GB server and Postgres   | An app and a small Postgres             |
| A run that waits a week | Counts as one execution                 | A few rows in the database              |
| Your code               | Little; the approval link is built in   | An approval page, reminders and a login |
| Model calls             | Same in both                            | Same in both                            |

At a few hundred approvals a month, hosting is a rounding error for both. The
real price is the week a developer needs for LangGraph's approval page, compared
with an afternoon in n8n. Those two are our estimates.

n8n also has a ready approval step for agent tools: the agent waits until
someone agrees in Slack or a chat before it runs a chosen tool.

## Which to pick

| Your agent                                        | Pick                                               |
| ------------------------------------------------- | -------------------------------------------------- |
| Drafts replies that support approves in Slack     | n8n                                                |
| Connects five business apps with one model call   | n8n                                                |
| Loops, branches and tools with tests in your repo | LangGraph                                          |
| Is part of your own product's interface           | LangGraph                                          |
| Moves money after the approval                    | A durable workflow engine, or LangGraph with a key |

They also combine well: n8n receives the event and asks the person, and calls
your LangGraph service for the thinking.

## Verify it

Start a run, stop every process during the wait, then approve. Next, kill the
process during the final step. Count the notifications and publishes, and check
who gets an alert.

## On Gregale

A LangGraph service fits Gregale (we run it): the app sleeps while the approval
is open, and the state stays in Postgres. n8n doesn't fit, since its schedules
need a process that stays on. If the flow is mostly "wait for a person, then do
one thing safely", our code-first workflows cover it without LangGraph. They are
a preview on Hobby and above, and can wait 30 days on Hobby.

Related: [add human approval to an AI agent's
workflow](/articles/workflow-human-approval-step#approvals-inside-an-ai-agent), [continue a LangGraph run
from Postgres](/articles/langgraph-postgres-checkpointer-resume) and [LangGraph
vs CrewAI for approvals](/articles/langgraph-vs-crewai-approval).

Sources: our tests; n8n on the [Wait
node](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.wait/),
[approval for agent
tools](https://docs.n8n.io/build/integrate-ai/ai-examples/human-in-the-loop-for-tools), [saved
executions](https://docs.n8n.io/deploy/use-n8n-cloud/configure-cloud/manage-your-data) and
[prices](https://n8n.io/pricing/); LangGraph on
[interrupts](https://docs.langchain.com/oss/python/langgraph/interrupts);
[LangSmith prices](https://www.langchain.com/pricing). Checked 22 December 2026.
