**An assistant inside your product needs three things that the model doesn't give you: a
memory for each user, answers that appear while they are written, and a daily limit so
one person can't spend your budget.** We built it on Gregale (we run it) with one Node.js
app and Postgres. When one test user reached the limit, they got a friendly message, and
the other user could still ask.

| Need                          | What we used                                 |
| ----------------------------- | -------------------------------------------- |
| Remember the conversation     | One Postgres table, the last 12 messages     |
| Show the answer as it is made | A streamed response                          |
| A limit for each user         | The AI gateway, set in one command           |
| Keep the AI key safe          | The key stays in the gateway, not in the app |

## The history

```sql
create table chat_messages (
  id bigint generated always as identity primary key,
  user_id text not null,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default now()
);
create index chat_messages_user on chat_messages (user_id, id desc);
```

Models don't remember earlier questions. You send the old messages again with each new
one:

```js
async function history(user) {
  const { rows } = await db.query(
    'select role, content from chat_messages where user_id = $1 order by id desc limit 12',
    [user]
  );
  return rows.reverse();
}
```

Twelve messages is a choice, not a rule. Each one costs input tokens every time, so a
long history makes every later question more expensive.

The user ID must come from your login, on the server. If the browser can choose it, people
can read each other's chats.

## The question

```js
const stream = await ai.chat.completions.create(
  {
    model: 'gpt-4o-mini',
    max_tokens: 400,
    stream: true,
    stream_options: { include_usage: true },
    messages: [
      { role: 'system', content: SYSTEM },
      ...(await history(user)),
      { role: 'user', content: message },
    ],
  },
  { headers: { 'X-Gregale-AI-User': user } }
);

let answer = '';
for await (const part of stream) {
  const text = part.choices[0]?.delta?.content || '';
  answer += text;
  res.write(text);
}
await db.query(
  'insert into chat_messages (user_id, role, content) values ($1, $2, $3), ($1, $4, $5)',
  [user, 'user', message, 'assistant', answer]
);
```

Save the question and the answer together, after the answer is complete. A question
without an answer confuses the model the next time.

The header tells the gateway whose question this is. The app itself has no OpenAI key: it
calls the normal OpenAI library, and the gateway adds the key.

## The limit

```bash
gregale add ai --app my-assistant --provider openai
gregale ai policy INTEGRATION_ID --user-daily-tokens 20000 --daily-cost 5
```

The first number is for each user, the second is for everybody together in dollars. Use
both. The first keeps one person in line, and the second protects you when a thousand
people sign up in one night.

When a limit is reached, the call fails with `429` or `402`. Turn that into a sentence a
person understands:

```js
if (e.status === 429 || e.status === 402) {
  return json(res, 429, { error: "You've used today's messages. They come back tomorrow." });
}
```

Set `maxRetries: 0` in the OpenAI client. By default it tries again on `429`, which only
makes the user wait longer for the same answer.

### The mistake we made with the number

Our first limit was 300 tokens a day for the test. Every question was refused, also the
first one. The gateway counts what a request could use, which is the question plus
`max_tokens`, before it sends anything. With `max_tokens: 400`, a limit of 300 can never
work.

So choose the limit like this: tokens for the question and the history, plus
`max_tokens`, times the number of messages you want to allow. For 30 messages of about
700 tokens, that is 21,000.

## What we tested

We ran this in production on December 22, 2026, with a stand-in model that we wrote for
the test. It proves the history, the stream and the limits. It says nothing about how
good the answers are.

- **Streaming:** the first words arrived after 0.5 to 1.0 seconds.
- **Memory:** the second question knew the first one.
- **Two users:** each saw only their own messages.
- **The limit:** at 1,200 tokens a day, Maya got three more answers and then our friendly
  `429`. Leo asked right after that and got an answer.
- **The report:** `gregale ai users` showed five requests for Maya and two for Leo.

The app used 79 MB of memory. We didn't test hundreds of users at once, or a user who
closes the tab in the middle of an answer.

## What to add before real users

- **A way to delete a chat.** People will ask, and in many countries they have the right.
- **A short system prompt that names the borders:** what it helps with, and where it
  should send people for the rest.
- **No secrets in the prompt.** Users can get the model to repeat it.
- **Your own data only through your own checks.** If the assistant can look things up, the
  lookup must use the user's rights, not the app's.

## How the options compare

| Option             | Limit for each user        | Good to know                             |
| ------------------ | -------------------------- | ---------------------------------------- |
| Gregale AI gateway | Tokens a day, one command  | Works for apps that run on Gregale       |
| LiteLLM            | A budget for each customer | Open source; you run it and its database |
| Vercel AI Gateway  | Not checked                | Provider prices, no markup               |
| Your own table     | Anything you like          | You count tokens and handle races        |

Checked on December 22, 2026.

**Choose LiteLLM** when your apps run in several places and one gateway must serve them
all.

## Check it yourself

1. Ask two questions where the second needs the first.
2. Ask the same thing as another user. They must not know the first chat.
3. Set a very small limit, reach it, and read the message as your user would.
4. Look at `gregale ai usage INTEGRATION_ID` after a day and compare it with your guess.

## Sources

Gregale facts come from the runs above and the [AI gateway guide](/docs/ai-gateway).
Others: [LiteLLM customer budgets](https://docs.litellm.ai/docs/proxy/customers),
[Vercel AI Gateway pricing](https://vercel.com/docs/ai-gateway/pricing).

## Related

- [Read PDF invoices with a model](/articles/build-pdf-intake-extract-data-llm)
- [Fair limits for many tenants on one OpenAI key](/articles/openai-api-rate-limits-multi-tenant-fairness)
- [A budget for hosting AI agents](/articles/ai-agent-hosting-budget)
- [Keep personal data out of prompts](/articles/remove-personal-data-from-prompts-before-model)
