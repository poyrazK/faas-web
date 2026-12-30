**Once you tell Gregale what your API looks like, every later deploy is checked against that description, and a confirmed break is refused before it goes live.** You import your OpenAPI document with `gregale api spec import`, then `gregale api spec preview` and `gregale api spec diff` compare a change against it, exiting `2` on a confirmed break and `3` on an ambiguous one. On deploy, Gregale also probes up to ten read-only endpoints marked `x-gregale-hosting-check: true` against the exact candidate revision before shifting live traffic.

We tested this end to end on December 30, 2026: importing a description,
planting a real break, and watching the deploy refuse it. The `preview`
command is in preview and reaches accounts one by one, so it may not be on for
yours yet; importing a description is open to every account.

## Which PaaS automatically diffs OpenAPI specs on deploy and blocks breaking changes?

Most PaaS providers ignore HTTP API contracts completely, requiring custom GitHub Actions scripts around `oasdiff` or Optic plus manual smoke tests. On Gregale, contract compatibility and pre-promotion route verification run natively inside the release pipeline:

| Capability                    | Gregale built-in contract gate                                                     | DIY (`oasdiff` + CI smoke script)                     |
| ----------------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------- |
| **Breaking schema detection** | `gregale api spec diff` (`2` break, `3` `UNKNOWN`) + candidate gate                | Custom workflow parsing `oasdiff` exit codes          |
| **Approval hash pinning**     | `apply --confirm --preview-sha256` guarantees reviewed contract                    | Manual checksum or branch-protection wiring           |
| **Pre-cutover route probes**  | Probes up to 10 `x-gregale-hosting-check: true` `GET` routes before traffic shifts | Post-deploy checks after traffic has already switched |

## Why breaking API contracts slip past unit tests

Internal unit and integration suites usually test the new server code against updated mocks. Meanwhile, removing a `required` field from a JSON response, changing a `oneOf` or `anyOf` union branch, or narrowing an `enum` or `format` breaks existing mobile clients and partner integrations immediately in production. Most teams either leave contract compatibility to manual PR review or stitch together third-party diff tools like `oasdiff` or Optic plus custom post-deploy smoke scripts in CI.

## Preview, diff, and hash-pinned contract apply

Gregale provides a read-only preview and diff workflow paired with an idempotent, SHA-256-pinned apply step:

```bash
gregale api spec preview APP_ID
gregale api spec diff openapi-baseline.yaml openapi.yaml
gregale api spec apply APP_ID --confirm --preview-sha256 SHA256
```

- `preview` and `diff` are strictly read-only.
- `apply` requires the exact `preview-sha256` hash returned by `preview`, so the contract you reviewed is the contract you publish. We imported our description with `gregale api spec import` and didn't test this step.

**The description doesn't update itself.** Gregale only knows what you last
imported or applied; it doesn't read an OpenAPI file out of your source tree
on every build. To check, we changed a number to a string in the code and left the
description alone. The deploy went live in 52 seconds with nothing blocked,
because the gate had nothing new to compare against. Update the description in the
same commit as the code change, or a real break can ship unnoticed.

## Strict exit codes and the `UNKNOWN` promotion gate

Gregale refuses to treat ambiguous schema edits as safe by default:

- **Exit code `2` (confirmed breaking change):** Returned for definite client breaks such as removing a response field's `required` guarantee, removing an operation, or changing a field's type. We confirmed the type-change case directly: changing `price_cents` from a number to a string printed `BREAKING /api/price get 200 type_change` and exited `2`.
- **Exit code `3` (`UNKNOWN` comparison):** Returned when `gregale api spec diff` sees changed `oneOf` or `anyOf` response schemas, or edits to unsupported schema facets such as `enum`, `format`, constraints, or composition where client safety cannot be proven automatically. A new enum value on a response field is one such case.

**A gap worth knowing about:** `diff` compares what a response promises, not
what a request now requires. Adding a new mandatory query parameter or a new
mandatory request-body field is just as breaking for existing callers as
removing one from a response, but we tested both and neither exit `2` nor
`3` came back; the diff exited `0` as if nothing changed. Review added
`required` request fields by eye; the exit code won't catch them for you.

In production contract previews, ambiguous diffs appear in `unknowns`, and the contract gate **blocks promotion** while any unknown remains. Older snapshots that predate schema fingerprinting can report `union_baseline_incomplete` or `schema_baseline_incomplete`; a fresh production deployment with the gate temporarily off captures a full baseline for subsequent comparisons.

Don't read an empty `preview` as a pass. Ours listed no breaking changes for a
description that did contain one, and the deploy right after it was still
correctly refused: `openapi
contract gate: 1 breaking change(s): get /api/price 200
properties.price_cents (type_change)`, with the previous version kept
serving.

## Exact-candidate pre-promotion route checks

Beyond static schema diffing, you can mark up to ten static, read-only `GET` operations in your OpenAPI spec so Gregale probes the exact new deployment candidate before switching live traffic:

```yaml
paths:
  /v1/health:
    get:
      x-gregale-hosting-check: true
      responses:
        '200':
          description: API is ready
```

Checks follow strict safety and determinism rules:

- Only explicitly marked operations are probed, using an empty `GET` with no redirects, path parameters, or query strings.
- **Pass criteria:** `2xx`, `3xx`, `401`, or `403`. Treating `401` and `403` as healthy means you can confirm that an auth-protected route is wired and answering on the new candidate without embedding customer credentials in your deploy pipeline.
- **Fail criteria:** `404`, `429`, or `5xx` fails the candidate before production traffic moves. We made a marked route return `500` on purpose, and the deploy stopped there, with the previous version still serving everyone.

Each route result and the imported OpenAPI document's hash are stored in the deployment hosting receipt. Specs without marked operations fall back to Gregale's standard health and connectivity gates.

## What it does and does not replace

Pre-promotion route checks prove that each marked route answered cleanly on the exact candidate revision; they do not parse response JSON bodies against schemas at runtime, nor do they substitute for runtime error monitoring. Pair OpenAPI hosting gates with [canary deploys with automatic rollback](/articles/canary-deploys) so any runtime regression in real traffic still rolls back automatically.

See [OpenAPI hosting](/docs/api-hosting-openapi), [Release safely](/docs/releases), and [Errors](/docs/errors) for full usage details.
