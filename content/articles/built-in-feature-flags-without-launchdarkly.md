**If you want atomic percentage rollouts, instant kill switches, immutable version history, and one-command rollbacks without paying per-seat LaunchDarkly or Statsig fees, Gregale includes built-in environment-scoped feature flags (`gregale flag`) backed by optimistic concurrency, deterministic hashing, and zero-exposure decision inspection.**

## Built-in feature flag primitives on Gregale

Feature flags live under each project and environment (`/v1/projects/{slug}/environments/{environment}/flags`) and manage boolean flags, named variants, targeting rules, kill switches, and experiments through the CLI and control-plane API:

```sh
gregale flag enable new-checkout
gregale flag rollout set new-checkout 25
gregale flag rule create new-checkout ...
gregale flag kill set new-checkout
gregale flag kill unset new-checkout
gregale flag stale list
```

Every publication works with strict version control rather than untracked dashboard toggles:

1. **Optimistic atomic writes (`expected_version`):** `PUT /v1/projects/{slug}/environments/{environment}/flags` requires `expected_version` (`0` on initial creation; returns `409 Conflict` if another teammate or agent changed the config first). Allocation seeds remain immutable across updates.
2. **Immutable version history & rollback:** Every publish creates an immutable configuration version (`GET .../flags/versions?before_version=...`). Rolling back (`POST .../flags/rollback`) publishes a chosen historical configuration forward as a new version while preserving audit history.
3. **Zero-exposure inspection (`POST .../flags/{key}/inspect`):** Simulate exact boolean or named-variant evaluation for a `customer_id` / `subject_id` against current or historical versions—returning exact `reason` (`rule_match`, `default`, `disabled`, `customer_missing`, `flag_missing`), `bucket` (`0..9999`), and `config_version`—without polluting exposure telemetry.
4. **Built-in edge overrides & experiments:** Includes edge evaluation sync (`gregale flag edge set / list / delete`), mutual-exclusion layers, holdouts, and experiment promotion (`gregale flag experiment create / start / stop / promote`).

## Built-in flags vs external flag SaaS

| Capability                                | Gregale Feature Flags (`gregale flag`)                              | LaunchDarkly / External Flag SaaS          | DIY Postgres / JSON env var               |
| ----------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------ | ----------------------------------------- |
| **Atomic multi-flag versions + rollback** | Built in (`expected_version` CAS + immutable version history)       | Paid tiers / per-project audit logs        | Manual DB migrations or redeploy required |
| **Dry-run customer rule simulation**      | Built in (`POST .../flags/{key}/inspect`, zero exposure logged)     | Available inside vendor console            | None                                      |
| **Per-seat SaaS bill**                    | None beyond Gregale plan                                            | Per-seat + MAU / client connection pricing | `$0` SaaS cost                            |
| **SDK distribution today**                | From `github.com/gregale-dev/gregale-*` repos (not on npm/PyPI yet) | Public npm / PyPI / Maven packages         | Custom code                               |

## Limits (read carefully before adopting)

- **Operator flag (`FAAS_FLAGS_ENABLED`) & progressive enablement:** The `/v1/projects/{slug}/environments/{environment}/flags` endpoints require operator enablement via `FAAS_FLAGS_ENABLED` on the target cluster/account (`Get/Put` return disabled/forbidden if off).
- **SDKs are on npm, PyPI and the Go module proxy:** As documented in [Install the SDKs](/docs/sdks), install the feature-flag SDKs with `go get github.com/gregale-dev/gregale-go`, `pip install gregale-sdk` (do **not** install the unrelated PyPI `faas_sdk` or `faas-sdk` packages), or `npm install @gregale/sdk-node`.
- **Credential boundaries & MFA:** App deploy tokens cannot read project-wide customer targeting lists (`account`-scoped read credentials are required); flag mutations require `deploy:write` scope and MFA when configured.

See [feature flags and analytics on Gregale](/features/feature-flags) for a tested rollout, and [Install the SDKs](/docs/sdks), [CLI command tree](/docs/cli-command-tree), and [Undo what an AI agent changed](/articles/undo-ai-agent-changes).

## Sources

API endpoints, `UpdateFeatureFlagsRequest` / `InspectFeatureFlagRequest` schemas, and `FAAS_FLAGS_ENABLED` gating come from Gregale's OpenAPI specification (`tags: [flags]`). CLI subcommands and SDK status come from [CLI command tree](/docs/cli-command-tree) and [Install the SDKs](/docs/sdks).
