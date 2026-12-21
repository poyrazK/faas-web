**To host an MCP server, run it as a web service that speaks Streamable
HTTP over HTTPS.** If your server only speaks stdio, it needs an HTTP
gateway or a change of transport before a remote client can connect.
For a server that already speaks HTTP, start with the longest tool call
and the permissions each user needs.

**Where can I host a remote MCP server with per-tool permissions?**
Gregale’s starters let you assign OAuth scopes to each tool in a configuration
file. On Cloudflare Workers you can make the decision in your server code.
For an existing fleet of servers, a gateway can apply a common policy.
[Compare the three approaches and test two callers](#per-tool-permissions-for-a-remote-mcp-server).

If you want a coding agent to deploy your API, [compare hosting platforms
with deployment and rollback tools](/articles/hosting-mcp-server-deploy-logs-rollback).
If you run the MCP endpoint yourself, see [what happened when a new release
failed discovery](#what-happens-if-a-new-release-cannot-list-its-tools).

| What you already have                  | Where to start                       | What to verify                                                                          |
| -------------------------------------- | ------------------------------------ | --------------------------------------------------------------------------------------- |
| A local stdio server                   | Fly.io’s gateway approach            | Can the gateway translate your tools to Streamable HTTP and restrict who can call them? |
| A container with an HTTP endpoint      | Cloud Run or Render                  | Can your client authenticate, and will a slow tool finish within the request limit?     |
| A Next.js app or a Worker              | Vercel or Cloudflare Workers         | Can the tool run within the runtime’s CPU and duration limits?                          |
| An existing AWS or Azure deployment    | AgentCore Runtime or Azure Functions | Will the client work with the access method your team uses?                             |
| A server that changes tools frequently | Gregale                              | Does discovery work before traffic moves? Can you also check for missing tools?         |

For example, a tool that takes 90 seconds exceeds Gregale Hobby’s 60-second
limit. Pro allows 300 seconds, provided the client also waits that long.
For occasional calls, [compare the monthly cost at three traffic levels](/articles/mcp-server-hosting-cost)
before choosing a plan.

New to MCP? [What is an MCP server?](/articles/what-is-an-mcp-server) explains
how local and remote clients connect.

## How other platforms compare

For a closer look at which hosts check tool permissions and detect catalog
changes, see the [MCP hosting scores for eight platforms](/research/mcp-server-hosting-matrix-2026-12-09)
with its scoring criteria and vendor sources.

| Platform                          | How you deploy                                                                                                  | Who may call it                                                                                                    | Worth knowing                                                                                                                                                                                     |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Gregale**                       | `gregale mcp server deploy` from a starter or your own code                                                     | Open, or JWT access tokens from your OAuth provider with per-tool scopes                                           | Each release is checked as an MCP client before it takes traffic; idle servers park (beta, Hobby+)                                                                                                |
| **Cloudflare Workers**            | Scaffold a Worker from Cloudflare's MCP template and deploy it to `workers.dev`                                 | Build an authorization server with Cloudflare's Workers OAuth Provider library                                     | Runs on Cloudflare's Workers runtime, so the server is written for Workers                                                                                                                        |
| **Vercel**                        | Add an MCP route to a Next.js app with the `mcp-handler` package                                                | `withMcpAuth` checks bearer tokens; you bring the authorization server                                             | Each tool call is bounded by the function's maximum duration: 300 seconds by default, 800 on Pro                                                                                                  |
| **Google Cloud Run**              | Deploy a container that serves Streamable HTTP; stdio servers are not supported                                 | Private by default: callers need the Cloud Run Invoker role, an ID token or IAP                                    | Fits teams already on Google Cloud                                                                                                                                                                |
| **AWS Bedrock AgentCore Runtime** | The AgentCore CLI, or an ARM64 container image pushed to Amazon ECR                                             | AWS IAM (SigV4) or OAuth                                                                                           | The server listens on port 8000 and answers at `/mcp`                                                                                                                                             |
| **Fly.io**                        | `fly launch` from a project that serves Streamable HTTP; stdio servers through supergateway or `fly mcp launch` | A bearer token or OAuth in front of the public URL, or a private Flycast address                                   | With `auto_stop_machines = "suspend"` and `min_machines_running = 0`, an idle Machine suspends after several minutes and the next call waits for it; `min_machines_running = 1` keeps one running |
| **Render**                        | A web service with a start command such as `node server.js`, or a `render.yaml` Blueprint                       | Bearer tokens in Render's MCP templates; you add OAuth                                                             | Free instances spin down when idle and paid ones keep running; for long tools Render suggests returning a job ID and polling, because web services have a request timeout                         |
| **Azure Functions**               | `azd up` from Microsoft's sample; the server runs as a custom handler, enabled with a preview flag              | A function access key in the `x-functions-key` header by default, or built-in App Service authentication (preview) | Stateless Streamable HTTP only, no SSE; it can scale to zero when idle                                                                                                                            |

Checked against each vendor's own documentation on November 24, 2026:
[Cloudflare remote MCP server guide](https://developers.cloudflare.com/agents/model-context-protocol/guides/remote-mcp-server/),
[Cloudflare MCP authorization](https://developers.cloudflare.com/agents/model-context-protocol/authorization/),
[Deploy MCP servers to Vercel](https://vercel.com/docs/mcp/deploy-mcp-servers-to-vercel),
[Host MCP servers on Cloud Run](https://docs.cloud.google.com/run/docs/host-mcp-servers),
[Deploy MCP servers in AgentCore Runtime](https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/runtime-mcp.html),
[AgentCore MCP protocol contract](https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/runtime-mcp-protocol-contract.html).
Fly.io, Render, Azure Functions and AWS's hosting guidance were checked on
December 6, 2026:
[Fly.io: host a remote MCP server](https://fly.io/learn/host-a-remote-mcp-server),
[Fly.io MCP docs](https://docs.fly.io/model-context-protocol),
[Render: building and hosting MCP servers](https://render.com/articles/building-and-hosting-mcp-servers-a-complete-guide),
[Host a Node.js MCP server on Azure Functions](https://developer.microsoft.com/blog/host-your-node-js-mcp-server-on-azure-functions-in-3-simple-steps/),
[Azure Functions MCP tutorial](https://learn.microsoft.com/azure/azure-functions/functions-mcp-tutorial?tabs=self-hosted),
[AWS: MCP hosting strategy](https://docs.aws.amazon.com/prescriptive-guidance/latest/mcp-strategies/mcp-hosting-strategy.html).

## Three ways to run an MCP server

AWS's guidance on MCP hosting names three:

- **Local.** The client starts the server as a process on the user's machine
  and talks to it over stdio. There is no authentication between them.
- **Remote.** The server runs on a host and clients reach it over HTTPS,
  with authentication and authorization in one place. This page is about
  this one.
- **Behind a gateway.** A proxy in front of many servers handles
  authentication, routing and protocol translation.

## What an MCP server needs from a host

- **A Streamable HTTP endpoint.** Remote MCP clients connect over HTTPS. A
  server that only speaks stdio runs on the user's machine, not on a host.
- **A way to decide who may call it.** An open server lets anyone with the
  URL use every tool. Anything that touches private data needs access tokens
  from an identity provider, checked on every request.
- **Room for slow tools.** A tool that calls a model or searches a large
  dataset can take minutes, so the host's request timeout matters, and
  streaming progress keeps clients from giving up.
- **A check before each release.** A server can start and pass an HTTP
  health check while clients cannot discover its tools.
- **Low cost when idle.** Most MCP servers are called in bursts, by people
  and agents, and sit idle in between.

## Hosting an MCP server on Gregale

To try a tool before deploying anything, connect your MCP client to
`https://mcp-server-node.gregale.app/mcp` and ask it to call `add` with
2 and 3. The expected result is 5. Use sample inputs on this public server.

[Gregale’s MCP hosting](/features/mcp-hosting) is in beta on Hobby, Pro and
Scale. To run your own server, start the sample locally in one terminal.

```sh
gregale mcp server init --path ./my-mcp          # Node; add --runtime go or --runtime python
cd my-mcp && npm ci && npm start
```

In the second terminal, from `my-mcp`, check the local endpoint and deploy
the sample. Replace `my-mcp` in the deployment name and URL with a name
available to you.

```sh
gregale mcp server doctor --url http://127.0.0.1:8080/mcp --legacy
gregale mcp server deploy --path . --name my-mcp --size small
claude mcp add --transport http my-mcp https://my-mcp.gregale.app/mcp
```

Each starter comes with sample tools, a resource and a prompt, so it works
before you change anything. The Node starter is on GitHub as
[gregale-dev/mcp-server-node](https://github.com/gregale-dev/mcp-server-node).
The Python and Go starters are
[gregale-dev/mcp-server-python](https://github.com/gregale-dev/mcp-server-python) and
[gregale-dev/mcp-server-go](https://github.com/gregale-dev/mcp-server-go), and
[gregale-dev/mcp-server-typescript-oauth](https://github.com/gregale-dev/mcp-server-typescript-oauth)
is a TypeScript server that checks OAuth 2.1 tokens itself. `doctor` checks
discovery, origin rejection, protocol compatibility and streaming, locally or
against the live URL.

The deploy builds your source and starts the new version with no traffic.
Gregale then checks the MCP connection and lists the catalog before
moving traffic. The first deploy also turns streaming on and raises the
request timeout to 300 seconds (60 seconds on Hobby, the plan's maximum); on
Scale you can raise it to 900 seconds.

## What happens if a new release cannot list its tools?

**Gregale kept the previous version serving when the new version failed
`tools/list`.** On December 14, 2026, we sent 104 requests to the normal
app URL. All 52 tool lists and 52 calls to `greet` matched the original
version. The release history showed 100% of traffic on that version and
0% on the failed candidate.

We deployed the Node starter to a disposable Gregale app on Scale, using
the `small` size and CLI `v0.1.18-rc.403`. We changed the next version
to return JSON-RPC error `-32603` for `tools/list` and changed its greeting
so we could tell which version answered. Both versions returned HTTP 200
on their local health checks. On Gregale, the candidate passed its health
check, then failed catalog discovery with the same error.

| When we checked the app URL        | Lists with all three tools | Calls returning the original greeting |
| ---------------------------------- | -------------------------: | ------------------------------------: |
| Before the deploy command          |                     1 of 1 |                                1 of 1 |
| During the 114-second command      |                   48 of 48 |                              48 of 48 |
| After Gregale declined the release |                     3 of 3 |                                3 of 3 |

Each sample paired a list request with a direct call and waited two
seconds before the next pair during deployment. A gap between samples
could hide a brief interruption. This was one Gregale test with an open
server. The other providers above are compared using their documentation.

A valid list that omits a tool is a separate problem. To catch that,
[compare the catalog with a reviewed baseline](/articles/monitor-mcp-server-readiness-tool-drift).
A first deployment has no previous version to keep serving.

[Download the runnable example](/examples/mcp-release-check.zip) or
[inspect all 52 sample pairs](/examples/mcp-release-check.json).
Start with the local test in the README. The optional hosted run creates
a public sample app and uses billable compute. Use the same CLI to create
and deploy both versions. In a separate setup check, CLI `rc.343` failed
readiness on a starter created by `rc.403`. The matching CLI passed on
that same preview.

## Per-tool permissions for a remote MCP server

Suppose everyone can call `greet` but only some users can call `add`.
The [MCP tools specification](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)
allows the advertised catalog to depend on the caller. Check two things
separately. What does each caller see in `tools/list`? What happens when the
same caller requests `add` through `tools/call`?

| Where you want to manage access           | Example                                                                                                       | What you configure                                                                                                                                    |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Alongside the server code                 | [Gregale MCP starters](/docs/mcp-hosting#control-who-can-call-it)                                             | Map each tool to required scopes in `gregale-mcp.json`. The starter filters the catalog and checks calls. Your OAuth provider issues the tokens.      |
| In the application                        | [Cloudflare Workers](https://developers.cloudflare.com/agents/model-context-protocol/protocol/authorization/) | Register tools according to the user’s permissions or check access in each handler. A handler can deny a call even when the catalog shows the tool.   |
| At a gateway in front of existing servers | [Prefect FastMCP Gateway](https://www.prefect.io/fastmcp/gateway)                                             | Connect your identity provider and apply policies to tools based on user or group membership. Check that clients use the gateway for protected calls. |

We checked the documentation on December 15, 2026. The gateway is a policy
layer you can put in front of a host. The test below measures the Gregale
Node starter only.

### How to require two scopes on one tool

A new starter is open. Before adding tools that touch private data, put the
server behind your own OAuth provider:

```sh
gregale mcp server init --path ./private-mcp \
  --auth external-oauth \
  --issuer https://identity.example.com \
  --jwks-url https://identity.example.com/jwks \
  --resource https://private-mcp.gregale.app/mcp \
  --scopes mcp:tools
```

The server then accepts only JWT access tokens from that issuer, for that
resource, with the required scopes; your provider handles sign-in and consent.
Each tool, resource and prompt can require scopes of its own, and a caller
sees only what its token allows. A tool that is not listed in the scope map is
hidden and refused. Browser origins are refused unless you list them. Your
tool code still checks that the caller owns the records it asks for.

For example, set this `tool_scopes` map inside `auth` in the starter's
`gregale-mcp.json`. Keep the endpoint scope `mcp:tools` from the command
above. The empty array lets anyone with endpoint access call `greet`.
The `add` tool requires both math scopes.

```json
{
  "tool_scopes": {
    "greet": [],
    "add": ["math:read", "math:write"]
  }
}
```

We ran the Node starter's local authorization tests on December 14, 2026
with CLI `v0.1.18-rc.403`. Both callers had `mcp:tools`. These were the
results for MCP revisions `2026-07-28` and `2025-11-25`.

| Math scopes                  | Tools visible to the caller | Calling `add(7, 5)` |
| ---------------------------- | --------------------------- | ------------------- |
| `math:read`                  | `greet`                     | HTTP 403            |
| `math:read` and `math:write` | `add`, `greet`              | HTTP 200, sum 12    |

On December 15 we reran the [Node authorization tests](https://github.com/gregale-dev/mcp-server-node/blob/main/test/authorization-http.test.js)
with local identities. All four tests passed. The test alternates two
callers across eight concurrent catalog requests for each protocol version.
Each caller saw only its own tools.

To repeat the check in the [Node starter](https://github.com/gregale-dev/mcp-server-node),
run these commands from the repository root. No hosted app or cloud account
is required.

```sh
npm ci
node --test test/authorization-http.test.js
```

For a custom server, compare the restricted and authorized results with
the same tool and inputs. The restricted call must fail without running
the tool. The exact error format can vary by implementation.

When deploying your own server, follow the [OAuth deployment instructions](/docs/mcp-hosting#control-who-can-call-it).
If you bring a custom server, implement the checks in your application.

## Keeping it healthy

- **Idle servers.** When nobody calls the server, Gregale parks it. The first
  call after a park takes longer; the calls after it run at normal speed.
- **Readiness monitoring.** A readiness policy probes the live server every
  60 seconds or more, and an alert can tell you when it stops answering.
- **Catalog changes.** `gregale mcp server lock` saves the current tool
  definitions and `gregale mcp server watch` reports changes you didn't
  review. A production run of both is in
  [monitor an MCP server](/articles/monitor-mcp-server-readiness-tool-drift).
- **Logs and status.** `gregale logs my-mcp --follow` and
  `gregale mcp server status --app my-mcp` show what every replica is doing.

If several assistants share your servers, [AI gateway vs MCP
gateway](/articles/ai-gateway-vs-mcp-gateway) shows which one should check
access and which one should limit spend.

## Pricing

MCP hosting is included on Gregale's Hobby, Pro and Scale plans. An MCP server
is billed like any other app: by memory and time, and only while it runs, so a
parked server costs nothing. For a month worked out at 100, 1,000 and 10,000
tool calls a day on each platform, with measured cold starts, see
[How much does it cost to host an MCP server?](/articles/mcp-server-hosting-cost).
See [Gregale pricing](/pricing) and [Host an MCP server](/docs/mcp-hosting)
for the full guide, plus troubleshooting guides for [Streamable HTTP CORS & 406 errors](/articles/mcp-streamable-http-cors-session-id-error), [OAuth 401 & metadata mismatches](/articles/mcp-oauth-401-unauthorized-protected-resource-metadata), and [`tools/list` timeouts & schema drift](/articles/mcp-tools-list-timeout-schema-drift-deploy).
