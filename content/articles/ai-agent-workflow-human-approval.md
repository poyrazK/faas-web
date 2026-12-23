**An AI agent that takes real actions, such as refunds, emails or database
writes, needs three things a plain loop doesn't give it: model and tool calls
that aren't repeated after a crash, a pause for a person before the risky
ones, and a record of what it did. Write the agent loop as a durable workflow.
Each model call and each tool call is a step, retried and recorded. Each
approval is a `waitForEvent`, which parks the run for minutes or days with no
server waiting.** We ran the agent below on Gregale on December 6, 2026: a
rate-limited model call retried, one action approved, one rejected, and an
invalid tool call failed without retries.

## Why a plain agent loop isn't enough

A loop in a request handler or a worker holds the process while the model
thinks and while a person decides. When that process restarts, the loop starts
over: the model is called again, and a refund that already went out can go out
twice. Waiting a day for an approval means storing the agent's state in a
table and writing the code that picks it up again.

In a durable workflow, a step that finished returns its saved result when the
function runs again, so the model isn't called again for a plan it already
made. A wait for approval holds no memory, no connection and no instance.

## The workflow

```js
import { defineWorkflow } from '@gregale/sdk-node/workflows';
import { chat, model, tools } from './services.js';

export const agentTask = defineWorkflow('agent_task', async (task, wf) => {
  const plan = await wf.step('plan', () => model.plan(task), {
    retry: { maxAttempts: 4, backoff: 'exponential' },
  });

  const results = [];
  for (const [i, action] of plan.actions.entries()) {
    if (action.needsApproval) {
      await wf.step('ask_approval', ({ idempotencyKey }) =>
        chat.ask(wf.runId, i, action, idempotencyKey)
      );
      const decision = await wf.waitForEvent('approval', {
        event: `decision_${i}`,
        timeout: task.approvalWindow ?? '2d',
      });
      if (!decision?.approved) {
        results.push({ tool: action.tool, skipped: decision ? 'rejected' : 'no answer' });
        continue;
      }
    }
    results.push(await wf.step('run_tool', (ctx) => tools[action.tool](action.args, ctx)));
  }

  return wf.step('summarize', () => model.summarize(task, results));
});
```

`model` is your model client (OpenAI, Anthropic or the AI SDK) and `tools`
maps tool names to functions. What the workflow does:

- **The plan is a step.** Its result, the list of actions, is recorded. A
  `429` from the model API throws, and the step retries up to 4 times with
  exponential back-off.
- **Each tool call is a step.** In a loop the names repeat, so Gregale records
  `run_tool`, `run_tool#2`, `run_tool#3`. Each gets its own idempotency key,
  such as `workflow/<run-id>/run_tool#2`. Pass it to the payment or email API.
- **A tool that must not retry** throws `NonRetryableError`, for example when
  the model proposes a refund of 0. The step fails at once and the run fails
  with that message.
- **Each approval has its own event name**, `decision_0`, `decision_1` and
  so on, from the action's position in the plan. A wait takes the next event
  of its name, in arrival order, and a `null` means the timeout passed with
  no answer. A wait that times out consumes nothing, so with one shared
  `decision` name, a reviewer who clicks after the first wait timed out would
  answer the second action instead. A name per action means a late click can
  only reach the action it was about.

The workflow is served from your app with `serveWorkflows`, as in
[Durable workflows in Node.js](/articles/durable-workflows-nodejs). Python and
Go have the same operations; see [Python](/articles/durable-workflows-python-fastapi)
and [Go](/articles/durable-workflows-go).

## Send the decision

The `ask_approval` step posts the action, its index and the run ID to Slack
or your admin page. When the reviewer clicks a button, your handler sends
that action's event to the run:

