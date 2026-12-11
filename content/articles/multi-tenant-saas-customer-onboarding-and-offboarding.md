**Shipping B2B multi-tenant SaaS on a PaaS breaks down when onboarding, hostname binding, rate cards, and customer churn are scattered across ad-hoc API scripts that leave orphaned credentials behind on offboarding. Gregale's Platform Tenants API (`gregale api tenant`) provides atomic additive onboarding with `dry_run` preview, deterministic reconciliation plans, and single-transaction offboarding with hash verification and durable receipts.**

_(For DNS TXT/CNAME setup, wildcard certificates, and host-header tenant routing in app code, see [Custom domains for your SaaS customers](/articles/custom-domains-for-saas-customers).)_

## 1. Atomic additive onboarding (`POST /v1/account/platform-tenants/apply`)

Instead of stitching four fragile calls in customer signup handlers, submit one retry-safe onboarding bundle combining:

- `external_ref` (your customer ID, up to `256` chars) and `name`
- `consumers` (API consumers linked to the tenant)
- `surfaces` / `surface_ids` (declarative tenant hostname surfaces)
- `dry_run: true` to validate the full plan without committing writes

Omitted resources are never accidentally detached during onboarding apply, letting billing upgrades add new surfaces safely.

## 2. Deterministic reconciliation preview (`POST .../reconciliation-plan`)

When your billing database drifts from platform state, preview exact changes read-only (`POST /v1/account/platform-tenants/{id}/reconciliation-plan`). Every resource in the desired bundle is classified into deterministic statuses (`create`, `link`, `keep`, `remove_candidate`, `unmanaged_retention`) without mutating production or detaching unmanaged objects.

## 3. Single-transaction offboarding with `expected_plan_hash`

Customer offboarding is two-phase so stale scripts can never revoke active customers by race condition:

1. **Preview (`POST /v1/account/platform-tenants/{id}/offboarding-plan`):** Computes the tenant state, exact actions, and a `64`-hex `plan_hash` without locking or mutating state.
2. **Apply (`POST /v1/account/platform-tenants/{id}/offboarding-plan/apply`):** Requires `{ "expected_plan_hash": "<sha256>" }` and an `Idempotency-Key` header. If the tenant changed since preview, Gregale rejects with **`409 Conflict`** and applies nothing.

When hashes match, one database transaction atomically:

- Suspends the tenant and disables delegated provisioning policies.
- Revokes linked consumer keys and tenant-bound access tokens.
- Detaches only **platform-managed** consumers, tenant surfaces, and hostnames (leaving manually created unmanaged resources untouched).
- Persists an immutable secret-free **offboarding receipt** (`GET /v1/account/platform-tenants/{id}/offboardings`) while preserving usage metering, billing statements, and reconciliation history.

## 4. Per-tenant commercial guardrails in CLI (`gregale api tenant`)

```sh
gregale api tenant plan list
gregale api tenant rate-card list
gregale api tenant spend-cap set ...
gregale api tenant trial set ...
gregale api tenant credit grant ...
gregale api tenant statement finalize ...
```

Account owners can also enforce tenant context at the edge proxy (`x-gregale-platform-tenant-required: true`) so requests missing a verified tenant token never reach application code.

## Limits

- **Tenant Surfaces cluster flag (`FAAS_TENANT_SURFACES_ENABLED`):** Multi-hostname SAN surface endpoints (`/v1/apps/{slug}/tenant-surfaces`) return `503` when `FAAS_TENANT_SURFACES_ENABLED` is off on a cluster. Standard per-app exact custom domains and Pro/Scale wildcard domains (`gregale domain create`) are GA via [Custom domains for your SaaS customers](/articles/custom-domains-for-saas-customers).
- **Async DNS & separate key minting:** DNS TXT verification and TLS certificate issuance remain asynchronous after `apply` returns; API keys and consumer credentials are minted separately (`gregale api tenant credentials apply`).

## Sources

API behaviors and schemas come from Gregale's OpenAPI specification (`tags: [platform-tenants]`, `tags: [tenant-surfaces]`), [Container compatibility headers](/docs/container-compatibility), and [CLI command tree](/docs/cli-command-tree).
