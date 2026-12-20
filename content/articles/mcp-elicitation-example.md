**In MCP 2026-07-28, a tool that needs more information from the user
returns an `InputRequiredResult` naming what it needs, instead of pushing
an `elicitation/create` request mid-call. The client asks the user, then
calls the same tool again with the answers in `inputResponses` and the
server's `requestState` echoed back. Treat that retry as a new request:
the state must carry everything you need, be protected from tampering,
and still verify if a different process answers it.**

```python
import json, os, uuid
import mcp_types as mt
from fastmcp import Context, FastMCP
from mcp.server.request_state import RequestStateSecurity

mcp = FastMCP(
    "scheduler",
    # Shared key, so a retry still verifies after a deploy or on another instance
    request_state_security=RequestStateSecurity(keys=[os.environ["MCP_REQUEST_STATE_KEY"]]),
)
SLOTS = ["09:00", "14:00", "16:30"]

@mcp.tool
async def book_meeting(title: str, day: str, ctx: Context, slot: str | None = None):
    """Book a 30-minute meeting. Asks for the slot when it is missing."""
    if slot is None and ctx.input_responses is None:
        return mt.InputRequiredResult(
            input_requests={"slot": mt.ElicitRequest(
                method="elicitation/create",
                params=mt.ElicitRequestFormParams(
                    message=f'Which slot on {day} for "{title}"?',
                    requested_schema={"type": "object",
                                      "properties": {"slot": {"type": "string", "enum": SLOTS}},
                                      "required": ["slot"]}))},
            request_state=json.dumps({"key": uuid.uuid4().hex}),  # booking key, minted once
        )
    if slot is None:
        key = json.loads(ctx.request_state)["key"]
        answer = ctx.input_responses["slot"]
        if answer.action != "accept":
            return f"Not booked: {answer.action}."
        slot = answer.content["slot"]
    else:
        key = f"{title}|{day}|{slot}"
    return book_once(key, title, day, slot)  # a unique key in your database
```

## What we saw

FastMCP 4.2.10 with the MCP Python SDK 2.4.0 over Streamable HTTP, on 20
December 2026. The FastMCP client negotiated protocol version 2026-07-28
and answered the elicitation with a handler that accepted, declined or
cancelled.

| Client                                   | Result                                        |
| ---------------------------------------- | --------------------------------------------- |
| Accepts, picks 14:00                     | `Booked Design review on 2026-12-22 at 14:00` |
| Declines                                 | Not booked                                    |
| Cancels                                  | Not booked                                    |
| No elicitation handler                   | `MCPError: Elicitation not supported`         |
| No handler, passes `slot` as an argument | Booked                                        |

The no-handler case is a server bug as much as a client one: the spec says
a server must not send `inputRequests` the client hasn't declared support
for. Our server sent it anyway. Check the client's capabilities first, and
keep an argument (here `slot`) so clients without elicitation can still
call the tool.

The two styles don't mix across protocol versions:

| Tool style                                | 2026-07-28 connection                                                                            | 2025-11-25 connection                                |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------- |
| `InputRequiredResult`                     | Works                                                                                            | `MCPError`: the result only exists at MCP 2026-07-28 |
| `ctx.elicit()` (server-initiated request) | `ToolError: elicitation via server-initiated requests is unavailable on 2026-07-28 connections.` | Works                                                |

Then we tested the retry itself:

| Test                                                      | Result                                                    |
| --------------------------------------------------------- | --------------------------------------------------------- |
| Same answer and `requestState` sent 3 times               | Booked once, then `Already booked … (no new event)` twice |
| `requestState` with 4 characters changed                  | `MCPError: Invalid or expired requestState`               |
| Fresh call with the same arguments                        | New key; booked again                                     |
| Server restarted between the two rounds, default settings | `MCPError: Invalid or expired requestState`               |
| Same, with a shared key from the environment              | Booked                                                    |

FastMCP seals `requestState` with AES-GCM and checks its expiry (600
seconds by default). Without `request_state_security`, it makes the key
when the process starts, so state minted by an earlier process no longer
verifies. The SDK's own docstring says multi-instance deployments must
share a key.

## Why elicitation breaks

### 1. The server uses the old push style

Before 2026-07-28, a server sent `elicitation/create` while the tool call
was open. That request type is gone from 2026-07-28 connections, so
`ctx.elicit()` fails there. Return an `InputRequiredResult` instead; keep
the old style only for clients on older protocol versions.

### 2. The retry is a separate request

The answer arrives as a new call, possibly to another process. Anything
the tool kept in memory between the rounds is gone. Put what you need in
`requestState`, and keep durable facts, like "this booking happened", in
your database.

### 3. Retries repeat side effects

A client whose response was lost sends the retry again. Mint an
idempotency key in the first round, carry it in `requestState`, and make
the write unique on it. A brand-new call is a new intent, and gets a new
key.

### 4. `requestState` comes from the client

The spec says to treat it as attacker-controlled: protect its integrity,
bind it to the user and a short expiry, and enforce single use on the
server if it matters.

## Elicitation rules

Checked 20 December 2026, against the MCP 2026-07-28 specification:

| Rule                                                                         | Source                       |
| ---------------------------------------------------------------------------- | ---------------------------- |
| Servers return `InputRequiredResult`; clients retry with `inputResponses`    | Changelog, item 7 (SEP-2322) |
| Answers are `accept`, `decline` or `cancel`                                  | Elicitation                  |
| Never use form mode for passwords, API keys or payment details; use URL mode | Elicitation                  |
| Don't request input types the client hasn't declared                         | Multi round-trip requests    |
| Treat `requestState` as attacker-controlled                                  | Multi round-trip requests    |

Claude Code's MCP docs describe a dialog for form and URL elicitation, and
an `Elicitation` hook that can answer automatically.

## On Gregale

MCP hosting runs on Hobby, Pro and Scale, as an app that speaks Streamable
HTTP at `/mcp`. A deploy starts new processes, and an app woken without a
usable snapshot boots fresh, so set the `requestState` key as a secret
(`gregale env set --app my-mcp MCP_REQUEST_STATE_KEY=…`, at least 32
bytes) rather than letting FastMCP generate one. The user may take a while
to answer; each round is its own request, so the server can park in
between, as long as the answer comes back within the state's expiry.

Related: [hosting an MCP server](/docs/mcp-hosting),
[rate-limiting expensive MCP tools](/articles/mcp-server-rate-limit-expensive-tools),
[testing FastMCP tools with the client](/articles/fastmcp-client-call-tool-test)
and [API idempotency keys](/articles/api-idempotency-key).

Sources: the MCP 2026-07-28 [elicitation](https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation),
[multi round-trip requests](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr)
and [changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog)
pages, and Claude Code's [MCP docs](https://code.claude.com/docs/en/mcp),
checked 20 December 2026. Results reproduced locally with FastMCP 4.2.10
and the MCP Python SDK 2.4.0.
