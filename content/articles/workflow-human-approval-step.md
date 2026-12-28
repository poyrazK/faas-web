**To pause a workflow until a person approves, put a wait-for-event step
between the step that proposes the action and the step that does it. On
Gregale that is `wf.waitForEvent('refund_approval', { event: 'approved',
timeout: '7d' })` (Python `wait_for_event`, Go `faas.WorkflowWaitForEvent`).
The run parks with no instance held, for up to 30 days on Hobby, 90 on Pro and
365 on Scale. `gregale workflow events RUN_ID approved --payload '{...}'`
resumes it with the payload. If the timeout passes first, you get `null` and
can take the expired branch.** The same pattern works for an AI agent that
proposes a refund, a deploy or an email, and waits for a person to say yes.

## The workflow

Node:

```js
import { defineWorkflow } from '@gregale/sdk-node/workflows';

export const refundRequest = defineWorkflow('refund_request', async (req, wf) => {
  const proposal = await wf.step('propose', () => ({
    order: req.orderId,
    amountCents: req.amountCents,
    reason: req.reason,
  }));
  await wf.step('notify_reviewer', ({ idempotencyKey }) =>
    slack.post(`Refund ${proposal.order}: run gregale workflow events ${wf.runId} approved`, {
      idempotencyKey,
    })
  );
  const decision = await wf.waitForEvent('review', { event: 'approved', timeout: '7d' });
  if (!decision) return { outcome: 'expired' };
  await wf.step('refund', ({ idempotencyKey }) =>
    payments.refund(proposal.order, proposal.amountCents, { idempotencyKey })
  );
  return { outcome: 'refunded', approvedBy: decision.by };
});
```

Python:

```python
decision = await wf.wait_for_event("review", event="approved", timeout="7d")
if decision is None:
    return {"outcome": "expired"}
```

Go:

```go
decision, ok, err := faas.WorkflowWaitForEvent[Decision](wf, "review",
	faas.WorkflowWaitOptions{Event: "approved", Timeout: 7 * 24 * time.Hour})
if err != nil {
	return nil, err
}
if !ok {
	return map[string]string{"outcome": "expired"}, nil
}
```

Declare the workflow in `gregale.yaml` with a `code` entry, deploy, and start a
run:

```yaml
workflows:
  - name: refund_request
    trigger:
      type: manual
    code:
      run: refund_request
```

```bash
gregale workflow run refund_request --app shop --input '{"orderId":"1001","amountCents":4200,"reason":"damaged"}'
```

## Approve, reject or let it expire

The reviewer, or your admin backend, sends the event:

```bash
gregale workflow events RUN_ID approved --payload '{"by":"support@example.com"}'
```

The API equivalent is `POST /v1/workflows/runs/{id}/events`, called with your
account's API credentials and a stable `Idempotency-Key`. The payload becomes
the return value of the wait.

- **Reject:** send the same event with `{"approve": false}` and branch on
  it, so one wait covers both answers.
- **Early events are kept.** An event sent before the run reaches its wait is
  kept for that wait.
- **One event per wait.** Each wait for a name consumes one event of that name,
  in arrival order. A wait that times out consumes nothing.
- **Timeout:** without one, the wait lasts the plan's maximum: 30 days on
  Hobby, 90 on Pro, 365 on Scale.
- **Reserved shape:** the exact payload `{"timeout":true}` is reserved for
  internal timeouts; wrap your data if it could look like that.

