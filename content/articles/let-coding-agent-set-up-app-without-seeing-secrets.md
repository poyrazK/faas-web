**Let the agent ask for a secret by name, and type the value yourself on a page
the agent can't see.** The agent needs to know that `STRIPE_KEY` is set. It
never needs the key. On Gregale (we make it) the agent calls a tool and gets
back a one-time link. You open it in your own browser, type the value, and the
agent only learns that it's done. The link stops working after 15 minutes.

```text
You:    Set up billing for my-api.
Agent:  I need STRIPE_KEY to create checkout sessions. Please open this page
        and enter it there: https://gregale.dev/…
You:    (type the key in the browser)
Agent:  STRIPE_KEY is set. Restarting the app and checking /billing now.
```

## Why pasting it into the chat is a bad idea

It's quick, and it works. It also puts the key in more places than you think:

- In the conversation history, on your computer and often on a server.
- In the shell history, if the agent runs `env set STRIPE_KEY=sk_live_…`.
- In a `.env` file that somebody commits next week.
- In a screenshot or a shared session.

The key then stays valid for years. If you have done this, make a new one at the
provider. Deleting the message isn't enough.

## Set it up

Connect your agent to the Gregale tools that run on your own computer, and allow
changes:

```sh
claude mcp add gregale -- gregale mcp serve --allow-writes
```

Then ask for what you want in normal words. When the agent reaches a missing
key, it calls `gregale_request_secret` with three things: the app, the name, and
a reason that you'll see. This is the kind of answer it gets:

```json
{
  "status": "pending",
  "entry_url": "https://gregale.dev/…",
  "expires_at": "2026-12-23T10:12:00Z"
}
```

There's no field for the value, neither here nor in the second tool, which only
says `pending`, `set` or `expired`. The value goes from your browser straight to
Gregale and is stored encrypted.

The page works only while **you** are signed in. If the link leaks, somebody
else can't use it to put their own key into your app.

## Read the reason before you type

The request says which app, which name, and why. Check all three, because this
is the moment when you decide:

| Question                      | Stop if                                                 |
| ----------------------------- | ------------------------------------------------------- |
| Is this the right app?        | It's production and you were working on a test          |
| Does the name match the task? | You asked for a button and it wants a database password |
| Would a weaker key do?        | It asks for a live key and a test key is enough         |

Text on a web page or in a log can trick an agent into asking for things. You're
the check.

## What the agent can still do

Hiding the value from the chat is not the same as making it unreachable. Your
**code** reads the key when it runs, and the agent writes your code. An agent
that adds `console.log(process.env.STRIPE_KEY)` and then reads the logs has the
key.

So add two more layers:

1. **Use a key that can do little.** Stripe has restricted keys, and most
   providers have test keys. If a key can only create checkout sessions, a leak
   is a nuisance and not a disaster.
2. **Review the changes before they reach production.** Look for the name of the
   secret in the diff. New code that prints it or sends it somewhere should stop
   the release. See
   [approval for production changes](/articles/ai-agent-production-approval).

For keys that call another company's API, you can go one step further and keep
the key out of the app as well. A relay adds it to the outgoing request, so
neither your code nor the agent can read it. See
[calling an API without holding its key](/articles/zero-secret-outbound-api-relay).

## Without an agent tool

On any host, the same idea works by hand. Ask the agent to tell you the command
and run it yourself, in a terminal that the agent doesn't read:

```sh
gregale env set --app my-api --interactive
```

It asks for the name and the value and doesn't show what you type. Then tell the
agent "done". Write this rule into
[the project's `AGENTS.md`](/articles/write-deploy-rules-in-agents-md), so you
don't have to repeat it.

## What we tested

We ran this on production on December 23, 2026. We started the local tools with
`--allow-writes` and asked for a secret for a test app:

- The answer was `pending`, with a link on gregale.dev and an end time 15
  minutes later.
- Neither tool has a field that could carry a value, and the description tells
  the agent never to ask for it in the chat.

We called the tools directly and not through an agent. We let the link expire
and didn't enter a value, so the last step here comes from our documentation and
not from this run.

## How the options compare

| Option                                  | Who sees the value           | Good to know                                     |
| --------------------------------------- | ---------------------------- | ------------------------------------------------ |
| Paste it into the chat                  | You, the agent, the history  | Make a new key if you did this                   |
| One-time page (Gregale)                 | You                          | The agent learns only that it's set              |
| Set it yourself in the host's dashboard | You                          | Works everywhere; the agent has to wait and ask  |
| 1Password `op run`                      | You, and the running program | The file holds a reference; good for your laptop |
| Relay that adds the key                 | You                          | Your app never has it either                     |

Checked on December 23, 2026.

**Choose 1Password when** the agent runs programs on your own computer and they
need real keys there. **Choose the dashboard when** you set up one app a year.

## Check it yourself

1. Search your last agent sessions for `sk_`, `key=` and `password`.
2. Replace every key you find.
3. Ask your agent to set up a test app that needs a made-up secret.
4. See whether it asks you to paste it. If so, add the rule to `AGENTS.md`.
5. After you enter the value, ask the agent what it is. It shouldn't know.

## Sources

Gregale facts come from the run above and
[the guide for coding agents](/docs/agents). Others, checked December 23, 2026:
[1Password secret references](https://developer.1password.com/docs/cli/secret-references/).

## Related

- [Write deploy rules in AGENTS.md](/articles/write-deploy-rules-in-agents-md)
- [Call an API without holding its key](/articles/zero-secret-outbound-api-relay)
- [Approve what an agent does in production](/articles/ai-agent-production-approval)
