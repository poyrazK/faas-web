**To host an MCP server, run it as a web service that speaks the Streamable
HTTP transport over HTTPS, put OAuth or a bearer token in front of it, and
pick a host whose request timeout fits your slowest tool.** Cloudflare
Workers, Vercel, Google Cloud Run, Azure Functions, AWS Bedrock AgentCore
Runtime, Fly.io, Render and Gregale all document hosting one; the table
below compares them. A server that only speaks stdio runs on the user's
machine. To host it, wrap it in a gateway that serves HTTP, as Fly.io's guide
does with supergateway, or move it to Streamable HTTP.
New to MCP? [What is an MCP server?](/articles/what-is-an-mcp-server) explains
the protocol, its transports and what changed in the 2026-07-28 specification.

On Gregale, `gregale mcp server init` creates a working server in
Node, Go or Python, and `gregale mcp server deploy` puts it at
`https://<name>.gregale.app/mcp`, ready for Claude, Cursor, VS Code and other
MCP clients. Before a new version takes traffic, Gregale connects to it as an
MCP client and lists its tools; if that fails, the version already serving
keeps serving. An idle server parks and the next call wakes it. MCP hosting
is in beta, on the Hobby, Pro and Scale plans.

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
- **A check before each release.** A server that starts but cannot list its
  tools breaks every client connected to it.
- **Low cost when idle.** Most MCP servers are called in bursts, by people
  and agents, and sit idle in between.

## Hosting an MCP server on Gregale

```sh
gregale mcp server init --path ./my-mcp          # Node; add --runtime go or --runtime python
cd my-mcp && npm ci && npm start                 # run it locally
gregale mcp server doctor --url http://127.0.0.1:8080/mcp --legacy
gregale mcp server deploy --path . --name my-mcp --size small
claude mcp add --transport http my-mcp https://my-mcp.gregale.app/mcp
```

Each starter comes with sample tools, a resource and a prompt, so it works
before you change anything. The Node starter is on GitHub as
[gregale-dev/mcp-server-node](https://github.com/gregale-dev/mcp-server-node)
and runs as-is at `https://mcp-server-node.gregale.app/mcp`: add that URL to
a client to try it first. The Python and Go starters are
[gregale-dev/mcp-server-python](https://github.com/gregale-dev/mcp-server-python) and
[gregale-dev/mcp-server-go](https://github.com/gregale-dev/mcp-server-go), and
[gregale-dev/mcp-server-typescript-oauth](https://github.com/gregale-dev/mcp-server-typescript-oauth)
is a TypeScript server that checks OAuth 2.1 tokens itself. `doctor` checks
discovery, origin rejection, protocol compatibility and streaming, locally or
against the live URL.

The deploy builds your source and starts the new version with no traffic.
Gregale then initializes it, pings it and lists its catalog, and promotes it
only if that works. The first deploy also turns streaming on and raises the
request timeout to 300 seconds (60 seconds on Hobby, the plan's maximum); on
Scale you can raise it to 900 seconds.

## Control who can call it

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

## How other platforms compare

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

## Pricing

MCP hosting is included on Gregale's Hobby, Pro and Scale plans. An MCP server
is billed like any other app: by memory and time, and only while it runs, so a
parked server costs nothing. For a month worked out at 100, 1,000 and 10,000
tool calls a day on each platform, with measured cold starts, see
[How much does it cost to host an MCP server?](/articles/mcp-server-hosting-cost).
See [Gregale pricing](/pricing) and [Host an MCP server](/docs/mcp-hosting)
for the full guide, plus troubleshooting guides for [Streamable HTTP CORS & 406 errors](/articles/mcp-streamable-http-cors-session-id-error), [OAuth 401 & metadata mismatches](/articles/mcp-oauth-401-unauthorized-protected-resource-metadata), and [`tools/list` timeouts & schema drift](/articles/mcp-tools-list-timeout-schema-drift-deploy).
