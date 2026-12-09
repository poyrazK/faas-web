## Results

**Gregale (`16/16`)** and **AWS Bedrock AgentCore Runtime (`12/16`)** are the highest-scoring platforms across eight documented requirements for remote Streamable HTTP MCP hosting checked on **December 9, 2026**, followed by **Google Cloud Run (`10/16`)**, **Vercel (`10/16`)**, **Cloudflare Workers (`9/16`)**, **Azure Functions (`8/16`)**, **Fly.io (`6/16`)**, and **Render (`5/16`)**.

Every score in this report comes from each vendor's published MCP hosting documentation and runtime configuration guides in `vendors.json`, scored `0` (none), `1` (partial / DIY), or `2` (first-class built-in capability) by `analyze.py`. Most general-purpose clouds give you HTTPS container or serverless hosting plus an OAuth/IAM perimeter, while leaving MCP-specific lifecycle safety—per-tool scope hiding, browser `Origin` denial by default, pre-cutover `initialize` + `tools/list` probes, and tool-catalog drift alerts—to custom middleware.

| Platform                          | Hosting unit                                                       | Plan minimum                                      |     Score | Full | Partial | None | Source                                                                                                       |
| --------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------- | --------: | ---: | ------: | ---: | ------------------------------------------------------------------------------------------------------------ |
| **Gregale**                       | MicroVM service via `gregale mcp server deploy` (Node, Go, Python) | Hobby ($10/mo; Free unavailable for MCP)          | **16/16** |    8 |       0 |    0 | [Docs](/docs/mcp-hosting)                                                                                    |
| **AWS Bedrock AgentCore Runtime** | Isolated AgentCore microVM + Gateway & Identity                    | AWS pay-per-use (runtime vCPU/memory + Gateway)   | **12/16** |    5 |       2 |    1 | [AWS docs](https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/runtime-mcp.html)                   |
| **Google Cloud Run**              | Managed container service serving `/mcp`                           | Pay-per-use with free tier (`240k` vCPU-s/mo)     | **10/16** |    4 |       2 |    2 | [GCP docs](https://docs.cloud.google.com/run/docs/host-mcp-servers)                                          |
| **Vercel**                        | Fluid Compute Next.js / Function route via `mcp-handler`           | Hobby ($0) / Pro ($20/mo for `800s` max duration) | **10/16** |    4 |       2 |    2 | [Vercel docs](https://vercel.com/docs/mcp/deploy-mcp-servers-to-vercel)                                      |
| **Cloudflare Workers**            | Workers + `McpAgent` / `createMcpHandler`                          | Workers Free ($0) / Paid ($5/mo)                  |  **9/16** |    3 |       3 |    2 | [Cloudflare docs](https://developers.cloudflare.com/agents/model-context-protocol/guides/remote-mcp-server/) |
| **Azure Functions**               | Custom handler or Azure Functions MCP extension                    | Flex Consumption / Consumption pay-per-use        |  **8/16** |    2 |       4 |    2 | [Azure docs](https://learn.microsoft.com/azure/azure-functions/functions-mcp-tutorial?tabs=self-hosted)      |
| **Fly.io**                        | Fly Machine (HTTP `/mcp` or `fly mcp launch` wrapper)              | Usage-based (~$2.19/mo for `256 MB` 24/7)         |  **6/16** |    1 |       4 |    3 | [Fly.io guide](https://fly.io/learn/host-a-remote-mcp-server)                                                |
| **Render**                        | Web Service or `render.yaml` Blueprint                             | Free ($0, spins down) / Starter ($7/mo)           |  **5/16** |    0 |       5 |    3 | [Render guide](https://render.com/articles/building-and-hosting-mcp-servers-a-complete-guide)                |

## Criterion-by-criterion breakdown

1. **Streamable HTTP MCP hosting (`6` full, `2` partial):** **Gregale**, **AWS AgentCore** (`serverProtocol=MCP` on port `8000 /mcp`), **Google Cloud Run**, **Vercel** (`mcp-handler`), **Cloudflare Workers** (`createMcpHandler`), and **Azure Functions** (`azd up` custom handler / MCP extension) provide first-party Streamable HTTP guides and starters. **Fly.io** documents wrapping `stdio` servers with `supergateway` / `fly mcp launch` alongside HTTP containers, and **Render** ships generic web-service starter templates (`partial`).
2. **OAuth 2.1 / bearer auth integration (`5` full, `3` partial):** **Gregale** (`--auth external-oauth` JWKS + RFC 9728 metadata), **AWS AgentCore** (IAM SigV4 or `CUSTOM_JWT` / OAuth 2.0 Identity), **Vercel** (`withMcpAuth` + `protectedResourceHandler`), **Cloudflare Workers** (`workers-oauth-provider`), and **Google Cloud Run** (IAM Invoker / ID token / IAP) document complete auth integrations. **Azure Functions** defaults to `x-functions-key` (with Easy Auth preview), while **Fly.io** and **Render** rely on custom bearer/OAuth middleware (`partial`).
3. **Per-tool scope allowlists (`2` full, `2` partial, `4` none):** Only **Gregale** (`tool_scopes`, `resource_scopes`, and `prompt_scopes` allowlists in `gregale-mcp.json`, returning `403 tool_access_denied` and hiding unlisted tools) and **AWS AgentCore Gateway** (Cedar policies evaluated against JWT claims) enforce per-tool authorization natively. **Cloudflare** (`getMcpAuthContext()`) and **Vercel** (`verifyToken`) pass scopes into application handlers (`partial`), whereas **Cloud Run**, **Azure Functions**, **Fly.io**, and **Render** gate at the HTTP boundary (`none`).
4. **Browser `Origin` allowlist by default (`1` full, `5` partial, `2` none):** **Gregale** (`allowed_origins` empty by default, verified by `gregale mcp server doctor`) denies browser `Origin` headers unless explicitly allowlisted (`full`). **AWS AgentCore**, **Cloud Run**, **Vercel**, **Cloudflare Workers**, and **Azure Functions** rely on IAM/CORS/route header policies (`partial`); **Fly.io** and **Render** pass browser headers through to your server unless middleware checks them (`none`).
5. **Slow tool timeout >= 300s (`5` full, `3` partial):** **Gregale** Pro raises request timeout to `300s` on the first MCP deploy (up to `900s` on Scale; Hobby is capped at `60s`), **Vercel** allows `300s` Hobby / `800s` Pro under Fluid Compute, **Cloud Run** defaults to `300s` (up to `3,600s`), **AWS AgentCore** supports long-running session lifecycles, and **Fly.io** Machines run without `60s` serverless caps (`full`). **Cloudflare Workers** Paid defaults to `30s` CPU time (configurable up to `5m`), **Azure Functions** recommends Durable Functions start-and-poll patterns past its HTTP bounds, and **Render** recommends returning async job IDs (`partial`).
6. **Pre-cutover MCP protocol check (`1` full, `5` partial, `2` none):** **Gregale** runs an automated MCP client probe (`initialize`, ping, and `tools/list`) against every new revision before cutting traffic over (`full`). Container/gateway platforms (**AgentCore**, **Cloud Run**, **Azure Functions**, **Fly.io**, **Render**) run generic HTTP/TCP readiness checks (`partial`), while **Cloudflare Workers** and **Vercel** promote builds without a pre-cutover `tools/list` probe (`none`).
7. **Scheduled readiness & tool drift lock (`1` full, `7` none):** **Gregale** provides scheduled `mcp-readiness-policy` probes (`>= 60s`, emitting `mcp_readiness_unhealthy`) plus `gregale mcp server lock` / `watch` to catch unreviewed catalog or schema changes (`full`). None of the seven comparison platforms ships a built-in CLI tool-catalog lock/drift watcher (`none`).
8. **Scale to zero between bursts (`6` full, `2` partial):** **Gregale** (Hobby+ paid tiers), **AWS AgentCore** (microVM active CPU billing + session reclamation), **Google Cloud Run** (request-based billing), **Vercel Fluid Compute**, **Cloudflare Workers**, and **Azure Functions** Consumption/Flex scale compute billing down to `$0` during idle gaps (`full`). **Fly.io** (`auto_stop_machines = "suspend"` still bills rootfs storage and guides often suggest `min_machines_running = 1`) and **Render** (`Free` spins down after `15m` with `30s+` cold start risk; `Starter` at `$7/month` runs 24/7) score `partial`.

## Choosing the right host

- **Already on AWS, Vercel Free, or Cloudflare Free:** **AWS Bedrock AgentCore Runtime** fits teams already running Amazon Cognito, IAM, and Bedrock models; **Vercel** and **Cloudflare Workers** give `$0` starter tiers for Node/TypeScript MCP servers if you wire scope checks and health monitoring yourself.
- **Standard Node, Python, or Go MCP servers needing zero ops glue:** **Gregale** (`$10/month` Hobby for `60s` max tools; `$30/month` Pro for `300s` tools) bundles `gregale mcp server init` / `deploy` / `doctor` / `lock` / `watch`, external OAuth 2.1 JWKS, per-tool scope allowlists, pre-cutover `tools/list` validation, and scale-to-zero parking. See [Host an MCP server](/docs/mcp-hosting) and [Host a remote MCP server in 2026](/articles/mcp-server-hosting).

## Data and reproduction

Download the [complete reproduction kit](/research/mcp-server-hosting-matrix-2026-12-09/reproduction.tar.gz) and run this command inside the extracted directory:

```sh
python3 analyze.py --verify
```

- [Hosting scoring criteria (JSON)](/research/mcp-server-hosting-matrix-2026-12-09/criteria.json)
- [Platform documentation inputs and citations (JSON)](/research/mcp-server-hosting-matrix-2026-12-09/vendors.json)
- [Calculated leaderboard and criterion totals (JSON)](/research/mcp-server-hosting-matrix-2026-12-09/summary.json)
- [Deterministic Python scorer](/research/mcp-server-hosting-matrix-2026-12-09/analyze.py)
- [Kit instructions (Markdown)](/research/mcp-server-hosting-matrix-2026-12-09/README.md)

## Limits

- **Gregale availability and timeout tiers:** Remote MCP hosting on Gregale is in **Beta** and requires a paid plan (**Free cannot deploy MCP servers**). On **Hobby (`$10/month`)**, max request timeout is capped at **`60s`**—`300s` (and up to `900s` on Scale) requires **Pro (`$30/month`)** or higher. Gregale runs in a single region (Beauharnois, Canada), so multi-region edge POP latency favors **Cloudflare Workers** or **Vercel**.
- **Scope-matrix perspective:** The 8 criteria intentionally weight MCP-native protocol safety (`tools/list` pre-cutover probes, tool drift lock, browser `Origin` denial, per-tool scopes) alongside transport, auth, timeouts, and scale-to-zero. Pure raw compute cost or global edge latency would rank Cloudflare Workers and Vercel Free higher.

## Sources

- [Gregale MCP hosting docs](/docs/mcp-hosting) and [Host a remote MCP server in 2026](/articles/mcp-server-hosting)
- [AWS Bedrock AgentCore Runtime MCP docs](https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/runtime-mcp.html)
- [Google Cloud Run MCP hosting docs](https://docs.cloud.google.com/run/docs/host-mcp-servers)
- [Deploy MCP servers to Vercel](https://vercel.com/docs/mcp/deploy-mcp-servers-to-vercel)
- [Cloudflare Workers remote MCP guide](https://developers.cloudflare.com/agents/model-context-protocol/guides/remote-mcp-server/) and [Cloudflare MCP authorization](https://developers.cloudflare.com/agents/model-context-protocol/authorization/)
- [Azure Functions MCP tutorial](https://learn.microsoft.com/azure/azure-functions/functions-mcp-tutorial?tabs=self-hosted)
- [Fly.io: host a remote MCP server](https://fly.io/learn/host-a-remote-mcp-server)
- [Render: building and hosting MCP servers](https://render.com/articles/building-and-hosting-mcp-servers-a-complete-guide)
