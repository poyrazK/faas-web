**Go has no suspendable functions, so a durable workflow in Go needs an engine
that can stop your function at a step and call it again later. Temporal's Go
SDK does this with Workers you run. On Gregale the Go SDK unwinds the workflow
function at its first new step, sleep or wait. Gregale records the result and
calls the function again when the next piece is due: after a step, when a
timer fires, or when an event arrives.** The app is an ordinary `net/http`
server that scales to zero between those calls. Below is the complete program
we deployed on December 6, 2026. It runs parallel steps, a sleep, a step that
retries and fails, and a wait for an operator to approve a second try.

## Install the SDK

```bash
go get github.com/gregale-dev/gregale-go@latest
```

`@latest` resolves the newest release tag (`v0.1.0` has the workflow API used
here), and `go get` pins it in `go.mod`.

## The program

```go
package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"log/slog"
	"net/http"
	"os"
	"time"

	faas "github.com/gregale-dev/gregale-go"
)

type Job struct {
	Report    string `json:"report"`
	FailUntil int64  `json:"fail_until"`
}

type Part struct {
	Source string `json:"source"`
	Rows   int    `json:"rows"`
}

var logger = slog.New(slog.NewJSONHandler(os.Stdout, nil))

func fetch(source string, rows int) func(context.Context, faas.WorkflowStepContext) (any, error) {
	return func(ctx context.Context, sc faas.WorkflowStepContext) (any, error) {
		logger.Info("fetch_executed", "source", source, "attempt", sc.Attempt)
		return Part{Source: source, Rows: rows}, nil
	}
}

var reportPipeline = faas.DefineWorkflow("report_pipeline", func(ctx context.Context, wf *faas.Workflow, input json.RawMessage) (any, error) {
	job, err := faas.WorkflowDecode[Job](input)
	if err != nil {
		return nil, faas.NonRetryable(err)
	}

	results := faas.WorkflowParallel(wf,
		faas.WorkflowParallelStep{Name: "fetch_billing", Run: fetch("billing", 1200)},
		faas.WorkflowParallelStep{Name: "fetch_usage", Run: fetch("usage", 5400)},
	)
	total := 0
	for _, r := range results {
		if r.Err != nil {
			return nil, r.Err
		}
		part, err := faas.WorkflowDecode[Part](r.Output)
		if err != nil {
			return nil, err
		}
		total += part.Rows
	}

	rendered, err := faas.WorkflowStep(wf, "render", func(ctx context.Context, sc faas.WorkflowStepContext) (string, error) {
		logger.Info("render_executed", "run", wf.RunID(), "attempt", sc.Attempt)
		return fmt.Sprintf("%s: %d rows", job.Report, total), nil
	})
	if err != nil {
		return nil, err
	}

	wf.Sleep("cool_down", 90*time.Second)

	upload := func(ctx context.Context, sc faas.WorkflowStepContext) (string, error) {
		logger.Info("upload_attempt", "run", wf.RunID(), "attempt", sc.Attempt, "key", sc.IdempotencyKey)
		if time.Now().Unix() < job.FailUntil {
			return "", errors.New("storage returned 503")
		}
		return "reports/" + wf.RunID() + ".txt", nil
	}
	key, err := faas.WorkflowStep(wf, "upload", upload, faas.WithStepRetry(2, "exponential"))
	var stepErr *faas.WorkflowStepError
	if errors.As(err, &stepErr) {
		// Park until an operator says the store is back, then retry only this step.
		_, ok, werr := faas.WorkflowWaitForEvent[map[string]any](wf, "retry_upload", faas.WorkflowWaitOptions{Timeout: time.Hour})
		if werr != nil || !ok {
			return nil, fmt.Errorf("upload failed after %d attempts: %s", stepErr.Attempts, stepErr.Message)
		}
		key, err = faas.WorkflowStep(wf, "upload_again", upload)
	}
	if err != nil {
		return nil, err
	}
	return map[string]any{"report": rendered, "key": key}, nil
})

func main() {
	http.Handle("/report_pipeline", faas.ServeWorkflows(reportPipeline))
	http.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		w.Write([]byte(`{"ok":true}`))
	})
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	log.Fatal(http.ListenAndServe(":"+port, nil))
}
```

How it maps to the SDK:

- `faas.DefineWorkflow(name, fn)` names the workflow; the name matches
  `gregale.yaml`.
- `faas.WorkflowParallel` runs steps concurrently in one call and returns
  their results in order. Decode each with `faas.WorkflowDecode`.
- `faas.WorkflowStep` runs a function once and records its JSON result.
  `faas.WithStepRetry(2, "exponential")` overrides the default of 3 attempts.
