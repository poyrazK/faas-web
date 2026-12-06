**A nightly job that grew into several steps needs three things a plain cron
doesn't give it: per-step retries, protection against a slow run overlapping
the next one, and a record of what was skipped. On Gregale, put a `schedule`
trigger on a workflow in `gregale.yaml`. Each step retries under its own
policy, and `overlap: skip` (the default) records a run that would overlap as
`skipped_overlap` instead of starting it. `gregale workflow schedule replay`
starts a skipped occurrence later, once you decide it should run.** We
tested all three on December 6, 2026 with a schedule every 5 minutes and a run
that took 6.

## Declare the schedule

```yaml
workflows:
  - name: nightly_digest
    trigger:
      type: schedule
      schedule: '0 2 * * *'
      timezone: Europe/Istanbul
      overlap: skip
      enabled: true
      input:
        report: daily
    code:
      run: nightly_digest
      timeout: 60s
      retry:
        max_attempts: 3
        backoff: exponential
```

The workflow can be code, as here, or a `steps:` list of HTTP handlers. The
code version, in Python:

```python
@workflow("nightly_digest")
async def nightly_digest(job, wf):
    signups, orders = await asyncio.gather(
        wf.step("count_signups", count_signups),
        wf.step("count_orders", count_orders),
    )
    await wf.sleep("settle", "6m")
    return await wf.step("send", lambda ctx: send_digest(signups, orders, ctx.idempotency_key))
```

The two count steps run in parallel in one call. Each step retries under the
`code.retry` policy, and a step that already succeeded is not run again when a
later one retries.

Schedule rules worth knowing:

- **Cron:** five fields, with the same daylight-saving handling as app crons.
  UTC unless you set `timezone`.
- **`overlap: skip`** (the default): a pending, running or waiting run of the
  same workflow, including one you started by hand, makes the scheduled
  minute skip. `allow` lets runs overlap, up to the app's concurrent-run
  limit.
- **Quota:** a minute refused for quota is recorded as `skipped_quota`.
- **Downtime:** minutes missed while the scheduler was down are discarded,
  not queued.
- **Which deployment:** only the live default deployment schedules. A new
  schedule arms when the scheduler sees it, then fires at its next minute.
- **Stop it:** set `enabled: false` and redeploy. Runs already going finish.
- **Plans:** Hobby and above.

## See what ran, what was skipped, and why

```bash
gregale workflow schedules --app APP           # next fire and the last outcome
gregale workflow schedule history --app APP    # every occurrence and its status
gregale workflow list --app APP                # runs, newest first
gregale workflow steps RUN_ID --failed-only    # which step failed
gregale workflow attempts RUN_ID STEP          # each attempt, its error and next try
gregale workflow diagnose RUN_ID               # queue reasons, without changing the run
```

## Replay a skipped occurrence

```bash
gregale workflow schedule replay --app APP --occurrence-id OCCURRENCE_ID --dry-run
gregale workflow schedule replay --app APP --occurrence-id OCCURRENCE_ID
```

Take the occurrence ID from `gregale --json workflow schedule history`. A
replay runs the current workflow and counts against normal quota, and one
command takes up to 20 occurrences. While the run that caused the skip is
still going, the dry run answers `overlap_active`.

## Tested on Gregale, December 6, 2026

A Python app ran `nightly_digest` every 5 minutes (`*/5 * * * *`) with
`overlap: skip`. Its `settle` sleep made each run take 6 minutes, so every run
overlapped the next fire. `gregale workflow schedule history --app wf-demo-py`:

```text
SCHEDULED FOR         WORKFLOW        STATUS           RUN
2026-12-06T14:00:00Z  nightly_digest  started          94c7a5ce-489d-41ed-a9f6-c15f7e6ec1f0
2026-12-06T13:55:00Z  nightly_digest  skipped_overlap
2026-12-06T13:50:00Z  nightly_digest  started          bcb0f9db-f188-4837-84c3-43736c20841e
```

The 13:50 run's steps show why 13:55 was skipped. It was still asleep:

```text
STEP NAME             STATUS           ATTEMPT   CREATED AT
count_orders          succeeded        1         2026-12-06T13:50:00Z
count_signups         succeeded        1         2026-12-06T13:50:00Z
settle                succeeded        0         2026-12-06T13:50:00Z
send                  succeeded        1         2026-12-06T13:56:00Z
```

A dry-run replay of the 13:55 occurrence at 14:05 answered `overlap_active`,
because the 14:00 run was asleep. That run finished at 14:06:05, and the
replay then went through:

```text
SCHEDULED FOR         WORKFLOW        OCCURRENCE                            OUTCOME   REPLAY RUN
2026-12-06T13:55:00Z  nightly_digest  12c69c22-df77-4198-ba3d-84dd8071e05b  replayed  c0b35796-1833-45a6-bbf0-1eba1ff72b7f
```

The replayed run finished at 14:12:11. In the same app, a step that answered
503 was retried 1 second and then 2 seconds later. A step that used up its
attempts failed the run, with the step's error as `Last Error`.

## Compared with a cron job

A cron starts a command or calls a URL on a schedule. Retries, state between
steps and a record of skipped runs are up to you. Gregale's
[crons](/docs/crons) have their own overlap policy too, see
[Prevent overlapping cron jobs](/articles/prevent-overlapping-cron-jobs).
A scheduled workflow is for jobs with several steps, where one step's failure
shouldn't redo the others. For "why didn't my job run?", start with
`gregale workflow schedule history`, the way
[Why didn't my cron job run?](/articles/why-cron-job-did-not-run) starts with
cron occurrences.

## Sources

Gregale: [event-driven workflows](/docs/event-driven#start-a-workflow-on-a-schedule),
[code-first workflows](/docs/code-workflows),
[CLI command tree](/docs/cli-command-tree).
