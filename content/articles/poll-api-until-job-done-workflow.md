**When an outside API has no webhook, such as a report export, a video
transcode or a carrier's tracking status, you have to keep asking until the
job is done. In a durable workflow that is a plain loop: check the status in a
step, sleep between checks, and stop when it's done or after a set number of
checks. Between checks the app pauses and then parks, so there's no cron
polling a table, no queue and no worker holding a timer.** We ran the loop
below on Gregale on December 6, 2026. The export was ready on the fourth
check, with the checks one minute apart, and the notification went out the
same second.

## The workflow

```js
import { defineWorkflow } from '@gregale/sdk-node/workflows';
import { mail, warehouse } from './services.js';

export const exportReport = defineWorkflow('export_report', async (job, wf) => {
  const { exportId } = await wf.step('start_export', ({ idempotencyKey }) =>
    warehouse.startExport(job, idempotencyKey)
  );

  for (let check = 1; check <= (job.maxChecks ?? 48); check++) {
    const status = await wf.step('check_export', () => warehouse.exportStatus(exportId));
    if (status.state === 'done') {
      await wf.step('notify', ({ idempotencyKey }) =>
        mail.send(job.email, 'export_ready', idempotencyKey)
      );
      return { exportId, url: status.url, checks: check };
    }
    await wf.sleep('wait_for_export', job.pollEvery ?? '30m');
  }
  throw new Error(`export ${exportId} not ready after ${job.maxChecks ?? 48} checks`);
});
```

How the loop behaves:

- **Names repeat in a loop.** Gregale records `check_export`,
  `check_export#2`, `check_export#3` and so on, each with its own result.
- **A check that already ran isn't repeated.** When the run resumes after a
  sleep, the function runs from the top and earlier checks return their
  recorded results, so only the new check calls the API.
- **A check that throws is retried** (3 attempts with exponential back-off by
  default) before the loop sees it. Return the status as data, and throw only
  for errors you want retried.
- **The loop is bounded.** Without `maxChecks`, an export that never finishes
  would sleep forever. After the last check the run fails with a clear error.
- **The loop counter is safe to use** for the interval, because it is the same
  on every replay. To back off, sleep longer each time:
  ``wf.sleep('wait_for_export', `${Math.min(2 ** check, 60)}m`)``.

The same loop works in Python (`await wf.step(...)` and `await
wf.sleep(...)` in a `for` loop) and in Go; see
[Python](/articles/durable-workflows-python-fastapi) and
[Go](/articles/durable-workflows-go).

## Pick the interval and the number of checks

| Limit                         | Value                                       |
| ----------------------------- | ------------------------------------------- |
| Operations per run            | 1,000; each loop turn uses 2 (check, sleep) |
| Shortest sleep                | 1 second                                    |
| Longest single sleep          | 30 days on Hobby, 90 on Pro, 365 on Scale   |
| Runs waiting at once, per app | 100 on Hobby, 1,000 on Pro, 10,000 on Scale |

So a run can check just under 500 times. Checking every minute for a whole day
(1,440 checks) is over the limit; every 5 minutes for a day (288) fits. Each
check wakes the app, and the app is billed for the seconds it's awake: a
run that woke it twice billed about 7 seconds in an
[earlier test](/articles/workflow-sleep-days-without-idle-server). Fewer
checks means a smaller bill.

## Tested on Gregale, December 6, 2026

The app was a Hono server on Node 22. `warehouse` was a stub whose export
became ready 150 seconds after it started. We ran the workflow with
`"pollEvery": "1m"`. `gregale workflow steps`:

```text
STEP NAME             STATUS           ATTEMPT   CREATED AT
start_export          succeeded        1         2026-12-06T15:17:16Z
check_export          succeeded        1         2026-12-06T15:17:16Z
wait_for_export       succeeded        0         2026-12-06T15:17:16Z
check_export#2        succeeded        1         2026-12-06T15:18:16Z
wait_for_export#2     succeeded        0         2026-12-06T15:18:16Z
check_export#3        succeeded        1         2026-12-06T15:19:22Z
wait_for_export#3     succeeded        0         2026-12-06T15:19:22Z
check_export#4        succeeded        1         2026-12-06T15:20:22Z
notify                succeeded        1         2026-12-06T15:20:22Z
```

The run finished at 15:20:22 with `"checks": 4` and the export URL. The third
check came 6 seconds late. The platform returned a 503 for a call after the
app had already run it, and Gregale called again 5 seconds later. That is
also why `start_export` and the third check show twice in the app's log.
`start_export` passes its idempotency key to the API, and a status check can
safely run twice.

## Without code: a condition step

A step-list workflow in `gregale.yaml` has a `wait_for_condition` step for
the same job. Gregale calls a checker handler on an interval of at least a
minute until it answers `{"done": true}`. Checks are capped at 1,000, and both
the interval and the overall timeout are capped at 7 days. See
[poll an external condition](/docs/event-driven#poll-an-external-condition).
The code loop above is easier to follow when the check needs results from
earlier steps.

## Compared with a polling cron

A cron that polls needs a table of pending jobs, a status column, a lock so
two runs don't take the same row, and its own retry and give-up logic. The
workflow keeps all of that in the run: the export ID, how many checks have
run, and when the next one is due.

Other workflow engines run the same loop with a sleep between steps. Cloudflare
Workflows allows 1,024 steps per workflow on Workers Free and 10,000 on Paid,
raisable to 25,000. Vercel Workflow allows 10,000 steps per run. Neither charges
compute while the workflow sleeps. On Gregale a check costs the seconds
the app is awake for it, out of your plan's included hours. Workflows are on
Hobby ($10 a month) and above.

## Sources

[Cloudflare Workflows limits](https://developers.cloudflare.com/workflows/reference/limits/),
[Vercel Workflow pricing and limits](https://vercel.com/docs/workflows/pricing),
read on December 6, 2026. Gregale: [code-first workflows](/docs/code-workflows),
[event-driven workflows](/docs/event-driven), [plans](/docs/plans).
