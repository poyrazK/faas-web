**To host a FastMCP server, start it with `transport="http"`, listen on
`0.0.0.0` and the port your host gives you, and turn on `stateless_http`. Then
put it on any host that runs a Python web process.** FastMCP Gateway, from the
team behind FastMCP, takes a GitHub repository and adds sign-in. Gregale (we
make it) takes the folder with `gregale deploy` and lets the server sleep
between calls. Cloud Run, Render, Railway and Fly.io run it as a normal web
service.

We deployed the server on this page to Gregale on December 24, 2026. The
results, and the two things that went wrong, are below.

## The server

```python
# server.py
import asyncio
import os

from fastmcp import Context, FastMCP
from starlette.responses import JSONResponse

mcp = FastMCP("orders")


@mcp.tool
async def find_order(order_id: str) -> dict:
    """Look up one order by its ID."""
    await asyncio.sleep(0.2)  # stands in for a database call
    return {"order_id": order_id, "status": "shipped"}


@mcp.tool
async def build_report(seconds: int, ctx: Context) -> str:
    """Build a slow report and send progress while it runs."""
    for done in range(0, seconds, 5):
        await ctx.report_progress(done, seconds)
        await asyncio.sleep(5)
    return f"report ready after {seconds} seconds"


@mcp.custom_route("/healthz", methods=["GET"])
async def healthz(request):
    return JSONResponse({"status": "ok"})


if __name__ == "__main__":
    mcp.run(
        transport="http",
        host="0.0.0.0",
        port=int(os.environ.get("PORT", "8080")),
        stateless_http=True,
        host_origin_protection="auto",
        allowed_origins=[],
    )
```

| Setting               | Why a hosted server needs it                                                                                        |
| --------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `host="0.0.0.0"`      | The default is `127.0.0.1`, which nothing outside the machine can reach                                             |
| `PORT`                | Most hosts choose the port and pass it in this variable                                                             |
| `stateless_http=True` | Any instance can answer any request, also for older clients. The 2026-07-28 protocol has no sessions at all         |
| `allowed_origins=[]`  | Refuses browser requests from other sites with HTTP 403. Without it, our server answered 200 to a made-up origin    |
| `/healthz`            | Gives the host something to check. FastMCP never puts custom routes behind sign-in, so return nothing private there |

`allowed_origins=[]` doesn't affect Claude Code, Codex or other clients that
aren't web pages, because they normally send no `Origin` header. If a web app calls the
server from the browser, list its exact address.

## Deploy it on Gregale

Put these two files next to `server.py`:

```text
# requirements.txt
fastmcp==4.2.11
```

```yaml
# gregale.yaml
hosting:
  start: python server.py
  port: 8080
  health: /healthz
```

Then deploy, and open the server to MCP clients:

```sh
gregale deploy --name orders-mcp --size small --yes
gregale app orders-mcp --no-require-authn --request-timeout 300
```

