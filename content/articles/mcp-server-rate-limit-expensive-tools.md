**Rate-limit an MCP server per tool, not per request. A request-level
limiter counts `tools/list`, `initialize` and light lookups against the
same budget as your expensive tools, so a busy client gets locked out of
everything, including calls that already ran. Give each expensive tool a
cost, charge it per user in an `on_call_tool` middleware, and refuse with a
tool error that says when to retry and what is still allowed.**

```python
import math, time
from fastmcp.exceptions import ToolError
from fastmcp.server.middleware import Middleware, MiddlewareContext

COST = {"generate_report": 2, "export_csv": 1}  # everything else is free

class ToolBudget(Middleware):
    """Per-user token bucket for expensive tools: 4 units, refilled at 4 a minute."""
    def __init__(self, capacity=4, per_minute=4):
        self.cap, self.rate, self.buckets = capacity, per_minute / 60, {}

    async def on_call_tool(self, context: MiddlewareContext, call_next):
        cost = COST.get(context.message.name, 0)
        if cost:
            user = current_user()  # the OAuth subject of the caller
            now = time.monotonic()
            tokens, last = self.buckets.get(user, (self.cap, now))
            tokens = min(self.cap, tokens + (now - last) * self.rate)
            if tokens < cost:
                self.buckets[user] = (tokens, now)
                wait = math.ceil((cost - tokens) / self.rate)
                raise ToolError(
                    f"{context.message.name} is limited to {self.cap} units a minute "
                    f"(this call costs {cost}). Try again in {wait} s; search_docs is not limited."
                )
            self.buckets[user] = (tokens - cost, now)
        return await call_next(context)

mcp.add_middleware(ToolBudget())
```

## What we saw

FastMCP 4.2.10 over Streamable HTTP, on 20 December 2026. The server had a
light `search_docs` tool and two expensive ones: `generate_report` (cost
2, one second of work) and `export_csv` (cost 1). An `x-account` header
stood in for the signed-in user. At the same moment, account A sent 5
`generate_report` calls, 2 `export_csv` calls, 3 `tools/list` requests and
3 `search_docs` calls; account B sent one of each.

First, FastMCP's built-in `RateLimitingMiddleware`, keyed by account,
with a burst of 6 requests:

| Account A's requests  | What the client saw                                         |
| --------------------- | ----------------------------------------------------------- |
| `tools/list` × 3      | Refused                                                     |
| `search_docs` × 3     | Refused                                                     |
| `export_csv` × 2      | Refused                                                     |
| `generate_report` × 5 | Refused: `MCPError: Rate limit exceeded for client: acct-a` |

The server's trace told a different story: all 5 of A's `generate_report`
calls ran to completion. The FastMCP client follows a tool call with a
`tools/list` request, and those follow-ups were refused, so the client
reported a failure for work the server had done, and paid for. The trace
showed 8 refused `tools/list` requests: the 3 explicit ones and the 5
follow-ups. Account B was unaffected.

Then the per-tool budget above, 4 units a minute per account:

| Account A's requests  | Result                              |
| --------------------- | ----------------------------------- |
| `tools/list` × 3      | All answered                        |
| `search_docs` × 3     | All answered                        |
| `generate_report` × 5 | 2 ran; 3 refused                    |
| `export_csv` × 2      | Both refused (the budget was spent) |

Each refusal came back in 28 to 74 ms as a tool result with `isError`
set, carrying the message from the middleware, for example:
"generate_report is limited to 4 units a minute per account (this call
costs 2). Try again in 30 s; search_docs is not limited." The expensive
tools ran 3 times in all: 2 for A and 1 for B.

## Why request limits misfire on MCP

### 1. Every MCP message is a request

Discovery (`initialize`, `tools/list`), quick reads and expensive tools
all arrive as JSON-RPC requests to one endpoint. A limiter that counts
requests spends the budget on traffic that costs you nothing.

### 2. Refusing discovery breaks the client

When `tools/list` is refused, the client can't see its tools, and in our
test it reported failures for calls that had already run. Leave discovery
unlimited, or give it its own generous limit.

### 3. Protocol errors hide the reason from the model

A JSON-RPC error stops the call before the model sees anything useful. The
MCP spec reports tool execution errors in the result with `isError`, as
feedback a model can act on: it can wait, switch to a lighter tool, or
tell the user.

### 4. The limit belongs to the user

Key the budget on the authenticated user, not the IP address: agents
share egress IPs, and one user can call from several clients.

## Where to enforce a limit

Checked 20 December 2026, against the FastMCP middleware docs and
Gregale's edge rate limit docs:

| Layer                                | Sees the tool name | Stops work before it runs | Notes                                |
| ------------------------------------ | ------------------ | ------------------------- | ------------------------------------ |
| Edge throttle (`POST /mcp`)          | No                 | Yes                       | Coarse cap per user or key           |
| Request-level middleware             | Not by default     | Yes                       | Counts discovery and light calls     |
| Per-tool middleware (`on_call_tool`) | Yes                | Yes                       | Cost per tool; clear tool error      |
| Inside the tool                      | Yes                | Only if checked first     | Needed for limits based on arguments |

## On Gregale

MCP hosting runs on Hobby, Pro and Scale. Edge throttle rules work on
every plan and answer 429 before the request reaches the app, so a flood
never wakes it: key one on `jwt_subject` or `api_key` for `/mcp` as an
outer cap, at up to 5, 20, 100 or 500 requests a second on Free, Hobby,
Pro and Scale. The edge can't see which tool a JSON-RPC body
calls, so keep the per-tool budget in the server. In Gregale's starters,
`auth.tool_scopes` in `gregale-mcp.json` can also restrict an expensive tool
to callers with a scope; others get `403 tool_access_denied`. FastMCP and other
servers can [set permissions per tool](/articles/mcp-server-hosting#per-tool-permissions-for-a-remote-mcp-server)
in their own code. An in-memory bucket is per
instance, and each wake restores the memory snapshot taken at deploy,
which resets it; for a strict budget, keep the counters in PostgreSQL or a
Redis-compatible cache (in beta).

Related: [per-tenant API rate limiting without Redis](/articles/per-tenant-api-rate-limiting-without-redis),
[sharing OpenAI rate limits between customers](/articles/openai-api-rate-limits-multi-tenant-fairness),
[AI gateway vs MCP gateway](/articles/ai-gateway-vs-mcp-gateway),
[MCP elicitation example](/articles/mcp-elicitation-example),
[testing FastMCP tools with the client](/articles/fastmcp-client-call-tool-test)
and [rate limiting on the edge](/docs/edge-rate-limits).

Sources: FastMCP's [middleware docs](https://gofastmcp.com/docs/servers/middleware),
the MCP 2026-07-28 [tools specification](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)
and Gregale's [edge rate limits](/docs/edge-rate-limits), checked 20
December 2026. Results reproduced locally with FastMCP 4.2.10 and the MCP
Python SDK 2.4.0.
