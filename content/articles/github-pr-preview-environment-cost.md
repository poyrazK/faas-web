**On Gregale, budget for the time preview instances run, not the number
of days the pull requests are open.** Ten one-instance previews at 512 MiB
with 15 billed minutes apiece use **1.25 GB-RAM-hours**. That is **$0 in
extra app compute** if your plan has 1.25 GB-RAM-hours left or **$0.0625**
if all 1.25 are billed at the paid compute overage rate. This is a worked
estimate, not an invoice or a measured GitHub PR run.

Ten concurrent previews require a plan that fits them. At the time of
writing, the separate [PR preview quota](/docs/preview-environments#quota)
is 1 on Free, 2 on Hobby, 5 on Pro and 20 on Scale. The $0 in the estimate
means no added app compute charge, not a free Scale subscription.

## Estimate the three cases

| Case                                | What to count                                                                                                                                                  | What the estimate leaves out                                                                                      |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| PR open all week, app idle          | Instance runtime stops accruing compute when the app pauses or parks. Count any startup, requests and quiet-period overhead before it parks.                   | Builds, storage, egress and any separate services are not inferred from idle app time.                            |
| PR exercised by QA                  | Sum the billed running minutes across all instances and services in the preview. Ten 512 MiB API previews at 15 minutes each are the 1.25 GB-RAM-hour example. | Time spent in the browser is not a substitute for billed instance time.                                           |
| PR with its own PostgreSQL database | Start with app compute, add any billable release-task runtime, and account for PostgreSQL compute and storage separately.                                      | Actual database usage depends on size, mode, workload, and how long it exists; it is not included in the $0.0625. |

App compute is memory in GiB multiplied by billed hours. If your preview
has several services, add their results instead of treating the whole
preview as one 512 MiB instance. At the documented paid-plan rate of
$0.05 per GB-RAM-hour, the arithmetic is:

```text
10 × (512 / 1024) × (15 / 60) = 1.25 GB-RAM-hours
1.25 × $0.05 = $0.0625 if the entire increment is overage
```

[Download the sample API and estimator](/examples/github-pr-preview-environment-cost.zip)
to change the assumptions. The fourth input is the month's unused app
compute allowance, not the plan's full allowance.

```sh
node estimate.cjs 10 512 15 0
node estimate.cjs 10 512 15 5
```

[Gregale pricing](/pricing) lists source builds as free within each plan's
build-minute allowance. Track those minutes separately from app runtime.
Deploying a prebuilt image doesn't use build minutes. Egress, the fixed
subscription and any PostgreSQL overage are separate; see
[Billing](/docs/billing). A [PR preview database](https://github.com/poyrazK/faas/blob/main/docs/preview-databases.md)
is opt-in on supported managed PostgreSQL setups. Use a disposable empty
database for experiments, not a copy of production data.

## Measure a real preview before rolling it out

1. Link the fixture repo to an isolated app using the Gregale GitHub App.
   Open one PR you won't visit and one you will exercise. Record the
   exact PR head, preview slug and workloads returned by
   `gregale preview list` and `gregale preview wait`.
2. Leave the idle URL alone. Regular HTTP checks of that URL can wake it
   and change the result. On the active preview, check the API's own
   `/quote` response. Track runtime with
   `gregale app costs PREVIEW_SLUG --json`; wait for the meter and check
   its coverage rather than interpreting an empty report as zero.
3. Push a change and count the resulting builds, then close the PRs and
   record when their preview environments actually disappear. Continue
   to account for any work after close and before teardown. For the
   database case, record that database's usage and cleanup separately.

The app cost report covers attributed app compute and interface egress,
not every invoice component. Capture the preview ID and timestamps before
cleanup so you can match retained usage to the right run.

**What we verified:** the sample built and deployed on Gregale, and the
private app returned the expected JSON on `/quote`. The estimator's tests
reproduce the example above. This was a standalone app deployment, not a
GitHub PR preview. We have not measured PR builds, cleanup, or per-PR
database usage for these scenarios.

For setup, see [Preview environments for every pull request](/articles/preview-environments).
