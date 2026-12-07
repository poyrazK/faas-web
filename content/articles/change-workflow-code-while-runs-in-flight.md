**A durable workflow replays its code from the top every time a run resumes,
and matches each step to the one recorded at the same position. So a deploy
that renames, reorders or removes steps can break runs that are asleep or
waiting. On Gregale each run is pinned to the deployment that started it: a
run started before a deploy finishes on the old code, and runs started after
it use the new code. What you still have to avoid is code that makes a
different choice on replay within one deployment. A run that does stops as
`dead` with a `nondeterministic workflow` error.** We tested both on December
6, 2026: an old run resumed on the old code 3 minutes after a deploy that
renamed its first step, and 2 of 4 runs of a deliberately random workflow
stopped with that error.

## Why code changes are risky for durable workflows

A run's history is a list of operations in order: step `welcome_email`,
sleep `trial_reminder`, steps `load_usage` and `load_seats`, and so on. When
the run resumes, the SDK calls your function again. Each `step`, `sleep` and
`waitForEvent` it reaches is matched against the operation recorded at that
position, and recorded steps return their saved result without running.

If the code asks for something else at a recorded position, for example
`send_welcome` where the history says `welcome_email`, the replay can't be
trusted. Skipping a step that did run, or repeating one, would give the wrong
result. Gregale stops the run instead of guessing.

## What Gregale does on a deploy

- **Runs stay on their deployment.** The run records the deployment that
  started it. Every later call, after a sleep, an event or a retry, goes to
  that deployment's code, even after a newer one is live.
- **New runs use the new code.** A run started after the deploy is pinned to
  the new deployment.
- **Pinned code is kept** while the run's history exists. If it isn't
  available, the call fails instead of switching to newer code.
- **Outside services aren't pinned.** An old run calls your database, your
  other services and third-party APIs as they are now. A run that was started
  before a schema or API change still expects the old shape.

## Tested on Gregale, December 6, 2026

**An old run across a deploy.** A Node app's `trial_followup` workflow sent a
welcome email in a step named `welcome_email`, then slept 4 minutes. We
started a run at 15:51:12. At 15:52:18 we deployed a new version that renamed
the step to `send_welcome` and tagged every log line with `"v":2`.

| Run           | Deployment       | First step      | Result                                      |
| ------------- | ---------------- | --------------- | ------------------------------------------- |
| Started 15:51 | `a2c6f063` (old) | `welcome_email` | Resumed 15:55:14 on the old code, succeeded |
| Started 15:52 | `89fdd5b2` (new) | `send_welcome`  | Ran the new code, succeeded                 |

The old run's sleep ended at 15:55:14, three minutes after the new version
went live. Its log lines from then on have no `"v":2`, so the old code ran. It
replayed `welcome_email` from history without sending the email again, loaded
usage, and finished when we sent its event.

**A workflow that isn't deterministic.** This one picks a step name at random
outside a step:

```js
export const coinFlip = defineWorkflow('coin_flip', async (_input, wf) => {
  const side = Math.random() < 0.5 ? 'heads' : 'tails'; // wrong: outside a step
  await wf.step(side, () => ({ side }));
  await wf.sleep('pause', '5s');
  return wf.step('done', () => ({ ok: true }));
});
```

We started 4 runs. On resume, 2 of them drew the other side and stopped:

```text
Status:       dead
Last Error:   nondeterministic workflow: operation 0 is step "heads" in the journal, the code asked for step "tails"
```

The other 2 drew the same side again and succeeded. A bug like this passes
some of the time, which is what makes it hard to find. `runWorkflowLocally`
checks the same thing in tests, so run your workflow tests more than once.

## Rules for code outside steps

The function body outside steps runs again on every resume, so it must make
the same choices each time:

- **Clock, randomness and the network** go inside a step: `Date.now()`,
  `Math.random()`, `uuid()`, `fetch`, database reads. The step records the
  value, and replay returns it.
- **Environment variables** go inside a step too, if a branch depends on them.
- **Go map iteration order is random.** Sort the keys before creating steps in
  a loop over a map.
- **Python set iteration order can change between processes**, because
  string hashes are randomized per process. Sort before looping.
- **Loops are fine** when they depend only on inputs and recorded results.
  Repeated names are recorded as `check`, `check#2`, `check#3`.

## Shipping a change

1. **Deploy as usual.** Runs already in flight keep the code they started
   with, and new runs get the new code. With pinning you don't need a
   `_v2` workflow name for most changes.
2. **Remember that old runs keep old bugs.** A fix reaches new runs only. To
   move a waiting run onto fixed code, cancel it with
   `gregale workflow cancel RUN_ID` and start a new run. The new run has a new
   run ID, so its idempotency keys are new; check that its steps are safe to
   repeat.
3. **Keep data and APIs compatible** until old runs finish. Add the new
   column or endpoint first, and remove the old one once
   `gregale workflow list` shows no runs from older deployments still
   waiting.
4. **Test replay.** `runWorkflowLocally` replays the function the way Gregale
   does and fails with the same `nondeterministic workflow` error.

## How other engines handle it

Checked on each vendor's docs on December 6, 2026:

- **Temporal** recommends Worker Versioning. A Pinned workflow is
  "guaranteed to complete on a single Worker Deployment Version". An
  Auto-Upgrade workflow moves to the newest version and still needs patching:
  `patched()` branches in the code, removed later in steps.
- **Vercel Workflow**: runs keep running on the deployment they were created
  on, and runs started after a deploy use the new code. A workflow function
  must be deterministic because it replays from its event log.
- **Inngest** matches steps by ID, not position. You "can deploy new function
  code while runs are waiting or sleeping". Completed steps return their saved
  results and steps not yet run use the new code. For major rewrites it
  suggests a new function ID.
- **Cloudflare Workflows** says "Steps should be named deterministically",
  since step names act as the cache key. Its rules page doesn't say what a
  deploy does to running instances.

## Sources

[Temporal workflow definition](https://docs.temporal.io/workflow-definition),
[Temporal versioning (TypeScript)](https://docs.temporal.io/develop/typescript/workflows/versioning),
[Temporal Worker Versioning](https://docs.temporal.io/worker-versioning),
[Vercel Workflow concepts](https://vercel.com/docs/workflows/concepts),
[Inngest versioning](https://www.inngest.com/docs/learn/versioning),
[Cloudflare rules of Workflows](https://developers.cloudflare.com/workflows/build/rules-of-workflows/),
read on December 6, 2026. Gregale: [code-first workflows](/docs/code-workflows).
