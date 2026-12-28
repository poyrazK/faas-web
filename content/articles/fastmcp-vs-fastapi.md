**To give agents access to an existing FastAPI backend, write a small
separate FastMCP server with a few deliberate tools that call your API.
Converting the whole API with `FastMCP.from_fastapi` is quicker, but in
FastMCP 4.2.10 it turned header parameters into tool arguments, asking the
model for an `authorization` value, and dropped the caller's
`Authorization` header, so every call got a 401. It also changed the tool
schema whenever the API changed.**

```python
# catalog_tools.py — a separate MCP server with one deliberate tool
import os
import httpx
from fastmcp import FastMCP

mcp = FastMCP("catalog-tools")
api = httpx.AsyncClient(base_url=os.environ["API_URL"],
                        headers={"x-api-key": os.environ["CATALOG_API_KEY"]})

@mcp.tool(annotations={"readOnlyHint": True})
async def search_catalog(query: str, limit: int = 5) -> list[dict]:
    """Search the product catalog by name. Returns id, name and price."""
    r = await api.get("/products/search", params={"q": query, "limit": limit})
    r.raise_for_status()
    return r.json()

app = mcp.http_app(path="/mcp")
```

## What we saw

FastMCP 4.2.10 (with `mcp` 2.4.0), FastAPI 0.168.3, uvicorn 0.58.0 and
httpx 0.29.0 on Python 3.15, on 20 December 2026. The existing API had
`GET /products/search?q=&limit=` and accepted either a user's bearer token
or a service key in `x-api-key`. Option A mounted `FastMCP.from_fastapi(app)`
next to the API; option B was the separate server above.

| Test                                    | A: `from_fastapi`, mounted                       | B: separate FastMCP server               |
| --------------------------------------- | ------------------------------------------------ | ---------------------------------------- |
| Tool input schema                       | `q`, `limit`, `authorization`, `x-api-key`       | `query`, `limit`                         |
| Client sends `Authorization: Bearer`    | 401: header not forwarded                        | Service key used; 200                    |
| Client sends `x-api-key`                | Forwarded; 200                                   | Not needed                               |
| API renames `q`, adds required `region` | Tool schema changed on deploy; old calls got 422 | Tool unchanged; its own API call got 422 |
| Process start to ready (median of 5)    | 1,536 ms (API alone: 368 ms)                     | 1,418 ms                                 |

The header problem came from FastAPI's `Header()` parameters. The
generated tool listed them as inputs, so a model would be invited to fill
in credentials. Sending the token as an MCP client header didn't help:
FastMCP strips `authorization`, `cookie` and similar headers before it
forwards a request, and setting `forward_client_headers={"authorization"}`
still returned:

```text
HTTP error 401: Unauthorized - {"detail": "missing or bad credentials"}
```

Two changes fixed A. We declared auth with FastAPI `Security()`
dependencies (`HTTPBearer`, `APIKeyHeader`), which removed the credentials
from the tool schema, and we added an httpx event hook that copied the
caller's `Authorization` header onto the outgoing request. Then a good
token got 200, and a wrong or missing token got 401.

The schema test shows the trade-off. With A, an API change is an agent
contract change: clients that had cached the old tool list sent `q` and
got "Field required" for `query` and `region`. With B, agents kept the
same tool, but the tool broke against the new API until we released it
too.

Importing FastMCP added about 1.1 seconds to the process start, mounted or
separate.

## Why a generated MCP server surprises you

### 1. HTTP parameters aren't tool parameters

Headers, cookies and pagination tokens are transport details. A model
should see the few arguments it can choose well, with descriptions.

### 2. Every endpoint becomes a tool

An API with 60 routes becomes 60 tools, including writes nobody meant to
give an agent. Pick a few read tools first and mark them `readOnlyHint`.

### 3. The tool list moves with the API

Clients cache tool lists. A separate server lets the API change without
changing the agent contract, at the cost of a second release.

## Side by side

Checked 20 December 2026, against the [FastMCP OpenAPI
integration docs](https://gofastmcp.com/integrations/fastapi) and the
[FastAPI security docs](https://fastapi.tiangolo.com/tutorial/security/):

| Criterion   | `from_fastapi`                         | Separate FastMCP server                  |
| ----------- | -------------------------------------- | ---------------------------------------- |
| Setup time  | Minutes                                | One function per tool                    |
| Tool design | One per route, named by operation id   | Chosen and described by you              |
| Auth        | Needs `Security()` and header plumbing | Service credential, or forwarded token   |
| API change  | Changes the tools                      | Tools stay; the tool code needs updating |
| Releases    | One                                    | Two                                      |
| Wins when   | Internal tools, small read-only API    | Agents outside your team                 |

## On Gregale

MCP hosting is on Hobby, Pro and Scale. Gregale runs the server as an app
that speaks Streamable HTTP at `/mcp`, parks it when nobody calls it, and
wakes it on the next call. Before a new version takes traffic, `gregale
mcp server deploy` initializes it, pings it and lists its catalog; with
`--baseline`, the catalog must match your lock file exactly, which catches
the schema change in option A before clients see it. In Gregale's own
starters, a tool must be listed in `auth.tool_scopes` in `gregale-mcp.json`
or it is hidden. A FastMCP server uses FastMCP's own checks instead, and today
needs a few extra lines for that stricter deploy: see
[how to host a FastMCP server](/articles/host-python-fastmcp-server).

The separate server and the API can be two apps in one account, and the
MCP server can call the API by name over the private network; see
[internal services](/docs/internal-services).

Related: [hosting a Python FastMCP server](/articles/host-python-fastmcp-server), [MCP tool schema drift on deploy](/articles/monitor-mcp-server-readiness-tool-drift#when-a-tool-call-is-cut-off), [what an MCP server is](/articles/what-is-an-mcp-server), [MCP OAuth 401 errors](/articles/host-typescript-mcp-server-oauth-scale-to-zero#when-a-client-gets-a-401-403-or-406) and [one MCP server per customer or a shared one](/articles/mcp-server-per-customer-vs-multi-tenant).

Sources: the FastMCP and FastAPI docs linked above and the FastMCP 4.2.10
source, checked 20 December 2026. Results reproduced locally with FastMCP
4.2.10, FastAPI 0.168.3, httpx 0.29.0 and Python 3.15.