The second command matters. A new app is protected by a Gregale API key, so an
MCP client gets HTTP 401 until you open it. It also has a 30-second request
limit until you raise it: Hobby allows 60 seconds, Pro 300 and Scale 900.
`--no-require-authn` lets anyone with the URL call the tools, so
[add sign-in](#require-sign-in-and-limit-tools) first if they touch private data.

Connect a client:

```sh
claude mcp add --transport http orders https://orders-mcp.gregale.app/mcp
```

## Check that the tools work

A list of tools only proves that the server is up. Call one and compare the
answer:

```python
# check.py: python check.py https://orders-mcp.gregale.app/mcp
import asyncio
import sys

from fastmcp import Client


async def main(url):
    async with Client(url) as client:
        result = await client.call_tool("find_order", {"order_id": "o-1"})
        assert result.data == {"order_id": "o-1", "status": "shipped"}, result
        print("PASS")


asyncio.run(main(sys.argv[1]))
```

[How to test an MCP server with `call_tool`](/articles/fastmcp-client-call-tool-test)
adds checks for errors, timeouts and changed schemas.

## What we tested

FastMCP 4.2.11 on Python 3.13, 256 MB of memory, called from a laptop about 170
ms away from the region.

| Test                                          | Result                                                                                                      |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Deploy with `gregale deploy`                  | 54 and 62 seconds in two runs                                                                               |
| 20 calls to `find_order`, one after another   | 20 correct, median 361 ms, of which the tool waits 200 ms                                                   |
| 100 calls, 10 at a time                       | 100 correct in 4.2 seconds                                                                                  |
| 50 calls at the same moment                   | 50 of 50 returned HTTP 200                                                                                  |
| `build_report(90)`                            | Finished in 91.6 seconds; 18 progress messages arrived as it ran                                            |
| First call after we parked the server on disk | 1.37 seconds to connect and get an answer, against 1.01 seconds while it was running (medians of 6)         |
| Memory time billed                            | 2.2 seconds per client that connected, listed the tools and called one, with clients about 10 seconds apart |

**One client could not open 40 connections at once.** FastMCP's Python client
failed with `ConnectError` on our laptop when we started 40 or more calls
together. The same number of parallel `curl` requests worked, so the limit was on the
client's side. Up to 30 at a time worked every time we tried.

**`gregale mcp server deploy` refused the first version.** That command checks
a new version as an MCP client before it gets traffic. It reported three
things FastMCP doesn't do by default:

- An untrusted `Origin` must get HTTP 403. The specification requires this, and
  `allowed_origins=[]` fixes it.
- The health route must return a JSON object, as the code above does.
- The server must repeat the `MCP-Protocol-Version` header in its responses.
  The specification asks only clients to send it, so we consider this a bug on
  our side.

Plain `gregale deploy` has none of these checks and worked the first time. If
you want the stricter command today, add this small middleware and a
`gregale-mcp.json` file:

```python
from starlette.middleware import Middleware


class EchoProtocolVersion:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        version = dict(scope.get("headers") or []).get(b"mcp-protocol-version")

        async def send_with_version(message):
            if version and message["type"] == "http.response.start":
                message["headers"] = [
                    *message.get("headers", []),
                    (b"mcp-protocol-version", version),
                ]
            await send(message)

        await self.app(scope, receive, send_with_version)

# in mcp.run(...): middleware=[Middleware(EchoProtocolVersion)]
```

```json
{
  "version": 1,
  "endpoint": "/mcp",
  "transport": "streamable-http",
  "mode": "stateless",
  "legacy": true,
  "allowed_origins": [],
  "auth": {
    "mode": "open",
    "tool_scopes": { "find_order": [], "build_report": [] },
    "resource_scopes": {},
    "prompt_scopes": {}
  }
}
```

With both, `gregale mcp server deploy --path . --name orders-mcp --size small`
passed every check and moved traffic to the new version in 69 seconds. With a custom
server this file only describes the tools. The next section shows how to protect them.

## Require sign-in and limit tools

FastMCP can check OAuth access tokens itself, so this part is the same on every
host. Point it at your identity provider and name the scope a tool needs:

```python
from fastmcp import FastMCP
from fastmcp.server.auth import JWTVerifier, require_scopes

auth = JWTVerifier(
    jwks_uri="https://identity.example.com/jwks",
    issuer="https://identity.example.com",
    audience="https://orders-mcp.gregale.app/mcp",
    required_scopes=["mcp:tools"],
)
mcp = FastMCP("orders", auth=auth)


@mcp.tool(auth=require_scopes("orders:refund"))
def refund_order(order_id: str) -> str:
    """Refund one order."""
    return f"refunded {order_id}"
```

We ran this check on our computer with test keys and four callers:

| Caller's token                       | Tools it sees                | Calling `refund_order`  |
| ------------------------------------ | ---------------------------- | ----------------------- |
| `mcp:tools`                          | `find_order`                 | Refused: "Unknown tool" |
| `mcp:tools` and `orders:refund`      | `find_order`, `refund_order` | Ran                     |
| Made for another server (`audience`) | None, the connection fails   | Not reached             |
| No token                             | None, the connection fails   | Not reached             |

`JWTVerifier` checks tokens but doesn't tell clients where to sign in. For
Claude and other clients that open a browser for you, use one of FastMCP's
OAuth providers. If a client still gets 401, see
[how to fix the MCP protected resource error](/articles/host-typescript-mcp-server-oauth-scale-to-zero#when-a-client-gets-a-401-403-or-406).

## Tools that take minutes

Three limits can stop a slow tool: the host's request limit, the client's own
timeout, and a proxy that closes a quiet connection. Progress messages help
with the last one. Our 90-second report sent one every 5 seconds and finished.

For work longer than the host allows, start it, return an ID at once, and let
the client ask for the result with a second tool.

## Which host fits a FastMCP server

| Host                 | Choose it when                                                                     | Know before you start                                                                 |
| -------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| **FastMCP Gateway**  | You want OAuth, previews and hosting from the FastMCP team, free for one developer | Needs a GitHub repository; it ignores the `if __name__ == "__main__"` block           |
| **Gregale**          | The server needs a database or other services beside it, and is often idle         | MCP hosting is in beta and starts on Hobby, $10 a month; you bring the OAuth provider |
| **Google Cloud Run** | Your callers already have Google identities                                        | You supply a container; private by default                                            |
| **Render**           | You want a simple service that never sleeps                                        | Starter is $7 a month; free instances spin down                                       |
| **Modal**            | The tools need GPUs or heavy Python work                                           | You wrap the server in a Modal function                                               |
| **Arcade Deploy**    | You also want Arcade's ready-made tools                                            | Needs Team, $25 a month plus $0.01 per tool call                                      |

[MCP server hosting compared](/articles/mcp-server-hosting) covers 15 providers,
and [what it costs](/articles/mcp-server-hosting-cost) works out a month at
three traffic levels.

If you don't need FastMCP, `gregale mcp server init --runtime python` creates a
[Python starter](https://github.com/gregale-dev/mcp-server-python) that already
passes the stricter checks, with OAuth and scopes set in a file.

## Sources

Read on December 24, 2026:
[FastMCP HTTP deployment](https://gofastmcp.com/deployment/http),
[FastMCP authorization](https://gofastmcp.com/servers/authorization),
[FastMCP Gateway](https://gofastmcp.com/deployment/prefect-horizon),
[MCP Streamable HTTP, 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http),
[Host MCP servers on Cloud Run](https://docs.cloud.google.com/run/docs/host-mcp-servers),
[Render free instances](https://render.com/docs/free),
[Modal: stateless MCP server](https://modal.com/docs/examples/mcp_server_stateless),
[Arcade pricing](https://www.arcade.dev/pricing).

## Related

- [FastMCP or FastAPI: which one to use](/articles/fastmcp-vs-fastapi)
- [Watch an MCP server for downtime and changed tools](/articles/monitor-mcp-server-readiness-tool-drift)
- [Find out why an MCP tool failed](/articles/mcp-tool-failure-logging)
- [Host an MCP server: the full Gregale docs](/docs/mcp-hosting)