```js
await fetch(`https://api.gregale.dev/v1/workflows/runs/${runId}/events`, {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${process.env.GREGALE_API_KEY}`,
    'Content-Type': 'application/json',
    'Idempotency-Key': `decision-${runId}-${actionIndex}`,
  },
  body: JSON.stringify({
    event_name: `decision_${actionIndex}`,
    payload: { approved: true, by: reviewer },
  }),
});
```

From a terminal it is one command:

```bash
gregale workflow events RUN_ID decision_1 --payload '{"approved":true,"by":"lena@example.com"}'
```

Keep the API key in your app's secrets. Don't give it to the model as a
tool.

## Tested on Gregale, December 6, 2026

In our test the model and the tools were stubs that logged each call. The
test covers the workflow around the model, not the model itself.

These runs used one shared `decision` event name. On December 16, 2026,
after a reader pointed out that a late click could answer the wrong action,
we switched the code above to one name per action. We checked the new
version with the SDK's local runner (`runWorkflowLocally`) and against how
Gregale matches events to waits, not with a new hosted run.

**Run 1: one action approved, one rejected.** The plan had three actions:
look up the order, refund $49.00 (needs approval), email the customer (needs
approval).

```text
STEP NAME             STATUS           ATTEMPT   CREATED AT
plan                  succeeded        1         2026-12-06T15:17:14Z
run_tool              succeeded        1         2026-12-06T15:17:14Z
ask_approval          succeeded        1         2026-12-06T15:17:14Z
approval              awaiting_event   0         2026-12-06T15:17:14Z
```

- We approved at 15:17:31. The refund step ran at 15:17:34 and the run moved
  on to ask about the email.
- We rejected the email at 15:17:55. The run finished at 15:17:56 with
  `[lookup_order, issue_refund, {email_customer: rejected}]`.
- The plan and the refund each ran twice: the platform returned a 503 for a
  call after the app had already run it, and Gregale called again 5 seconds
  later. Both refund calls carried the same idempotency key,
  `workflow/2f2f5159-…/run_tool#2`, so a payment API that deduplicates on it
  refunds once. Plan for at-least-once.

**Run 2: a rate-limited model and a bad tool call.** The stub model answered
"429" for the first 8.5 seconds, and the plan asked for a refund of 0.

```text
ATTEMPT   STATUS      STARTED AT              NEXT ATTEMPT
1         retrying    2026-12-06T15:18:02Z    2026-12-06T15:18:03Z
  error: model API answered 429
2         retrying    2026-12-06T15:18:03Z    2026-12-06T15:18:05Z
  error: model API answered 429
3         succeeded   2026-12-06T15:18:11Z    -
```

After we approved the refund, `run_tool#2` failed on its first attempt with
`refund amount 0 is invalid` and was not retried. The run ended `failed` with
that as its last error.

## Limits that matter for agents

| Limit                                     | Value                                             |
| ----------------------------------------- | ------------------------------------------------- |
| Operations per run (steps, sleeps, waits) | 1,000                                             |
| Recorded results per run                  | 1.5 MiB; store long transcripts in object storage |
| Results returned by one call              | 960 KiB of JSON                                   |
| Longest approval wait                     | 30 days on Hobby, 90 on Pro, 365 on Scale         |
| Runs waiting at once, per app             | 100 on Hobby, 1,000 on Pro, 10,000 on Scale       |

A model call runs inside the workflow handler's call, so it has to finish
within the `timeout` you set under `code:` in `gregale.yaml`. Set it above
your slowest model call; the plan's step timeout caps it (10 minutes on Hobby,
30 on Pro, 2 hours on Scale).

## How other engines handle it

Checked on each vendor's pages on December 6, 2026:

- **Vercel Workflow** waits with hooks, which code outside the run resumes
  by token. Vercel notes that a token "doesn't authenticate the sender".
  Steps retry 3 times by default, 4 attempts in total.
- **Cloudflare Workflows** waits with `step.waitForEvent`, up to 365 days
  (default 24 hours). A timed-out wait throws, and the instance fails unless
  you catch it.
- **Inngest** waits with `step.waitForEvent()`, completed by an event your
  app sends to Inngest.

On Gregale the workflow and its tools run in your own app, and the app is
billed only for the seconds it is awake. Workflows are on Hobby ($10 a
month) and above. For approval steps outside agents, see
[Add a human approval step to a workflow](/articles/workflow-human-approval-step).
If you build with an agent framework, see how [LangGraph and
CrewAI](/articles/langgraph-vs-crewai-approval) recover when a process stops
during approval. For a visual flow, compare [n8n and
LangGraph](/articles/n8n-vs-langgraph-human-approval).

## Sources

[Vercel Workflow concepts](https://vercel.com/docs/workflows/concepts),
[Cloudflare Workflows events](https://developers.cloudflare.com/workflows/build/events-and-parameters/),
[Inngest waitForEvent](https://www.inngest.com/docs/reference/functions/step-wait-for-event),
read on December 6, 2026. Gregale: [code-first workflows](/docs/code-workflows),
[plans](/docs/plans).

This guide is about an agent inside your product. For a coding agent that deploys your code, see [human approval before an AI agent changes production](/articles/ai-agent-production-approval).
