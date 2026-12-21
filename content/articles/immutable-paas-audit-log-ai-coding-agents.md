**When AI coding agents or automation keys interact with production alongside human engineers, debugging an incident or passing a compliance check requires separating _live security events_, _post-deletion evidence_, _deployment mutations_, and _opt-in gateway request logs_. Gregale splits those into four append-only or bounded audit surfaces across its CLI and API.**

## Overview of Gregale's 4 audit surfaces

| Surface                                | Endpoint / CLI                                                                       | What it records                                                                                 | Retention & privacy posture                                                                                                                                               |
| -------------------------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Auth & account security events**     | `GET /v1/audit-events`, `GET /v1/audit-events/{id}`, `gregale audit`                 | Logins, logouts, key mints/deletes, secret sets/deletes, plan changes, account deletion/restore | Append-only live `events` table; bounded (`limit <= 100`), full export via `GET /v1/account/export`; cross-account ID lookups return indistinguishable `404`              |
| **Post-deletion compliance audit log** | `GET /v1/audit-log` (MFA-gated)                                                      | Foreign-key-free `audit_log` rows replayable after apps, keys, or accounts are deleted          | Append-only (spec targets ISO 27001 SoA A.5.33 retention); requires MFA session or `{admin, apps:read}` key; `account_id` pinned per caller (`account_id IS NULL` hidden) |
| **Deployment & env / agent mutations** | `GET /v1/deployments/{id}/audit`, `gregale env audit`, `gregale mcp connection undo` | Per-deployment audit timeline, secret/env audits, and reversible 7-day non-code agent mutations | Scoped per account/resource (IDOR check runs before returning rows)                                                                                                       |
| **Gateway request audit (opt-in)**     | `GET /v1/apps/{slug}/audit/requests`                                                 | Exact per-request gateway records (verified consumer & tenant IDs, trusted gateway source IP)   | **Opt-in only**, `30`-day retention, default `24h` / max `31`-day query window; MFA or authorized API key                                                                 |

## Inspecting security & secret events

Pull recent account security events or secret audit entries from the terminal:

```sh
gregale audit
gregale env audit
```

For post-deletion audit verification (`GET /v1/audit-log`), every caller must pass MFA verification and carries `account_id` isolation inside the SQL predicate—meaning a customer key can never enumerate cross-account row IDs (`GET /v1/audit-events/{id}` returns an indistinguishable `404`) or read anonymous background rows (`account_id IS NULL`).

## Combining audit logs with AI coding-agent guardrails

If you issue scoped `--agent` API keys (`gregale key create coding-agent --agent`), auditability pairs directly with three active enforcement controls:

1. **Pre-mutation approval reasons:** `--agent-reason` (`Gregale-Agent-Reason`) is recorded in the review page, approval email, and agent activity log before production deploys, deletes, credential rotations, or billing mutations run (`428 approval_required`).
2. **7-day non-code undo:** Environment variable, scaling, and domain mutations made by agents stay in a 7-day reversible audit log (`gregale mcp connection undo <id> --plan`).
3. **Gateway request attribution (`opt-in`):** Enabling `/v1/apps/{slug}/audit/requests` records exact completed requests rather than sampled debugger buckets, tagging verified API consumer and platform-tenant IDs (without inferring internal app user IDs).

## Limits

- **Request audit privacy tradeoff & 30-day window:** Exact gateway request audit records (`GET /v1/apps/{slug}/audit/requests`) are **opt-in**, purged after `30` days, lack cursor export today (bounded list, not a WORM compliance archive), and may capture literal URL path segments on undeclared route candidates—review privacy requirements before enabling.
- **Live event list pagination vs full pull:** `GET /v1/audit-events` returns up to `100` rows per query; pull complete historical exports (combined with GDPR-action rows) via `GET /v1/account/export`.

See [CLI command tree](/docs/cli-command-tree), [Approve an AI agent's risky requests](/articles/ai-agent-production-approval), and [Undo what an AI agent changed](/articles/undo-ai-agent-changes).

## Sources

Audit endpoints, retention scopes, MFA gates, and IDOR isolation come from Gregale's OpenAPI specification (`/v1/audit-events`, `/v1/audit-events/{id}`, `/v1/audit-log`, `/v1/deployments/{id}/audit`, `/v1/apps/{slug}/audit/requests`) and [CLI command tree](/docs/cli-command-tree).