Workflows declared as a step list in `gregale.yaml`, rather than in code, have
a `wait_for_callback` step instead. It has a one-time callback ID, a `timeout`
and an `on_timeout` handler. See
[event-driven workflows](/docs/event-driven#wait-for-a-callback).

## Tested on Gregale, December 6, 2026

A FastAPI app charged an order, slept 2 minutes, then waited for `approved`
with a 15-minute timeout. Its step list while it waited:

```text
STEP NAME             STATUS           ATTEMPT   CREATED AT
charge                succeeded        1         2026-12-06T13:34:20Z
delivery_delay        succeeded        0         2026-12-06T13:34:20Z
refund_approval       awaiting_event   0         2026-12-06T13:36:20Z
```

We sent the event at 13:44:31, 8 minutes after the wait began. The refund step
ran and the run finished at 13:44:37 with
`{"outcome":"refunded","refund_for":"ch_1001","approved_by":"support@example.com"}`.
The payload's `by` field reached the code unchanged. The charge step, which
ran before the wait, ran once.

While the run waited, Gregale did not bill for it. From 13:36 to 13:43 the
whole app was billed 0.0012 GB-hours, about 8 seconds of a 520 MB instance, and
that included a scheduled run of another workflow.

## Approvals inside an AI agent

An agent that sends refunds or emails needs the same wait, once for each risky
action. Make every model call and every tool call a step, and give each
approval its own event name:

```js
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
        timeout: '2d',
      });
      if (!decision?.approved) {
        results.push({ tool: action.tool, skipped: decision ? 'rejected' : 'no answer' });
        continue;
      }
    }
    results.push(await wf.step('run_tool', (ctx) => tools[action.tool](action.args, ctx)));
  }
  return results;
});
```

- **Use one event name per action.** With one shared `decision` name, a click
  that comes after the first wait timed out would answer the second action.
- **A finished step isn't repeated.** After a restart the model isn't asked for
  the plan again, and `run_tool`, `run_tool#2` and `run_tool#3` each have their
  own idempotency key to pass to the payment or email API.
- **Bad input shouldn't retry.** Throw `NonRetryableError` when the model
  proposes a refund of 0. The run fails with that message.

We ran this loop on Gregale on December 6, 2026, with stubs for the model and
the tools. We approved a $49.00 refund and rejected an email, and the run ended
with `[lookup_order, issue_refund, {email_customer: rejected}]`. The refund was
called twice, because the platform answered 503 after the app had already done
the work. Both calls carried the same idempotency key, so a payment API that
checks it pays once. In a second run the model answered 429 twice, and the plan
step succeeded on its third attempt. Those runs used one shared event name; we
checked the version above with the SDK's local runner.

A model call has to finish within the `timeout` under `code:` in
`gregale.yaml`. One run can hold 1,000 operations and 1.5 MiB of recorded
results, so keep long transcripts in object storage.

## How other engines wait for a person

Checked on each vendor's own pages on December 6, 2026:

| Engine               | Primitive                                                  | How it is completed                                  |
| -------------------- | ---------------------------------------------------------- | ---------------------------------------------------- |
| Inngest              | `step.waitForEvent()`                                      | An event your app sends to Inngest                   |
| Trigger.dev          | `wait.createToken()` and `wait.forToken()`                 | The token's API endpoint or its webhook callback URL |
| Temporal             | Signals                                                    | A client sends a signal to the workflow              |
| Cloudflare Workflows | `step.waitForEvent`                                        | An event sent to the workflow instance               |
| Vercel Workflow      | Hooks                                                      | A call from outside the run                          |
| Upstash Workflow     | `context.waitForEvent`                                     | Not stated on the pricing page; one billed step      |
| Restate              | Awakeables (`ctx.awakeable()`)                             | A call that resolves the awakeable                   |
| Gregale              | `waitForEvent` / `wait_for_event` / `WorkflowWaitForEvent` | `gregale workflow events` or the events API          |

## Things to get right

- **Make the action after the approval idempotent.** Steps run at least once.
  Pass the step's idempotency key, `workflow/<run-id>/<step>`, to the payment
  or email API.
- **Keep the proposal in a step.** Anything the reviewer sees should come from
  a recorded step result. Code outside steps runs again on every replay.
- **Tell the reviewer the run ID.** The `notify_reviewer` step above puts it in
  the message.
- **Plan for expiry.** Decide what happens on `null`: refund anyway, cancel,
  or escalate.

## Sources

Vendor pages read on December 6, 2026:
[Inngest waitForEvent](https://www.inngest.com/docs/reference/functions/step-wait-for-event),
[Trigger.dev wait for token](https://trigger.dev/docs/wait-for-token),
[Temporal pricing](https://temporal.io/pricing),
[Cloudflare Workflows limits](https://developers.cloudflare.com/workflows/reference/limits/),
[Vercel Workflow](https://vercel.com/docs/workflow),
[Upstash Workflow pricing](https://upstash.com/pricing/workflow),
[Restate pricing](https://restate.dev/pricing/).
Gregale: [code-first workflows](/docs/code-workflows) and
[event-driven workflows](/docs/event-driven).

For the whole build, with a payment call that arrived twice in our test, see [a refund approval that can wait for days](/articles/build-refund-approval-that-waits-days).

If the approval is about a deploy and not about work inside your app, see [human approval before an AI agent changes production](/articles/ai-agent-production-approval).
