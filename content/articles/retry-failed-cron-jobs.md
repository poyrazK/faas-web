Retry a failed cron job when the next attempt can reasonably succeed. An
upstream outage might clear. A malformed record will still be malformed.
On Gregale, an HTTP cron handler can report an outcome code, and a failure
rule tells the scheduler which outcomes are worth another attempt.

[Download the runnable example](/examples/cron-outcome-retry.zip).
It uses two synthetic imports. Both return HTTP 200 to acknowledge that the
handler ran. Their application outcomes tell the scheduler what to do next.

| Handler reports        | Decision                                            | Why                                                                  |
| ---------------------- | --------------------------------------------------- | -------------------------------------------------------------------- |
| `upstream_unavailable` | Retry the same invocation within its attempt budget | The upstream may recover.                                            |
| `invalid_record`       | Fail this occurrence without retrying it            | The same input will fail again.                                      |
| No completion receipt  | Hold under the example's policy                     | The scheduler cannot tell whether the operation already took effect. |

## 1. Report the reason the work failed

In the response from your scheduled handler, set
`X-Gregale-Outcome-Code: upstream_unavailable` after a confirmed temporary
failure. Set `X-Gregale-Outcome-Code: invalid_record` for invalid input.
The scheduler uses those explicit codes instead of treating HTTP 200 as proof
that the business operation succeeded. Put detailed errors in logs rather
than in the outcome code.

## 2. Decide which outcomes are worth trying again

Put these rules in `failure-rules.json`:

```json
{
  "version": 1,
  "rules": [
    { "outcome_codes": ["upstream_unavailable"], "action": "retry" },
    { "outcome_codes": ["invalid_record"], "action": "fail_partition" }
  ],
  "unmatched_failure": "fail_partition",
  "uncertain_outcome": "hold"
}
```

Create a cron for an existing app and handler. This example uses a nightly
schedule; the disposable drill uses a short cadence so you don't have to wait
until the next day.

```sh
gregale cron create --app my-importer --schedule '0 2 * * *' --timezone UTC \
  --path /imports/nightly \
  --schedule-policy '{"version":1,"overlap":"skip","missed_runs":"skip"}' \
  --failure-rules "$(cat failure-rules.json)"
```

For HTTP crons, explicit retries use the plan's finite invocation retry budget.
The CLI's `--retry-max` flag is for command crons, not this example. The
[scheduled work docs](/docs/jobs#failure-rules-and-outcome-codes) cover how the
same outcome rules apply to commands.

## 3. Check the attempt count, not just the number of rows

Run `gregale cron occurrences CRON_ID` to see the occurrence, its outcome
code, the scheduler's decision and its invocation ID. A retry takes place
under the same invocation ID. The next scheduled occurrence creates a
different invocation, so two rows in history don't prove that anything retried.
To check one invocation's attempts, use the
[invocation record](/docs/api/invocations) at `GET /v1/invocations/{id}`.

The demo leaves the mock upstream down. It checks that the temporary outcome
is selected for retry and sees the same invocation reach another attempt.
The invalid-record invocation must be recorded as failed after one attempt.
That doesn't disable future runs of its schedule. The hold branch is explained
here but the example does not simulate a missing receipt.

For real imports, make retryable writes idempotent. If a write may already
have succeeded and the reply was lost, reconcile it before repeating it. A
retry decision alone doesn't prevent duplicate writes.

If you want to keep the handler off the public internet, see
[how to schedule a private cron endpoint](/articles/private-cron-endpoint).

When every try has failed, [find the failed work and run it again](/features/failed-work).

For a job that may run three times but must send one email, see [how to send a daily report exactly once](/articles/build-nightly-report-email-postgres).
