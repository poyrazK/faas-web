**Gregale has feature flags built in, on every plan, so you don't need LaunchDarkly to
release a feature to a few customers first.** A flag is a switch in your code. You deploy the
new version turned off, turn it on for one customer or for 10%, and turn it off again in a
second if something is wrong. No new deploy is needed. The flags are in beta.

We ran a new checkout this way in December 2026:

| What we did                             | How long until customers saw it                        |
| --------------------------------------- | ------------------------------------------------------ |
| Turned the new checkout on for everyone | 2.3 seconds                                            |
| Hit the emergency switch                | The next request, half a second later, had the old one |
| Went back to the version from before    | The next request                                       |
| Turned it on for one customer only      | Alice got the new checkout, Bob kept the old one       |

## In your code

Install the SDK for Node.js, Python or Go. This is the Node.js one, in an Express app:

```js
import { GregaleFlags } from '@gregale/sdk-node/flags';

const flags = new GregaleFlags({ apiURL: process.env.GREGALE_API_URL });
await flags.start();

app.get('/checkout', (req, res) => {
  flags.runRequest(req.headers, () => {
    const isNew = flags.boolean('new-checkout', false).value;
    flags.used('new-checkout');
    res.json({ checkout: isNew ? 'one-page' : 'classic' });
  });
});
```

Gregale sets `GREGALE_API_URL` in every app, so there is no key to store. The `false` is the
safe answer: your app uses it if the flag doesn't exist, or if flags can't be reached. The
SDKs are on npm, PyPI and the Go module proxy, and [the SDK page](/docs/sdks) has the names.

## From the terminal

```bash
gregale flag create new-checkout --owner payments --expires 2027-01-31
gregale flag set new-checkout --default true      # on for everyone
gregale flag rollout set new-checkout 10          # or only for 10% of customers
gregale flag kill set new-checkout                # off now, whatever the rules say
```

A customer who is in the 10% stays in it, so nobody sees the page change back and forth.
Gregale can also raise the number by itself:

```bash
gregale flag rollout set new-checkout 10 --stages 10,50,100 --every 1h --metric order_paid
```

It moves up each hour while things are healthy, and goes back if `order_paid` clearly drops.

## Go back, and know who changed what

Every change is saved as a new version. Going back takes one command:

```bash
gregale flag history
gregale flag rollback --version 2 --expected-version 3
```

The second number protects you from a teammate, or an AI agent, who changed something a
moment ago. If version 3 is no longer the latest, the command stops and nothing is
overwritten. The API has the same check, called `expected_version`.

An owner and an end date on each flag help with the other problem: old switches that nobody
dares to remove. `gregale flag stale list` shows the ones that are due.

## Why not just a new deploy?

You can do both, and they solve different problems. A [gradual release](/articles/canary-deploys)
checks if the new version _works_, on 1% of traffic, and goes back by itself if it fails. A
flag decides _who gets_ a feature that already works. With a flag, sales can show it to one
customer on Monday, and everyone gets it on Thursday.

If an AI agent changes things for you, flags are a good place for it to start, because each
step can be undone. See [how to undo what an agent changed](/articles/undo-ai-agent-changes).

## What to know first

- **Your app must run on Gregale, in a project.** An app deployed alone can't read flags. Use
  `gregale deploy --project`, or start from our example with
  `gregale init --template flags-node`.
- **Rules for one customer need to know the customer.** Gregale knows them when they call
  your app with their own API key or login token.
- **A flag is not a permission.** Don't use one to protect a paid feature or private data.
- **Event counts start at Hobby.** On Free you get the switches, and not the charts that
  compare people with and without the feature.

## Compared with flag services

| Tool             | Where it fits                                                                                                           |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------- |
| **Gregale**      | Your app already runs here, or will. No extra service and no extra price                                                |
| **LaunchDarkly** | Works with apps on any host. Free for developers, then you pay for services and for monthly users, not for team members |
| **PostHog**      | You want flags next to product analytics and recordings. The first 1 million checks a month are free                    |
| **Vercel**       | Your frontend is on Vercel. It has its own flag service, or you can bring another one                                   |
| **Statsig**      | You run many experiments and want the statistics done for you                                                           |

Checked against each vendor's public documentation on December 25 and 26, 2026:
[LaunchDarkly pricing](https://launchdarkly.com/pricing),
[PostHog pricing](https://posthog.com/pricing), [Vercel Flags](https://vercel.com/docs/flags),
[Statsig](https://docs.statsig.com/feature-flags/overview).

**Choose one of them instead** if you have mobile apps or apps on several hosts that need the
same flags. Gregale's flags are made for the app that runs on Gregale.

See [the feature with a full test](/features/feature-flags), [how to count what people do
with each version](/features/product-analytics), [the documentation](/docs/flags) and
[every flag command](/docs/cli-command-tree).
