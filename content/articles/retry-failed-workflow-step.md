**A durable workflow records each step's result, so retrying a failed step
re-runs that step and the ones after it, never the ones that already
succeeded. On Gregale, a workflow written as a step list in `gregale.yaml`
retries a failed step in place with `gregale workflow retry RUN_ID STEP
--wait`. A code-first workflow can't use that command; it catches the step's
`WorkflowStepError` and retries the step itself, for example after an
operator sends an event.** Both were tested on December 6, 2026: the earlier
steps ran once, and the runs finished after the fix.

## First, the automatic retries

Every step retries on its own before it fails. Code-first steps default to 3
attempts with exponential back-off. Set a policy per step:

```python
await wf.step("publish", publish, retry=RetryPolicy(max_attempts=2, backoff="exponential"))
```

```go
key, err := faas.WorkflowStep(wf, "upload", upload, faas.WithStepRetry(2, "exponential"))
```

For a step list, set `retry` on the step:

```yaml
- name: load
  run: load_rows
  retry:
    max_attempts: 2
    backoff: exponential
```

Raise `NonRetryableError` (Go: return `faas.NonRetryable(err)`) when another
attempt can't help, such as a 400 from an API. Each attempt gets the same
idempotency key, `workflow/<run-id>/<step>`, so an API that honors it won't
charge or send twice.

## Retry a failed step in a step-list workflow

When a step has used up its attempts and the run is `failed` or `dead`, fix
the cause, then:

```bash
gregale workflow retry RUN_ID load --wait
```

Gregale keeps the run ID, the input the step resolved, and its attempt
history, and adds one attempt. Steps that were skipped because they depend on
the failed one run again too. The API is
`POST /v1/workflows/runs/{id}/steps/{step}/retry`.

The retry is refused when:

- another step in the run is still running, failed or dead,
- a step after it already succeeded,
- the step is a wait or a failure handler,
- the run was cancelled.

Each manual retry is one more attempt. It doesn't reset the step's automatic
retries, so if it fails again, fix more and retry again.

## Retry a failed step in a code-first workflow

`gregale workflow retry` only accepts steps that call an HTTP handler. On a
code-first run it answers "retry requires a terminal failed or dead HTTP
step". `gregale workflow resume` doesn't apply to code-first runs either.
Instead, decide in code what a failed step should do. Here the run waits up to
an hour for an operator, then runs the step again under a new name:

```go
key, err := faas.WorkflowStep(wf, "upload", upload, faas.WithStepRetry(2, "exponential"))
var stepErr *faas.WorkflowStepError
if errors.As(err, &stepErr) {
	_, ok, werr := faas.WorkflowWaitForEvent[map[string]any](wf, "retry_upload",
		faas.WorkflowWaitOptions{Timeout: time.Hour})
	if werr != nil || !ok {
		return nil, fmt.Errorf("upload failed after %d attempts: %s", stepErr.Attempts, stepErr.Message)
	}
	key, err = faas.WorkflowStep(wf, "upload_again", upload)
}
```

The same works with `sleep` instead of an event, for a timed second try. In
Python, catch `WorkflowStepError` around `await wf.step(...)`; in Node, catch
it around `await wf.step(...)`. A run that already failed can't be retried:
start a new run instead.

## Tested on Gregale, December 6, 2026

**Step list.** A three-step import (`extract`, `load`, `publish`) where the
warehouse behind `load` answered 503 for its 2 attempts. The run went `dead`
with `publish` still pending. After the warehouse came back we ran:

```text
$ gregale workflow retry bd930876-d6e8-4485-9b26-186eb3762b8d load --wait --timeout 2m
Workflow retry accepted: bd930876-d6e8-4485-9b26-186eb3762b8d (step=load). Waiting for this exact run.
Status:       succeeded
Output:       {"published":300}
```

`gregale workflow attempts RUN_ID load` then listed the third attempt:

```text
ATTEMPT   STATUS      HTTP    STARTED AT
1         retrying    503     2026-12-06T13:46:42Z
  error: HTTP 503: {"error":"warehouse unavailable"}
2         failed      503     2026-12-06T13:46:43Z
  error: HTTP 503: {"error":"warehouse unavailable"}
3         succeeded   200     2026-12-06T13:48:22Z
```

`publish` ran in the same second, and `extract` did not run again. The handler
saw the same `Idempotency-Key` on all three attempts, and the
`X-Faas-Workflow-Attempt` header counted 1, 2, 3.

**Code-first.** The Go workflow above failed `upload` twice while storage was
down and parked on `retry_upload`. We sent
`gregale workflow events RUN_ID retry_upload --payload '{"by":"ops"}'` 2
minutes 22 seconds later. `upload_again` succeeded, and the run finished 6
seconds after the event with its two fetch steps and its render step still on
their first attempt.

## What retries cost on other engines

Checked on each vendor's pricing pages on December 6, 2026:

- **Temporal Cloud** bills an Action each time an activity "is started or
  retried".
- **AWS Step Functions:** "each retry will be charged as an additional state
  transition".
- **Upstash Workflow:** "each retry is counted as an additional billed step".
- **Inngest** bills each step execution.
- **Gregale** bills the seconds the app is awake, so a retry costs the time
  the step takes, plus a second or two if the app has to wake for it.

## Sources

[Temporal Actions](https://docs.temporal.io/cloud/actions),
[Step Functions pricing](https://aws.amazon.com/step-functions/pricing/),
[Upstash Workflow pricing](https://upstash.com/pricing/workflow),
[Inngest usage limits](https://www.inngest.com/docs/usage-limits/inngest), read
on December 6, 2026. Gregale:
[event-driven workflows](/docs/event-driven#retry-a-failed-step) and
[code-first workflows](/docs/code-workflows#failures).
