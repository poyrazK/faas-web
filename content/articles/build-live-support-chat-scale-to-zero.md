**A support chat is quiet almost all day, but each open browser tab holds a connection.
So let something other than your app hold those connections, and wake the app only when
someone writes.** We built this on Gregale (we run it) with one small Node.js app and
Postgres. One visitor stayed connected for more than seven minutes while the app slept.
Their next message was saved half a second after they sent it.

| Event                        | What happens to your app             |
| ---------------------------- | ------------------------------------ |
| A visitor opens the chat     | It wakes briefly to hear about it    |
| The tab stays open and quiet | It sleeps, and the connection stays  |
| The visitor writes           | It wakes, saves, and tells your team |
| Your team answers            | It wakes, saves, and sends the reply |

Managed realtime, the part that holds the connections, is in beta. It is included from
the Hobby plan ($10 a month).

## Two tables

```sql
create table support_visitors (
  visitor text primary key,
  connection_id text not null,
  seen_at timestamptz not null default now()
);
create table support_messages (
  id bigint generated always as identity primary key,
  visitor text not null,
  sender text not null check (sender in ('visitor', 'staff')),
  body text not null,
  created_at timestamptz not null default now()
);
```

The messages are the chat. The first table only remembers which open connection belongs
to which visitor, and it changes each time they come back.

## In the browser

There is no library here, only the browser's own `WebSocket`:

```js
let visitor = localStorage.getItem('visitor');
if (!visitor) localStorage.setItem('visitor', (visitor = crypto.randomUUID()));

function connect() {
  const ws = new WebSocket('wss://my-chat.gregale.app/__gregale/realtime/ENDPOINT_ID');
  ws.onopen = async () => {
    ws.send(JSON.stringify({ visitor })); // tells the app which connection is mine
    show(await (await fetch('/messages?visitor=' + visitor)).json());
  };
  ws.onmessage = (e) => showReply(e.data);
  ws.onclose = () => setTimeout(connect, 1000 + Math.random() * 4000);
}
```

The random visitor ID is the only key to this chat, so treat it like a password: don't
put it in links or logs. If your visitors are signed in, use their account instead.

Load the old messages after every connect. A live message only reaches people who are
online, and this is how a visitor gets the answer they missed.

## In the app

Create the endpoint once:

```bash
gregale realtime create my-chat --callback-url https://my-chat.gregale.app \
  --callback-auth-token-stdin --allowed-origin https://my-chat.gregale.app
```

`--allowed-origin` is the address of the page with the chat window. Here the app serves
that page itself, and you can show it on your website in an `iframe`. Other sites can't
open the connection from their own pages.

After that, each message arrives as a normal `POST` request:

```js
if (url.pathname === '/realtime/message') {
  if (!same(bearer(req), process.env.CALLBACK_TOKEN)) return json(res, 401, {});
  const event = await read(req);
  const { visitor, text } = JSON.parse(event.text);
  await db.query(
    `insert into support_visitors (visitor, connection_id) values ($1, $2)
     on conflict (visitor) do update set connection_id = $2, seen_at = now()`,
    [visitor, event.connection_id]
  );
  if (text) {
    await save(visitor, 'visitor', text.slice(0, 2000));
    await tellSlack(`New chat message: ${text.slice(0, 2000)}`);
  }
  return json(res, 200, { ok: true });
}
```

Check the token on every one of these calls. Without that, anyone could write messages
in someone else's name.

## Answering

Save the answer first, then send it to the open connection. If the visitor has left, the
send fails and nothing is lost, because the text is in the table.

```js
await save(visitor, 'staff', text);
const id = await connectionOf(visitor);
const base = 'https://api.gregale.dev/v1/apps/my-chat/realtime/endpoints';
await fetch(`${base}/${ENDPOINT}/connections/${id}/send`, {
  method: 'POST',
  headers: {
    authorization: `Bearer ${process.env.GREGALE_API_KEY}`,
    'content-type': 'application/json',
  },
  body: JSON.stringify({ data_base64: Buffer.from(text).toString('base64') }),
});
```

Your team needs a place to write. Start with a small page behind your own login. Later
you can use a Slack button that calls your app.

## What we tested

We ran this in production on December 22, 2026.

- **A quiet visitor:** connected for 7 minutes and 19 seconds. The app was asleep each
  time we looked, and sleeping time isn't billed.
- **The next message:** stored in Postgres 0.5 seconds after it was sent. That includes
  waking the app.
- **A real browser:** connected in 0.6 seconds, sent a message, and got our reply.
- **A visitor who had left:** our answer was saved, and they saw it when they came back.
- **Strangers:** a call without the right token got `401`, both for incoming messages and
  for answers.

We sent the live replies with the command line, `gregale realtime send`. It uses the
same API as the code above, but we didn't run that piece of code itself. We also didn't
test many visitors at once, or a phone that changes networks.

## Limits to know

- **Connections:** 200 on Hobby, 1,000 on Pro and 5,000 on Scale, for the whole account.
  Every open tab counts. Connect when someone opens the chat window, not on every page
  view.
- **No answering machine:** show your opening hours, or people wait for a reply that
  comes tomorrow.
- **Spam:** limit how often one address can connect and write.

## How the options compare

| Option                     | Who holds the connection     | Good to know                        |
| -------------------------- | ---------------------------- | ----------------------------------- |
| This guide on Gregale      | The platform; the app sleeps | You build the staff page yourself   |
| Cloudflare Durable Objects | The object, while it sleeps  | You write for the Workers runtime   |
| `ws` on your own server    | Your app, always awake       | A restart drops every connection    |
| Crisp or Intercom          | They do all of it            | Priced by workspace or by team seat |

Checked on December 22, 2026.

**Buy a finished product** if chat is not special for your business. You get an inbox, a
phone app and saved answers on the first day. Build your own when the chat must know your
data, such as the order a person is looking at.

## Check it yourself

1. Open the chat, wait ten minutes, and then write. The message should arrive.
2. Look at `gregale app instances my-chat` while the tab is quiet. No copy should run.
3. Close the tab, send an answer, and open it again. The answer should be there.
4. Call `/realtime/message` without a token. It must answer `401`.

## Sources

Gregale facts come from the runs above and [managed realtime](/docs/realtime). Others:
[Durable Objects hibernation](https://developers.cloudflare.com/durable-objects/best-practices/websockets/),
[Crisp pricing](https://crisp.chat/en/pricing/),
[Intercom pricing](https://www.intercom.com/pricing).

## Related

- [WebSockets and scale to zero](/articles/websockets-sse-scale-to-zero)
- [WebSocket, SSE or polling for a chat](/articles/websocket-vs-sse-vs-polling-chat)
- [Alternatives to Pusher and Ably](/articles/pusher-ably-alternatives-websockets-scale-to-zero)
