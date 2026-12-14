**When slow remote MCP tool calls drop mid-run with `request_budget_exceeded`—or when a deploy silently changes tool schemas or stalls promotion—Gregale separates three controls: per-app request timeouts (up to `300s` default on Pro and `900s` on Scale), pre-cutover `initialize` + `tools/list` deploy probes, and `gregale-mcp.lock.json` catalog drift alerts.**

## 1. Fix `request_budget_exceeded` on long-running MCP tools

Calling external LLMs, running multi-file code analysis, or scanning large datasets regularly runs past standard `30`-second web timeouts:

| Plan                 | Default on first `mcp server deploy` | Maximum `--request-timeout` | CLI command to raise                                      |
| -------------------- | -----------------------------------: | --------------------------: | --------------------------------------------------------- |
| **Hobby** (`$10`/mo) |                                `60s` |                       `60s` | Maximum `60s` on Hobby (upgrade to Pro+ for longer tools) |
| **Pro** (`$30`/mo)   |                               `300s` |                      `300s` | Preserved if customized up to `300s`                      |
| **Scale** (`$99`/mo) |                               `300s` |       **`900s`** (`15 min`) | `gregale app my-mcp --request-timeout 900`                |

Two coding rules prevent silent hangs inside those budgets:

- **Stream progress notifications** (`stream_demo` pattern in Gregale starters) so SSE clients stay connected while tools run.
- **Avoid buffering full responses** in middleware; `gregale mcp server deploy` automatically turns streaming on (`--streaming-enabled`).

## 2. Debug failed pre-cutover `tools/list` deploy probes

By default, `gregale mcp server deploy` starts the candidate with no live
traffic and checks discovery, including `tools/list`, without invoking tools.
If discovery fails, the previous release keeps serving. On a first deploy
there is no previous version to fall back on.

[Reproduce a failed release and check which version answers](/articles/mcp-server-hosting#what-happens-if-a-new-release-cannot-list-its-tools).
The sample distinguishes an unavailable catalog from a valid list with a
missing tool. For the latter, compare the catalog with a reviewed baseline.

Diagnose why the new version failed discovery:

```sh
gregale mcp server doctor --url http://127.0.0.1:8080/mcp --legacy
gregale logs my-mcp --follow
```

If the server uses `external-oauth`, pass `--token-env MCP_ACCESS_TOKEN` on deploy so the pre-traffic probe presents a valid bearer token when listing the catalog.

## 3. Stop silent tool-schema drift with `lock`, `watch`, and readiness alerts

To prevent accidental parameter renames or breaking changes from reaching agents undetected, snapshot the expected tool catalog into `gregale-mcp.lock.json` and check releases against it:

```sh
# Capture baseline catalog lock
gregale mcp server lock --app my-mcp

# Verify a specific release matches the lock file
gregale mcp readiness --app my-mcp --release <deployment-id> --baseline gregale-mcp.lock.json

# Watch continuously for catalog drift
gregale mcp server watch --app my-mcp --baseline gregale-mcp.lock.json
```

For production alerting (`>= 60s` probe interval), enable monitoring on the readiness policy (`PUT /v1/apps/my-mcp/mcp-readiness-policy` with `monitor` enabled) and attach the **`mcp_readiness_unhealthy`** alert preset:

```sh
gregale alert create --app my-mcp --name "MCP readiness" \
  --metric mcp_readiness_unhealthy --comparison gt --threshold 0 --window-spec 5m \
  --webhook-url https://example.com/hook --webhook-secret-stdin
```

Monitoring and alerts report failures cleanly without automatically shifting live traffic.

## Limits

- Tools running longer than `60s` require **Pro (`$30`/mo)** or **Scale (`$99`/mo)**; Hobby caps request timeout at `60s`, and Free does not include MCP hosting.
- For OAuth-protected servers, `gregale mcp readiness` requires `--token-env` with a valid client access token.

See [Host an MCP server](/docs/mcp-hosting) and [Monitor an MCP server for readiness and tool drift](/articles/monitor-mcp-server-readiness-tool-drift).

## Sources

Timeouts, pre-cutover probe flow, `lock`/`watch` commands, and `mcp_readiness_unhealthy` metrics come from [Host an MCP server](/docs/mcp-hosting).
