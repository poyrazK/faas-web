**On launch day, thousands of people look at your page and a few hundred write their
email address. So serve the page from a cache, and protect only the form.** We built a
waitlist on Gregale (we run it) with one small Node.js app and Postgres. In our test, 998
of 1,000 page views came from the cache in under seven seconds. The app didn't need to
start a second copy.

| Request      | Who answers          | Protection                                 |
| ------------ | -------------------- | ------------------------------------------ |
| `GET /`      | The cache            | None needed; everybody gets the same page  |
| `GET /join`  | The app              | A check that the visitor is a real browser |
| `POST /join` | The app and Postgres | A limit for each address, and the check    |

## The table

```sql
create table waitlist (
  email text primary key,
  joined_at timestamptz not null default now()
);
```

The address is the key, so the same person can't be on the list twice.

## The form

```js
const email = String((await read(req)).email || '')
  .trim()
  .toLowerCase();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  return json(res, 400, { error: 'That does not look like an email address.' });
}
await db.query('insert into waitlist (email) values ($1) on conflict (email) do nothing', [email]);
return json(res, 200, { ok: true, message: "You're on the list." });
```

Two small things matter here:

- **Lowercase the address.** Otherwise `Ada@example.com` and `ada@example.com` are two
  people.
- **Give the same answer to new and known addresses.** If you say "you are already on the
  list", anyone can check whether a certain person has signed up.

## Keep the page and the form apart

The first page has no form, only a link to `/join`. That looks like an extra click, but it
is what makes the rest work.

Our first version had the form on the front page and checked every visitor. The check
gives each browser a cookie. A request with a cookie is personal, so the cache leaves it
alone, and every view went to the app. We had protected the page and lost the cache.

Now the front page is open, has no cookies and comes from the cache. The check is only on
`/join`, where few people go. Someone who has opened `/join` has the cookie and gets the
front page from the app from then on. For a few hundred people, that is fine.

## Three rules

```bash
gregale edge rule create --app my-waitlist --kind cache \
  --match-host my-waitlist.gregale.app --match-path / \
  --cache-max-age-seconds 60 --cache-stale-while-revalidate-seconds 300

gregale edge rule create --app my-waitlist --kind throttle \
  --match-host my-waitlist.gregale.app --match-path /join --match-method POST \
  --throttle-requests-per-second 0.1 --throttle-burst 5 --throttle-key-by ip

gregale edge rule recipe apply challenge-path --app my-waitlist --set path=/join
```

- **The cache** keeps the page for 60 seconds. After that it still answers at once with the
  old page, and fetches a new one in the background.
- **The limit** allows five sign-ups from one address, and then one every ten seconds. Many
  people in one office can share an address, so don't make it too small.
- **The browser check** starts in a mode that only counts. Watch it for a day, and then
  turn it on with `gregale edge rule update RULE_ID --mode enforce`. We are opening this
  rule to accounts one by one, so yours may not have it yet. [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/) does the same
  job on any host.

Before the launch, set the largest number of copies your app may start:
`gregale app scale my-waitlist --max-concurrency 2`. Then a wave of traffic can slow down
the form, but it can't grow without an end.

## What we tested

We ran this in production on December 22, 2026.

- **1,000 page views, 25 at a time:** all answered `200` in 6.8 seconds. The cache answered
  998, and two came with a fresh copy on the way. Half were done in 158 ms and 95% in 164
  ms, over a normal home connection.
- **The app's own counter** had made the page 25 times in the whole test, for about an
  hour of visits and changes.
- **Sign-up in a browser:** the same address in small and capital letters gave the same
  answer and one row. `not-an-email` gave `400`.
- **Eight sign-ups at once:** two worked and six got `429`, with "try again in 10
  seconds". Three earlier ones had used up the rest of the five.
- **A simple script:** the front page worked. `/join` gave `403`, for reading and for
  sending.

This was a small test. A real launch can bring much more, and we didn't test bots that run
a real browser. Those pass a check like this one.

## After the launch

- **Send one email soon,** with a link to confirm the address. You will find the wrong
  ones, and you have proof that the person asked.
- **Say what you will use the address for,** and make it easy to leave. Gmail wants a
  one-click way out from everyone who sends more than 5,000 messages a day.
- **Copy the table** before you do anything with it.

## What it costs

The cached views don't start the app, so they use no running time. The data they send
still counts toward your monthly traffic. Hobby has 100 GiB, which is about five million
views of a 20 KB page. The app sleeps when nobody signs up. A waitlist fits in the Hobby
plan ($10 a month), and a small page with a few hundred sign-ups uses very little of it.

## When to choose something else

- **You need only the page and the form.** A form service, or a newsletter tool with its
  own sign-up page, is ready in ten minutes. You don't have to write anything.
- **The page is only files.** Put it on a static host and send only the form to an app.
  Cloudflare Pages doesn't charge for requests to static files.
- **You sell tickets, not places on a list.** Then you need a queue and a fixed number of
  seats. That is another problem.

## Check it yourself

1. Open the front page twice and look for `x-faas-cache: hit` in the second answer.
2. Use a private window for this. A browser that has opened `/join` skips the cache.
3. Send ten sign-ups quickly. The last ones must get `429`.
4. Join twice with the same address and count the rows.

## Sources

Gregale facts come from the runs above, [edge rules](/docs/edge-rules), the
[response cache](/docs/cache) and [plans](/docs/plans). Others, checked December 22, 2026:
[Turnstile](https://developers.cloudflare.com/turnstile/),
[Cloudflare Pages requests](https://developers.cloudflare.com/pages/functions/pricing/),
[Gmail's rules for senders](https://support.google.com/a/answer/81126).

## Related

- [Launch day: stay online when everyone comes at once](/solutions/launch-day)
- [Rate limits for each tenant without Redis](/articles/per-tenant-api-rate-limiting-without-redis)
- [Host a frontend and an API on one domain](/articles/host-frontend-and-api-on-same-domain)
- [Build a paid product's backend](/articles/build-paid-saas-backend-stripe-postgres)