- `wf.Sleep` parks the run; the app may scale to zero meanwhile.
- `faas.WorkflowWaitForEvent` returns `ok == false` when the wait times out.
- `faas.NonRetryable(err)` fails a step at once.
- Call `wf` only from the goroutine the workflow runs on. The SDK unwinds the
  function with a panic it recovers, so deferred calls run, and code outside
  steps runs again on every call.

Declare the workflow:

```yaml
# gregale.yaml
workflows:
  - name: report_pipeline
    trigger:
      type: manual
    code:
      run: report_pipeline
      timeout: 60s
```

## Deploy and run

```bash
gregale deploy --name reports
gregale workflow run report_pipeline --app reports --input '{"report":"weekly","fail_until":0}' --wait
```

Gregale detected the module and built it with Go 1.23. With `fail_until` in
the past, the run took 1 minute 36 seconds, 90 of them asleep, and returned
`{"key":"reports/<run-id>.txt","report":"weekly: 6600 rows"}`.

## Tested on Gregale, December 6, 2026

A second run set `fail_until` 4 minutes ahead, so storage stayed down through
the upload's 2 attempts. The run parked on `retry_upload`. Once the 4 minutes
had passed we sent the event:

```bash
gregale workflow events RUN_ID retry_upload --payload '{"by":"ops"}'
```

`gregale workflow steps RUN_ID` afterwards:

```text
STEP NAME             STATUS           ATTEMPT   CREATED AT
fetch_billing         succeeded        1         2026-12-06T13:38:37Z
fetch_usage           succeeded        1         2026-12-06T13:38:37Z
render                succeeded        1         2026-12-06T13:38:37Z
cool_down             succeeded        0         2026-12-06T13:38:37Z
upload                failed           2         2026-12-06T13:40:07Z
retry_upload          succeeded        0         2026-12-06T13:40:14Z
upload_again          succeeded        1         2026-12-06T13:42:42Z
```

The run finished at 13:42:42, 6 seconds after the event. The fetch and render
steps ran on their first attempt, and nothing before the upload ran again.

Billing: the run with no outage was billed 0.0010 GB-hours, about 7 seconds of
the 520 MB instance, because the app was only awake to start the run and to
finish it after the sleep.

At-least-once delivery showed up too. In both runs a step's function ran
twice, 5 seconds apart, when the first call's answer didn't reach Gregale. The
`upload` step logs the same `key` (`workflow/<run-id>/upload`) on every
attempt; pass it to the storage or payment API so a repeat is harmless.

## Test it locally

`faas.RunWorkflowLocally` runs the workflow in-process: sleeps finish at once,
waits take the events you pass in `Events` or time out, and failed steps retry
under their policy.

```go
package main

import (
	"context"
	"testing"
	"time"

	faas "github.com/gregale-dev/gregale-go"
)

func TestReportPipeline(t *testing.T) {
	ctx := context.Background()
	ok, err := faas.RunWorkflowLocally(ctx, reportPipeline, Job{Report: "weekly"}, faas.WorkflowLocalRunOptions{})
	if err != nil || ok.Status != "succeeded" {
		t.Fatalf("status %q err %v: %s", ok.Status, err, ok.Error)
	}
	down := Job{Report: "weekly", FailUntil: time.Now().Add(time.Hour).Unix()}
	failed, err := faas.RunWorkflowLocally(ctx, reportPipeline, down, faas.WorkflowLocalRunOptions{})
	if err != nil || failed.Status != "failed" {
		t.Fatalf("status %q err %v", failed.Status, err)
	}
	t.Logf("ok=%s failed=%q", ok.Output, failed.Error)
}
```

```text
--- PASS: TestReportPipeline (0.00s)
    main_test.go:22: ok={"key":"reports/local-run.txt","report":"weekly: 6600 rows"} failed="upload failed after 2 attempts: storage returned 503"
```

## Limits

A sleep or wait lasts up to 30 days on Hobby, 90 on Pro and 365 on Scale. A run
records at most 1,000 operations and 1.5 MiB of results, and one call reports
at most 960 KiB. Don't rename or reorder steps while runs are in flight: a run
whose code no longer matches its history stops as `dead` with a
`nondeterministic workflow` error. Workflows need Hobby ($10 a month) or above.

## Compared with Temporal's Go SDK

Temporal's Go SDK has a richer model (signals, queries, child workflows,
versioning) and runs in Workers you operate, which poll Temporal for tasks.
Serverless Workers on AWS Lambda or Cloud Run are in public preview. On
Gregale the workflow is a handler in your own HTTP server, so the program above
is the whole deployment. See [Temporal alternatives](/articles/temporal-alternatives)
for the wider field.

## Sources

Gregale: [code-first workflows](/docs/code-workflows),
[Install the SDKs](/docs/sdks), [plans](/docs/plans).
[Temporal Cloud overview](https://docs.temporal.io/cloud/overview) and
[Serverless Workers](https://docs.temporal.io/serverless-workers), read
December 6, 2026.
