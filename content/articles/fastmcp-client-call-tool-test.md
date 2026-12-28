**A check that lists an MCP server's tools proves the server is up and its
schemas didn't change, not that the tools still work.** To test behaviour,
call a tool with a known input through FastMCP's `Client.call_tool` and
assert on the result. We deployed a revision that returned the wrong total
with identical schemas: `list_tools` passed, and only the `call_tool`
assertion caught it.

```python
import asyncio, sys
from fastmcp import Client
from fastmcp.exceptions import ToolError

async def main(url: str) -> int:
    async with Client(url) as client:
        names = {t.name for t in await client.list_tools()}
        assert "lookup_order" in names, names

        res = await client.call_tool("lookup_order", {"order_id": 42}, timeout=5)
        if res.structured_content != {"order_id": 42, "status": "shipped", "total_cents": 2999}:
            print("FAIL", res.structured_content)
            return 1

        try:                                   # errors should still be errors
            await client.call_tool("lookup_order", {"order_id": 404}, timeout=5)
            print("FAIL: order 404 did not raise")
            return 1
        except ToolError:
            pass
    print("PASS")
    return 0

sys.exit(asyncio.run(main(sys.argv[1])))     # python check.py https://…/mcp
```

`call_tool` raises `ToolError` when the tool reports an error. Pass
`raise_on_error=False` to get the result back and check `res.is_error`
instead. `res.data` is the typed result, `res.structured_content` the raw
JSON object and `res.content` the content blocks.

## What we saw

FastMCP 4.2.10 and the MCP Python SDK 2.4.0 on Python 3.15, server over
Streamable HTTP at `/mcp`, 20 December 2026. Revision `a` computed the
order total correctly; revision `b` forgot the quantity.

| Check                                         | Revision a                 | Revision b                 |
| --------------------------------------------- | -------------------------- | -------------------------- |
| `list_tools` names, input and output schemas  | Identical                  | Identical                  |
| `readOnlyHint` annotation                     | `True`                     | `True`                     |
| `call_tool("lookup_order", {"order_id": 42})` | `total_cents=2999`, exit 0 | `total_cents=1749`, exit 1 |

What the client raised for the other cases:

| Call                                 | Result                                                                                  |
| ------------------------------------ | --------------------------------------------------------------------------------------- |
| Unknown order (the tool raises)      | `ToolError: order 404 not found`                                                        |
| The same with `raise_on_error=False` | `is_error=True`, content `['order 404 not found']`                                      |
| `{"order_id": "forty-two"}`          | `ToolError: 1 validation error for call[lookup_order] … [type=int_parsing`              |
| A 10-second tool with `timeout=2`    | `mcp.shared.exceptions.RequestTimeoutError: Request 'tools/call' timed out` after 2.0 s |

After the timeout, the same session kept working for the next call.
FastMCP 4 also printed deprecation warnings for the old camel-case names:
`Tool.inputSchema` is now `input_schema`, `outputSchema` is `output_schema`
and `ToolAnnotations.readOnlyHint` is `read_only_hint`.

## What to assert

### 1. A known answer, not just a successful call

`is_error is False` only proves the tool didn't throw. Compare the
structured result with a fixture you know is right, as above. Pick inputs
whose answer doesn't change: a test record, a fixed date, a seeded account.

### 2. Errors stay errors

Call with an id that doesn't exist and with an argument of the wrong type,
and assert you get a `ToolError`. A revision that swallows errors and
returns an empty result passes every happy-path check.

### 3. A deadline

Always pass `timeout=` so a hung tool fails the check instead of hanging
the pipeline. The session survives a timeout, so later checks still run.

### 4. Read-only tools only, against production

Run calls against a live server only for tools without side effects (the
ones you annotate as read-only), or against a test tenant. Call tools
that write against a preview deployment with its own data.

## Where each check fits

Checked 20 December 2026, against FastMCP's client docs:

| Check                                                | Catches                                   | Misses                          |
| ---------------------------------------------------- | ----------------------------------------- | ------------------------------- |
| `initialize` + `ping`                                | Server down, protocol mismatch            | Everything about tools          |
| `list_tools` against a lock file                     | Renamed, removed or re-typed tools        | Wrong results with same schema  |
| `call_tool` with a known input                       | Wrong results, swallowed errors, slowness | Tools you don't call            |
| In-memory tests (`Client(mcp)` on the server object) | Logic bugs before deploy                  | Deploy, network and auth issues |

## On Gregale

`gregale mcp server deploy` starts the new version with no traffic, then
runs a readiness check: it initializes the server, pings it and lists its
catalog, without calling tools. With `--baseline gregale-mcp.lock.json`,
`gregale mcp readiness` also requires the catalog to match the lock file
exactly. That covers the first two rows of the table. For the third,
call a tool yourself, locally or against a URL:

```sh
gregale mcp client call --url http://127.0.0.1:8080/mcp --tool add --arguments '{"a":7,"b":5}'
```

or run the script above in CI after deploying. A tool call must finish
within the app's request timeout: 300 seconds after the first MCP deploy
(60 on Hobby), up to 900 on Scale.

Related: [hosting a Python FastMCP server](/articles/host-python-fastmcp-server),
[monitoring MCP readiness and tool drift](/articles/monitor-mcp-server-readiness-tool-drift),
[MCP tools/list timeouts and schema drift](/articles/monitor-mcp-server-readiness-tool-drift#when-a-tool-call-is-cut-off)
and [what an MCP server is](/articles/what-is-an-mcp-server).

Sources: FastMCP's [client](https://gofastmcp.com/clients/client) and
[tool operations](https://gofastmcp.com/clients/tools) docs, checked 20
December 2026. Behaviour reproduced locally with FastMCP 4.2.10 and the MCP
Python SDK 2.4.0.
