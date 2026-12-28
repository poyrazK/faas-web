**To host an MCP server, run it as a web service that speaks Streamable
HTTP over HTTPS. Two kinds of provider do that: MCP-only hosts, such as
FastMCP Gateway, Manufact, Alpic, Arcade and Glama, and general platforms,
such as Cloudflare Workers, Vercel, Cloud Run, Render, Fly.io and Gregale
(we make it).** An MCP-only host usually adds sign-in and tool-call analytics.
A general platform runs the server next to the rest of your app.

| Your situation                                              | Start with                                      |
| ----------------------------------------------------------- | ----------------------------------------------- |
| A FastMCP server in a GitHub repository, for you or a team  | FastMCP Gateway, from the people behind FastMCP |
| A public server you want listed in ChatGPT and Claude       | Manufact or Alpic                               |
| Small tools you can write for the Workers runtime           | Cloudflare Workers                              |
| A Next.js app that needs one MCP route                      | Vercel                                          |
| A container, and your company uses Google Cloud or AWS      | Cloud Run or AgentCore Runtime                  |
| An open-source server you only want to run for yourself     | Glama                                           |
| Your own Node, Python or Go server, its database and an API | Gregale, Render, Railway or Fly.io              |

If different users should reach different tools, compare the
[ways to set per-tool permissions](#per-tool-permissions-for-a-remote-mcp-server).
If you ship new versions often, read
[what happened when a new release failed discovery](#what-happens-if-a-new-release-cannot-list-its-tools).
New to MCP? Start with [what an MCP server is](/articles/what-is-an-mcp-server).

_Gregale publishes this page. We read each provider's own documentation or
pricing page on December 24, 2026. The tests are ours, and each one names its
date. We tested Gregale only._

## MCP server providers compared

### Hosts that only run MCP servers

| Provider                                  | What it runs                                                          | Price to start                                                                                      | Worth knowing                                                                                        |
| ----------------------------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| **FastMCP Gateway** (was Prefect Horizon) | FastMCP servers in Python, from a public or private GitHub repository | Free for one developer and up to 200 servers; team prices are not published                         | OAuth is built in, each pull request gets a preview, and tool-level roles are part of the team offer |
| **Manufact**                              | Servers from GitHub, built with any SDK                               | Free with $5 of credits a month and 1 project; then $0.10 per 1,000 tool calls and $0.15 per GB out | Has checks for the ChatGPT and Claude directories; preventing cold starts needs Pro, $250 a month    |
| **Alpic**                                 | MCP servers and ChatGPT apps from Git                                 | Free for 10,000 requests a month and 1 project; Pro is $50 a month for 200,000 requests             | Custom domains start on Pro; extra requests are $150 per million                                     |
| **Arcade Deploy**                         | Python servers: Arcade's framework, FastMCP or the MCP SDK            | Team, $25 a month plus $0.01 per tool call                                                          | Also has a large catalog of ready-made tools that sign each user in                                  |
| **Glama**                                 | Open-source servers from its own directory                            | A paid plan; the price shows after you sign in                                                      | Only public GitHub repositories; one machine per server, suspended when idle                         |

### General platforms that can host one

| Provider                          | How you deploy                                                                       | Who may call it                                                           | Worth knowing                                                                                                   |
| --------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| **Cloudflare Workers**            | A Worker built with `createMcpHandler`                                               | Open until you add Cloudflare's Workers OAuth Provider                    | The server is written for the Workers runtime; the Free plan allows 10 ms of CPU per request                    |
| **Vercel**                        | A route in your app with the `mcp-handler` package                                   | You check tokens in the route                                             | A call may run 300 seconds by default and 800 on Pro                                                            |
| **Google Cloud Run**              | A container that serves Streamable HTTP; stdio servers are not supported             | Private by default: callers need the invoker role or Identity-Aware Proxy | Fits teams already on Google Cloud                                                                              |
| **AWS Bedrock AgentCore Runtime** | A container image or a Python project                                                | AWS IAM or OAuth                                                          | Listens on port 8000 at `/mcp`; $0.1276 per vCPU-hour and $0.0169 per GB-hour                                   |
| **Azure Functions**               | A function app on the Flex Consumption plan                                          | A function key, or built-in Microsoft Entra sign-in (preview)             | Hosting servers built with the official SDKs is still a preview feature                                         |
| **Fly.io**                        | A container; stdio servers through supergateway                                      | You add a bearer token or OAuth                                           | $2.19 for 30 days of a 256 MB Machine                                                                           |
| **Render**                        | A web service from Git; two official MCP templates                                   | The templates create a bearer token; you add OAuth                        | Free instances spin down when idle, Starter at $7 a month stays on                                              |
| **Railway**                       | A Node service, following Railway's TypeScript guide                                 | You add a token check                                                     | Free and Hobby ($5 a month) each include $5 of usage; Free services sleep between requests                      |
| **Modal**                         | A Python function that wraps a stateless FastMCP server                              | You add a token check                                                     | Billed per second while a container runs                                                                        |
| **Gregale**                       | `gregale deploy` for your own server, or `gregale mcp server deploy` with MCP checks | Open, or OAuth access tokens from your provider, with scopes per tool     | In beta on Hobby ($10 a month) and up; idle servers sleep, and a failed release doesn't replace the working one |

For scores on permissions and catalog checks, see our
[MCP hosting matrix of eight platforms](/research/mcp-server-hosting-matrix-2026-12-09).
For a month at three traffic levels, see
[what it costs to host an MCP server](/articles/mcp-server-hosting-cost).

## What changed in 2026

Many older lists still name hosts that have closed or changed.

- **Smithery stopped hosting connections.** Its MCP proxy and managed
  identity shut down on October 31, 2026. It continues as a public registry,
  and its old proxy URLs no longer work.
- **Val Town closes on January 10, 2027.** If your server runs there, use our
  [migration guide with a tool-by-tool comparison](/articles/migrate-val-town-http-to-gregale#moving-an-mcp-server).
- **Prefect Horizon is now FastMCP Gateway,** and MintMCP is now Mintive,
  which sells a gateway by quote.
- **The protocol lost its sessions.** The
  [2026-07-28 specification](https://modelcontextprotocol.io/specification/2026-07-28/changelog)
  removed the `initialize` handshake and the `Mcp-Session-Id` header. Each
  request stands alone, so any instance can answer it. Sticky sessions are
  only needed for older clients of a server that keeps state.

## Do you need a host at all?

- **Only you use it, on one computer:** no. Let the client start it over
  stdio. There is nothing to deploy or protect.
- **You want tools for GitHub, Linear, Stripe or another service:** look for
  that vendor's own server first. The
  [official MCP Registry](https://registry.modelcontextprotocol.io/), still in
  preview, lists published servers, and Composio and Arcade sell ready-made tools.
- **You have many servers and need one policy:** that is a gateway's job. See
  [AI gateway vs MCP gateway](/articles/ai-gateway-vs-mcp-gateway).
- **Other people or cloud agents call your own tools:** yes, host it.

## What to check before you pick one

1. **Transport.** The provider must pass Streamable HTTP through without
   buffering, so progress messages arrive while a tool runs. A stdio server
   needs a wrapper such as supergateway first.
2. **The longest tool call.** Compare it with the request limit. A tool that
   takes 90 seconds doesn't fit Gregale Hobby's 60-second limit, but fits Pro's 300.
3. **Who can call it.** An open server lets anyone with the URL use every
   tool. Private data needs OAuth access tokens, checked on every request.
4. **The `Origin` header.** The specification says a server must check it and
   answer 403 when it isn't allowed. Our plain FastMCP server answered 200 to
   a made-up origin until we turned the check on.
5. **Idle time.** Most MCP servers are called in bursts. Ask what an idle hour
   costs and how long the next call waits.
6. **A bad release.** A server can pass an HTTP health check while clients
   cannot list its tools.

## What we measured with a FastMCP server

On December 24, 2026 we deployed a 43-line FastMCP 4.2.11 server to Gregale
with 256 MB of memory. It has three tools: one adds numbers, one waits 0.2
seconds like a database lookup, and one builds a slow report and sends
progress. Our client was about 170 ms away from the region.

| Check                                         | Result                                                                                              |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Deploy with `gregale deploy`                  | 54 and 62 seconds in two runs                                                                       |
| 100 lookups, 10 at a time                     | 100 of 100 correct in 4.2 seconds, median 373 ms                                                    |
| 50 lookups at the same moment                 | 50 of 50 returned HTTP 200                                                                          |
| A 90-second tool                              | Finished, with 18 progress messages arriving while it ran                                           |
| First call after we parked the server on disk | 1.37 seconds to connect and get an answer, against 1.01 seconds while it was running (medians of 6) |
| A request from an origin we didn't allow      | HTTP 200 at first, HTTP 403 after one setting in FastMCP                                            |

The stricter `gregale mcp server deploy` refused the same server at first. It
wanted the `Origin` check, and it also expected the server to repeat the
`MCP-Protocol-Version` header, which the specification asks only of clients.
We consider the second one a bug on our side. Until it is fixed, use
`gregale deploy` for a FastMCP server, or add the few lines shown in
[how to host a FastMCP server](/articles/host-python-fastmcp-server). With
those lines the stricter deploy passed every check.

## Host an MCP server on Gregale

To try a hosted tool before deploying anything, connect your client to
`https://mcp-server-node.gregale.app/mcp` and ask it to call `add` with 2 and 3.
Use sample inputs only, because the server is public.

[Gregale’s MCP hosting](/features/mcp-hosting) is in beta on Hobby, Pro and
Scale. Start the sample in one terminal:

```sh
gregale mcp server init --path ./my-mcp          # Node; add --runtime go or --runtime python
cd my-mcp && npm ci && npm start
```

In a second terminal, from `my-mcp`, check it and deploy it. Replace the name
`my-mcp` with one that is free:

```sh
gregale mcp server doctor --url http://127.0.0.1:8080/mcp --legacy
gregale mcp server deploy --path . --name my-mcp --size small
claude mcp add --transport http my-mcp https://my-mcp.gregale.app/mcp
```

The starters are on GitHub for
[Node](https://github.com/gregale-dev/mcp-server-node),
[Python](https://github.com/gregale-dev/mcp-server-python),
[Go](https://github.com/gregale-dev/mcp-server-go) and
[TypeScript with OAuth 2.1](https://github.com/gregale-dev/mcp-server-typescript-oauth).

The deploy starts the new version with no traffic, connects to it as an MCP
client and lists its tools before traffic moves. The first deploy also turns
streaming on and raises the request timeout to 300 seconds (60 seconds on
Hobby, the plan's maximum); on Scale you can raise it to 900 seconds.

If you want a coding agent to do the deploying, compare the
[platforms whose MCP servers can deploy, read logs and roll back](/articles/hosting-mcp-server-deploy-logs-rollback).

## What happens if a new release cannot list its tools?

**Gregale kept the previous version serving when the new version failed
`tools/list`.** On December 14, 2026, we sent 104 requests to the normal app
URL. All 52 tool lists and 52 calls to `greet` matched the original version,
and the failed candidate got 0% of traffic.

We deployed the Node starter on Scale with CLI `v0.1.18-rc.403`. Then we
changed the next version to return error `-32603` for `tools/list`, and changed
its greeting so we could tell which version answered. Both versions passed
their HTTP health check. Only the discovery check caught the problem.

| When we checked the app URL        | Lists with all three tools | Calls returning the original greeting |
| ---------------------------------- | -------------------------: | ------------------------------------: |
| Before the deploy command          |                     1 of 1 |                                1 of 1 |
| During the 114-second command      |                   48 of 48 |                              48 of 48 |
| After Gregale declined the release |                     3 of 3 |                                3 of 3 |

We waited two seconds between samples, so a shorter interruption could have
been missed. A first deployment has no previous version to keep serving. A
valid list with a tool missing is a separate problem: to catch it,
[compare the catalog with a reviewed baseline](/articles/monitor-mcp-server-readiness-tool-drift).

[Download the runnable example](/examples/mcp-release-check.zip) or
[inspect all 52 sample pairs](/examples/mcp-release-check.json). The local test
in the README needs no account. The optional hosted run creates a public app
and uses billable compute.

## Per-tool permissions for a remote MCP server

Check two things for every restricted tool: does the caller see it in
`tools/list`, and what happens when the same caller requests it through
`tools/call`?

| Where you manage access                   | Example                                                                                                       | What you configure                                                                                     |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| In the server code                        | [FastMCP](https://gofastmcp.com/servers/authorization)                                                        | Put `auth=require_scopes("orders:refund")` on a tool. This works on every host that runs Python.       |
| In a file next to the code                | [Gregale MCP starters](/docs/mcp-hosting#control-who-can-call-it)                                             | Map each tool to its scopes in `gregale-mcp.json`. The starter filters the list and checks calls.      |
| In a Worker                               | [Cloudflare Workers](https://developers.cloudflare.com/agents/model-context-protocol/protocol/authorization/) | Register tools according to the user’s permissions, or check access in each handler.                   |
| At a gateway in front of existing servers | [FastMCP Gateway](https://www.prefect.io/fastmcp/gateway)                                                     | Connect your identity provider and set roles per tool. Make sure clients cannot go around the gateway. |

We ran the first two with local test identities. In both, a tool the caller
may not use was missing from the list and refused when called directly.

| Server and date                   | Caller's scopes              | Tools listed                 | Calling the restricted tool |
| --------------------------------- | ---------------------------- | ---------------------------- | --------------------------- |
| FastMCP 4.2.11, December 24       | `mcp:tools`                  | `find_order`                 | Refused: "Unknown tool"     |
| FastMCP 4.2.11, December 24       | `mcp:tools`, `orders:refund` | `find_order`, `refund_order` | Ran                         |
| Gregale Node starter, December 14 | `math:read`                  | `greet`                      | HTTP 403                    |
| Gregale Node starter, December 14 | `math:read`, `math:write`    | `add`, `greet`               | HTTP 200, sum 12            |

FastMCP also refused a token made for another server. To repeat the
Node check, clone the [starter](https://github.com/gregale-dev/mcp-server-node)
and run its [authorization tests](https://github.com/gregale-dev/mcp-server-node/blob/main/test/authorization-http.test.js):

```sh
npm ci
node --test test/authorization-http.test.js
```

To create a private server on Gregale, name your OAuth provider when you
create it:

```sh
gregale mcp server init --path ./private-mcp \
  --auth external-oauth \
  --issuer https://identity.example.com \
  --jwks-url https://identity.example.com/jwks \
  --resource https://private-mcp.gregale.app/mcp \
  --scopes mcp:tools
```

Your provider handles sign-in and consent. The scopes decide who may use a
tool; your tool code still has to check that the caller owns the record.

## When another provider fits better

- **You write FastMCP servers and want sign-in without setting up OAuth:**
  FastMCP Gateway includes it. On Gregale you bring your own provider.
- **You want to be listed in the ChatGPT and Claude directories:** Manufact
  and Alpic help with the submission.
- **Your tools are small and fit the Workers runtime:** Cloudflare's Free plan
  covers 100,000 requests a day. MCP hosting on Gregale starts at $10 a month.
- **Your callers are all inside AWS or Google Cloud:** use the platform that
  already knows their identities.

Gregale fits when the server is an ordinary Node, Python or Go program, needs
a database or other services beside it, and sleeps most of the day.

## Check a hosted server yourself

Ask any MCP server for its tools with one request:

```sh
curl -sS https://mcp-server-node.gregale.app/mcp \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -H 'MCP-Protocol-Version: 2025-11-25' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

Send it again with `-H 'Origin: https://example.org'`. A server that follows
the specification answers 403, unless it allows that origin. If you get another
error, see the guides to [CORS and 406 errors](/articles/host-typescript-mcp-server-oauth-scale-to-zero#it-works-in-claude-code-and-fails-in-the-browser),
[OAuth 401 errors](/articles/host-typescript-mcp-server-oauth-scale-to-zero#when-a-client-gets-a-401-403-or-406)
and [`tools/list` timeouts](/articles/monitor-mcp-server-readiness-tool-drift#when-a-tool-call-is-cut-off).

## Sources

Read on December 24, 2026.

- MCP-only hosts:
  [FastMCP Gateway](https://gofastmcp.com/deployment/prefect-horizon),
  [Manufact pricing](https://manufact.com/pricing),
  [Alpic pricing](https://alpic.ai/pricing),
  [Arcade Deploy](https://docs.arcade.dev/en/guides/deployment-hosting/arcade-deploy),
  [Arcade pricing](https://www.arcade.dev/pricing),
  [Glama hosting](https://glama.ai/mcp/hosting)
- General platforms:
  [Cloudflare remote MCP guide](https://developers.cloudflare.com/agents/model-context-protocol/guides/remote-mcp-server/),
  [Vercel MCP servers](https://vercel.com/docs/mcp/deploy-mcp-servers-to-vercel),
  [Vercel function duration](https://vercel.com/docs/functions/configuring-functions/duration),
  [Cloud Run MCP servers](https://docs.cloud.google.com/run/docs/host-mcp-servers),
  [AgentCore Runtime MCP](https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/runtime-mcp.html),
  [Azure Functions MCP tutorial](https://learn.microsoft.com/azure/azure-functions/functions-mcp-tutorial?tabs=self-hosted),
  [Fly.io remote MCP server](https://fly.io/learn/host-a-remote-mcp-server),
  [Render MCP servers](https://render.com/articles/building-and-hosting-mcp-servers-a-complete-guide),
  [Railway MCP guide](https://docs.railway.com/guides/mcp-server),
  [Railway pricing](https://railway.com/pricing),
  [Modal stateless MCP server](https://modal.com/docs/examples/mcp_server_stateless)
- Changes: [Smithery's notice](https://smithery.ai/),
  [Val Town's notice](https://blog.val.town/winding-down)
- Protocol: [Streamable HTTP, 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)

## Related

- [How much does it cost to host an MCP server?](/articles/mcp-server-hosting-cost)
- [Host a Python FastMCP server](/articles/host-python-fastmcp-server)
- [One MCP server per customer, or one for all](/articles/mcp-server-per-customer-vs-multi-tenant)
- [Rate-limit expensive MCP tools](/articles/mcp-server-rate-limit-expensive-tools)
- [Host an MCP server: the full Gregale docs](/docs/mcp-hosting)
