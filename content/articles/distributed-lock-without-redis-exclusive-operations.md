**You do not have to run and pay for a separate Redis cluster just to guarantee that two overlapping cron ticks, duplicate webhooks, or competing background jobs never run at the same time. Gregale includes platform-native Exclusive Operation Policies (`gregale job lock-policy`) that enforce `queue`, `reject`, or `join_existing` serialization at admission time before waking overlapping workers.**

## Why teams deploy Redis just for distributed locks

Preventing overlapping work across multiple containers normally pushes small teams into maintaining external locking infrastructure:

- **Redis / Redlock:** Requires provisioning a persistent Redis instance, implementing lease TTL renewal in application code, and handling split-brain expiry if a job runs longer than expected.
- **PostgreSQL `pg_advisory_lock`:** Works without Redis, but requires holding a live database connection open for the entire job duration—preventing serverless connection pooling or worker pause.

Platform-level exclusive operation policies move the serialization boundary up to the trigger and job scheduler before a duplicate container starts.

## Exclusive operation policies on Gregale

An account-owned policy (`PUT /v1/account/operation-policies/{name}` or `gregale job lock-policy set`) attaches a concurrency contract to an explicit security scope (`account` or `platform-tenant`) and a business coordination key:

| Contention mode     | Behavior when a second run arrives for the same key                               | Required extra field                                                     |
| ------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| **`queue`**         | Enqueues the incoming run to execute after the active operation finishes          | —                                                                        |
| **`reject`**        | Rejects the overlapping invocation immediately without running a duplicate worker | —                                                                        |
| **`join_existing`** | Coalesces equivalent requests onto the active in-flight execution                 | `equivalence_key` (max `128` chars) to verify matching invocation intent |

Manage policies cleanly via the CLI or `/v1/account/operation-policies`:

```sh
gregale job lock-policy list
gregale job lock-policy set invoice-sync ...
gregale job lock-policy delete invoice-sync
```

Attach the policy to any account-owned trigger (`cron`, `inbound_webhook`, `broker`, or `job_schedule`) using `PUT /v1/account/operation-trigger-bindings/{source}/{id}` with an `Idempotency-Key` header:

- **Security scope never comes from user input:** Account and `platform-tenant` scope are derived from authenticated credentials; the business `key` (string, number, or boolean) only partitions locks inside that verified scope.
- **Non-destructive retirement (`409` protection):** Calling `DELETE /v1/account/operation-policies/{name}` refuses (`409 Conflict`) if any pending/running operations or active trigger bindings still reference it. Once idle, retirement releases the active-policy quota slot while preserving ownership generations and receipts permanently (a retired name cannot be recreated).

## Distributed lock options compared

| Mechanism                                | Extra infrastructure required                      | Scope & coordination modes                                         | Duplicate wakeups avoided                                  |
| ---------------------------------------- | -------------------------------------------------- | ------------------------------------------------------------------ | ---------------------------------------------------------- |
| **Gregale Exclusive Operation Policies** | None (built into scheduler/trigger admission)      | `account` or `platform-tenant`; `queue`, `reject`, `join_existing` | Yes—resolved before starting duplicate worker instances    |
| **Redis + Redlock**                      | Dedicated Redis instance(s)                        | App-managed keys, TTL leases & retry loops                         | No—worker wakes, acquires connection, then exits if locked |
| **PostgreSQL `pg_advisory_lock`**        | Existing Postgres DB (holds open session per lock) | Session/transaction level integer key                              | No—worker must boot and hold DB pool connection open       |

## Limits

- **Deploy-write scope & MFA:** Policy mutations (`PUT` / `DELETE`) require `deploy:write` scope and MFA when configured on the account.
- **No dynamic app-side arbitrary mutexes:** Exclusive operation policies coordinate **trigger bindings, recurring job schedules, and admitted platform work** (`ExclusiveOperationRequest` / `ExclusiveJobOperationRequest`); if you need sub-millisecond in-memory locking inside tight HTTP handler loops, keep using Postgres row locks (`SELECT ... FOR UPDATE`) or Redis.
- **Retired policy names stay reserved:** Retiring a policy permanently locks its name (`^[a-z][a-z0-9-]{0,62}$`) to protect audit/ownership history.

See [CLI command tree (`/docs/cli-command-tree`)](/docs/cli-command-tree), [Prevent overlapping cron jobs](/articles/prevent-overlapping-cron-jobs), and [Durable webhooks and workflows](/features/durable-webhooks-and-workflows).

## Sources

Endpoints, contention modes, and retirement rules come from Gregale's OpenAPI specification (`tags: [exclusive-operations]`, `/v1/account/operation-policies`, `/v1/account/operation-trigger-bindings/{source}/{id}`) and [CLI command tree](/docs/cli-command-tree).
