**If a LangGraph run streams from inside a FastAPI response, a dropped
connection cancels the run, and the client's retry starts the whole graph
again. Start the run as its own task, write every event to a log such as a
Redis stream, and serve the events from a separate SSE endpoint that sets
each event's `id`. When the browser reconnects it sends `Last-Event-ID`,
and the endpoint replays what the client missed while the run carries
on.**

```python
@app.post("/runs")
async def start():
    run_id = uuid.uuid4().hex
    task = asyncio.create_task(execute(run_id))
    tasks.add(task); task.add_done_callback(tasks.discard)  # keep a reference
    return {"run_id": run_id}

async def execute(run_id):
    key = f"run:{run_id}"
    async for mode, chunk in graph.astream(inputs, stream_mode=["updates", "custom"]):
        await r.xadd(key, {"e": json.dumps({"mode": mode, "chunk": chunk})})
    await r.xadd(key, {"e": json.dumps({"mode": "end"})})
    await r.expire(key, 3600)

@app.get("/runs/{run_id}/events")
async def events(run_id: str, request: Request):
    cursor = request.headers.get("last-event-id", "0-0")
    async def gen():
        nonlocal cursor
        while True:
            got = await r.xread({f"run:{run_id}": cursor}, block=15000, count=100)
            if not got:
                yield ": keep-alive\n\n"
                continue
            for entry_id, fields in got[0][1]:
                cursor = entry_id.decode()
                data = json.loads(fields[b"e"])
                yield f"id: {cursor}\ndata: {json.dumps(data)}\n\n"
                if data["mode"] == "end":
                    return
    return StreamingResponse(gen(), media_type="text/event-stream")
```

## What we saw

LangGraph 1.3.5 behind FastAPI 0.168.3 and Uvicorn 0.58.0, with Redis 8.4,
on 20 December 2026. The graph ran `plan` (0.5 s), `search` (1.5 s) and
`write`, which streamed three tokens 0.5 seconds apart with
`get_stream_writer`. The client dropped its connection right after the
`plan` update and came back.

| Setup                                   | Node runs in the log              | What the client got after reconnecting          |
| --------------------------------------- | --------------------------------- | ----------------------------------------------- |
| Graph inside `StreamingResponse`        | plan, search, plan, search, write | A new run from the start                        |
| Run as a task, events in a Redis stream | plan, search, write, once each    | The 2 missed events at once, then the rest live |

In the first setup, the disconnect at 0.64 seconds cancelled the run in
the middle of `search`, because the generator that drove `astream` was
closed with the connection. The client's second request started a new run,
so `plan` and `search` ran twice: double the model calls, double the cost.

In the second setup the client disconnected at 0.51 seconds and
reconnected at 3.01 seconds with `Last-Event-ID`. It received the `search`
update (produced at 2.0 s) and the first token (2.5 s) immediately, then
tokens 2 and 3, the `write` update and the end marker as they happened.
Across 5 repeats, each node ran once every time and the client got the 6
events after its cursor. The first event after reconnecting arrived in a
median of 4 ms (max 5 ms); with a 1.5-second gap instead, a median of 3 ms
(max 10 ms).

This ran in a single process. A run kept as an `asyncio` task lives only
as long as that process; we didn't test it across a restart.

## Why the stream restarts

### 1. The connection owns the run

`graph.astream` inside the response generator runs only while the client
reads. When the connection drops, the server cancels the response, the
generator goes with it, and the graph stops mid-node with no record of
where it got to.

### 2. Retrying the POST starts a new run

A client that retries the same POST gets a new run. Give runs an id the
client keeps, and reconnect to that run's events instead.

### 3. No event ids, nothing to resume from

The SSE `id:` field sets the browser's last event ID, and `EventSource`
sends it back in a `Last-Event-ID` header when it reconnects. Without ids, the server can't tell
what the client already has. Using the Redis stream entry id as the SSE
id makes the cursor free.

### 4. Idle proxies close quiet streams

A long `search` step sends nothing. MDN notes that a comment line, sent
now and then, keeps the connection from timing out; the handler above
sends `: keep-alive` after 15 quiet seconds.

## Ways to stream a run

Checked 20 December 2026, against our runs here and the
[PostgresSaver test](/articles/langgraph-postgres-checkpointer-resume):

| Approach                             | Survives a disconnect | Replays missed events | Survives a restart                   |
| ------------------------------------ | --------------------- | --------------------- | ------------------------------------ |
| `astream` inside the response        | No                    | No                    | No                                   |
| Task + Redis stream, `Last-Event-ID` | Yes                   | Yes                   | Events yes; the run no               |
| Same, plus a Postgres checkpointer   | Yes                   | Yes                   | Resumes after the last finished node |

## On Gregale

Enable response streaming with `gregale app my-api --streaming-enabled`
(Hobby and above). An open stream is a running request, so the instance
stays up, and is billed, while a client is connected. A run kept as an
in-process task keeps going after the client leaves only until the app is
parked: after 1, 1, 5 or 10 minutes without requests on Free, Hobby, Pro
and Scale, unless you set the app's idle timeout yourself. Background work
stops when the app parks. For runs that may outlast that, save state with a
[Postgres checkpointer](/articles/langgraph-postgres-checkpointer-resume)
and resume by `thread_id`. A Redis-compatible cache (in beta on Hobby, Pro
and Scale) can hold the event streams; streams work there, and the GET
handler reads only from Redis, so any instance can serve a reconnect.

Related: [deploying FastAPI with SSE streaming](/articles/websockets-sse-scale-to-zero#streaming-a-short-answer-from-fastapi),
[resuming LangGraph runs with PostgresSaver](/articles/langgraph-postgres-checkpointer-resume),
[streamed tool calls with partial arguments](/articles/openai-streaming-tool-calls-partial-arguments),
[Redis Streams vs pub/sub](/articles/redis-streams-vs-pub-sub)
and [FastAPI WebSocket reconnect after a redeploy](/articles/fastapi-websocket-reconnect-after-redeploy).

Sources: LangGraph's [streaming docs](https://docs.langchain.com/oss/python/langgraph/streaming),
MDN's [using server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events)
and the HTML standard's [server-sent events](https://html.spec.whatwg.org/multipage/server-sent-events.html),
checked 20 December 2026. Results reproduced locally with LangGraph 1.3.5,
FastAPI 0.168.3, Uvicorn 0.58.0 and Redis 8.4.0.
