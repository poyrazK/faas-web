**On Gregale you can host a WebSocket app that scales to zero without dropping its
connections.** Something else holds the open connections, so your app can sleep while people
stay online. It wakes up when someone writes. This is called managed realtime. It is in beta
and included from the Hobby plan ($10 a month).

We tested it with one small Node.js app on December 26, 2026:

| What we did                              | What happened                                                   |
| ---------------------------------------- | --------------------------------------------------------------- |
| Kept a browser-style client connected    | Seven minutes, until we closed it                               |
| Sent it a message while the app slept    | It arrived in half a second, and the app stayed asleep          |
| Let the client write while the app slept | The app got the text 0.2 seconds later, as a normal web request |

## Why this is hard on most hosts

A WebSocket is a phone call that nobody hangs up. On most hosts the call ends in your app, so
your app has to stay awake for it. A chat, a dashboard or a delivery tracker is silent most
of the time, but you pay for every minute of the silence. If the host puts the app to sleep
anyway, everyone is cut off.

There are three ways out:

| Way                                        | While everyone is quiet               | What you add                              |
| ------------------------------------------ | ------------------------------------- | ----------------------------------------- |
| Keep the app awake                         | You pay for the whole time            | Nothing                                   |
| A separate service, such as Pusher or Ably | The app can sleep                     | A second company, a second bill, its SDK  |
| **Gregale holds the connections**          | The app sleeps, and nobody is cut off | One command. The browser needs no library |

## Set it up

Create the place where clients connect:

```bash
printf '%s' "$CALLBACK_TOKEN" | gregale realtime create my-app \
  --callback-url https://my-app.gregale.app \
  --callback-auth-token-stdin \
  --allowed-origin https://my-app.gregale.app
```

It prints an address, and the browser connects to it with nothing but its own `WebSocket`:

```js
const ws = new WebSocket('wss://my-app.gregale.app/__gregale/realtime/ENDPOINT_ID');
ws.onmessage = (e) => show(e.data);
ws.onclose = () => setTimeout(connect, 1000 + Math.random() * 4000);
```

When someone connects, writes or leaves, your app gets a normal `POST`:

```js
app.post('/realtime/:event', (req, res) => {
  if (req.get('authorization') !== 'Bearer ' + process.env.CALLBACK_TOKEN) {
    return res.sendStatus(401);
  }
  if (req.params.event === 'message') saveMessage(req.body.connection_id, req.body.text);
  res.sendStatus(204);
});
```

Keep the token check. Without it, anyone could write in someone else's name.

To send something to everyone who follows an order, add the connection to a channel and
publish to it:

```bash
gregale realtime subscribe my-app ENDPOINT_ID CONNECTION_ID order-1003
gregale realtime publish my-app ENDPOINT_ID order-1003 --data 'packed'
```

Your code can make the same calls through the API, for example from a scheduled task. The app
that people are connected to doesn't have to be awake for it.

If your users are signed in, let Gregale check their login token when they connect
(`--auth-mode oidc_jwt`). [Managed realtime](/docs/realtime) shows the settings.

## How many connections

| Plan  | Endpoints per app / account | Open connections per account |
| ----- | --------------------------: | ---------------------------: |
| Hobby |                      2 / 10 |                          200 |
| Pro   |                     10 / 50 |                        1,000 |
| Scale |                    25 / 250 |                        5,000 |

There is no price per connection or per message. What you send counts toward your monthly
traffic. See [pricing](/pricing).

## What it doesn't do yet

- **Missed messages.** Someone who is offline doesn't get what was sent in the meantime. Save
  each message in your database and load the last ones after every connect.
- **Server-Sent Events.** The one-way kind of stream needs saved history, and that part is in
  preview, opened for one account at a time. Use a WebSocket for now, or stream from your app
  for short answers.
- **Socket.IO.** It has its own language on top of WebSocket, so it needs a server that stays
  awake.
- **Who is online now,** and catching up after a break, are in preview too. If you need them
  today, Pusher and Ably have them.

**Don't use it for a game or a live drawing board.** When messages come many times a second,
the app is awake anyway, and a direct connection is simpler:

```bash
gregale app my-app --websocket-enabled
```

### Streaming a short answer from FastAPI

For a report or an AI answer that takes seconds, your own app can stream Server-Sent
Events. Turn streaming on for the app, and end each event with an empty line:

```bash
gregale app update my-app --streaming-enabled
```

```python
@app.get("/events")
async def events():
    async def body():
        for number in range(1, 4):
            if number > 1:
                await asyncio.sleep(1)
            yield f"id: {number}\nevent: tick\ndata: {number}\n\n"

    return StreamingResponse(
        body(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-store, no-transform"},
    )
```

A `200` doesn't prove that it streams, because a proxy on the way can hold everything back.
Measure when each event arrives, on the address your visitors use:

```bash
curl -N -H 'Accept: text/event-stream' https://my-app.gregale.app/events
```

If all events come at the end, find the place that holds them:

| What you see                                       | Look at                                                                    |
| -------------------------------------------------- | -------------------------------------------------------------------------- |
| They arrive together on your laptop too            | The empty line after each event, and middleware that collects the response |
| Your laptop is fine, the Gregale address isn't     | Whether streaming is on, and whether you are testing the new release       |
| The Gregale address is fine, your own domain isn't | Compression and buffering in the proxy or CDN in front                     |

[The starter](/examples/fastapi-sse-demo.zip) deploys this endpoint and fails if the events
don't arrive one by one. If the work must go on after the visitor leaves, use a
[job](/docs/jobs) instead.

## Other hosts and open connections

| Host                 | A quiet connection                                                                                |
| -------------------- | ------------------------------------------------------------------------------------------------- |
| **Google Cloud Run** | Keeps the instance active and billed. Cut after 5 minutes by default, 60 at most                  |
| **Render**           | Stays open with no time limit, until the instance is replaced, as in a deploy                     |
| **Railway**          | The service sleeps when it sends nothing out for a while. A heartbeat from the app keeps it awake |

Checked against each vendor's public documentation on December 26, 2026:
[Cloud Run](https://docs.cloud.google.com/run/docs/triggering/websockets),
[Render](https://render.com/docs/websocket),
[Railway](https://docs.railway.com/reference/app-sleeping).
[Where to host a WebSocket server](/articles/websockets-scale-to-zero-platforms-compared)
compares nine hosts, and also
[services that hold the connections for you](/articles/websockets-scale-to-zero-platforms-compared#services-that-hold-the-sockets-for-you),
such as Cloudflare Durable Objects.

## Next steps

- [Build a live support chat](/articles/build-live-support-chat-scale-to-zero) is a complete
  example with a database and answers from your team.
- The [example project](https://github.com/gregale-dev/scale-to-zero-websockets) is ready to
  deploy, like our other [templates](/templates).
- Do you run WebSockets inside FastAPI?
  [Test what happens after a deploy](/articles/fastapi-websocket-reconnect-after-redeploy).
- [How sleeping works](/docs/scale-to-zero), and
  [how to keep the first request fast](/articles/scale-to-zero-without-cold-starts).
