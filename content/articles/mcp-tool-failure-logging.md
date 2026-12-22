**When an MCP tool fails, log one structured line per call: tool name,
call id, trace id, a hash of the caller, the argument names and sizes but
not their values, an outcome class, the downstream status and the
duration. That was about 300 bytes per call in our test. Classify failures
by the original exception: FastMCP wraps it, so read `__cause__`. And turn
on `mask_error_details` so internal errors don't reach the model.**

```python
import hashlib, json, logging, time
from fastmcp import FastMCP
from fastmcp.server.middleware import Middleware

log = logging.getLogger("tools")

class ToolCallLog(Middleware):
    async def on_call_tool(self, context, call_next):
        start, outcome, err, status = time.perf_counter(), "ok", None, None
        args = context.message.arguments or {}
        try:
            return await call_next(context)
        except Exception as e:
            cause = e.__cause__ or e                       # FastMCP wraps tool errors
            outcome, err = classify(cause)                 # timeout, http_5xx, bug...
            status = getattr(getattr(cause, "response", None), "status_code", None)
            raise
        finally:
            log.info(json.dumps({
                "event": "tool_call", "tool": context.message.name,
                "trace_id": current_trace_id(), "caller": caller_hash(),
                "arg_keys": sorted(args), "arg_bytes": len(json.dumps(args)),
                "outcome": outcome, "error": err, "downstream_status": status,
                "duration_ms": round((time.perf_counter() - start) * 1000, 1),
            }))

mcp = FastMCP("billing-tools", mask_error_details=True)
mcp.add_middleware(ToolCallLog())
```

## What we saw

FastMCP 4.2.10, uvicorn 0.58.0 and httpx 0.29.0, on 20 December 2026. A
`refund_order` tool took an order id, an amount, a customer email and a
free-text note, and called a synthetic payments API that could time out or
return 503. The tool sent a W3C `traceparent` header downstream with the
same trace id it logged.

| Call                      | Outcome logged     | Downstream | Duration   | Client saw                                      |
| ------------------------- | ------------------ | ---------- | ---------- | ----------------------------------------------- |
| Normal refund             | `ok`               | 200        | 37.7 ms    | The result                                      |
| Payments API too slow     | `downstream_error` | timeout    | 1,197.8 ms | "payments service unavailable, try again later" |
| Payments API returned 503 | `downstream_error` | 503        | 18.7 ms    | "payments service unavailable, try again later" |
| Negative amount           | `rejected_input`   | —          | 1.0 ms     | "amount_cents must be positive"                 |
| Bug in the tool           | `bug`              | —          | 8.0 ms     | "Error calling tool 'refund_order'"             |

Each line was 268–331 bytes. The payments log carried the same trace ids,
so one search joined a tool call to the request it made.

Our first version didn't read `__cause__`. Every failure was logged as the
same wrapper class, and, without `mask_error_details`, the model was told
"division by zero".

Then we checked for leaks. The customer's email and the note appeared in
neither log. But FastMCP also printed a Rich traceback for every failed
call: our 5 calls produced 20,025 bytes and 207 lines, about 4.5 KB per
failure against 300 bytes for the structured line.

The negative control was worse than we expected. With FastMCP's
`StructuredLoggingMiddleware(include_payloads=True)`, a search for the full
email address found nothing, yet `jane.doe` appeared on 4 lines and the
card note on 5. Rich wraps output at 80 columns when it isn't writing to a
terminal, so the value was split across lines and an exact-match leak check
gave a false all-clear.

## Why tool logs fail you

### 1. The wrapper hides the cause

Log the class of the original exception. A timeout, a 503 and a bug need
different responses: retry, wait, or fix.

### 2. Arguments are customer data

Tool arguments hold emails, addresses and free text the model copied from
the conversation. Log names and sizes; log values only for fields you have
decided are safe.

### 3. Tracebacks are expensive and wrapped

Keep tracebacks for `bug` outcomes, and check for leaks on output joined
without whitespace, not line by line.

## What to log

Checked 20 December 2026, against the [FastMCP middleware
docs](https://gofastmcp.com/servers/middleware) and the [W3C Trace Context
recommendation](https://www.w3.org/TR/trace-context/):

| Field                | Why                                   | Never                         |
| -------------------- | ------------------------------------- | ----------------------------- |
| Tool name, call id   | Group and find calls                  |                               |
| Trace id             | Join to downstream logs               |                               |
| Caller hash          | Count per caller without the token    | The token itself              |
| Argument keys, bytes | Spot oversized or odd calls           | Argument values by default    |
| Outcome class        | Alert on `bug` and `downstream_error` | Raw exception text to clients |
| Downstream status    | Separate your failures from theirs    |                               |
| Duration             | Find slow tools                       |                               |

## On Gregale

Gregale keeps runtime logs readable for 7, 30 or 90 days on Hobby, Pro and
Scale, and log drains forward them elsewhere (3, 10 or 25 per app). At 300
bytes a call, 50,000 calls a day is 15 MB a day, or about 450 MB over Pro's
30 days, and a 2% failure rate with full tracebacks adds about 4.5 MB a
day.

With [request tracing](/docs/tracing) on, Python `logging` records are
linked to the request that wrote them, and Gregale redacts emails, card
numbers, tokens and keys in those lines and cuts them to 512 characters.
Treat that as a second line of defence: structured fields are not stored,
so the JSON line above arrives as text, and the redaction can't know which
free-text fields are private.

Related: [LangSmith vs Langfuse](/articles/langsmith-vs-langfuse), [log drains](/articles/log-drains-forward-app-logs), [monitoring MCP server readiness and tool drift](/articles/monitor-mcp-server-readiness-tool-drift), [alerting on application error logs](/articles/alert-on-application-error-logs), [hosting an MCP server with deploy logs and rollback](/articles/hosting-mcp-server-deploy-logs-rollback), [FastMCP vs FastAPI](/articles/fastmcp-vs-fastapi) and [SLIs and SLOs for low-traffic APIs](/articles/sli-slo-sla-intermittent-traffic).

Sources: the FastMCP docs and W3C recommendation linked above, checked 20
December 2026. Results reproduced locally with FastMCP 4.2.10, uvicorn
0.58.0 and httpx 0.29.0.
