**A price tracker is a scheduled job that reads a product page, saves the price when it
changed, and writes to you once when it falls below your limit.** We built one on Gregale
(we run it) with about 65 lines of Node.js and Postgres. In our test the price went from
$129 to $119 to $94, and we got one message, at $94.

| Check | Price | Saved? | Message? | Why                             |
| ----- | ----- | ------ | -------- | ------------------------------- |
| 1     | $129  | Yes    | No       | First price we saw              |
| 2     | $119  | Yes    | No       | Lower, but above our $100 limit |
| 3     | $94   | Yes    | Yes      | Lower, and below the limit      |
| 4     | $94   | No     | No       | Nothing changed                 |

## Two tables

```sql
create table watched (
  id bigint generated always as identity primary key,
  name text not null,
  url text not null,
  alert_below_cents int not null,
  failures int not null default 0,
  checked_at timestamptz
);
create table prices (
  id bigint generated always as identity primary key,
  item_id bigint not null references watched(id) on delete cascade,
  cents int not null,
  seen_at timestamptz not null default now()
);
```

Save prices in cents, as whole numbers. And save a row only when the price is different.
Then the table is the price history itself, and it stays small: one item checked every
hour makes 8,760 checks a year, but maybe ten rows.

## Read the price without guessing

Don't look for the price in the page's design. It changes with every redesign, and there
are often several prices on one page. Many shops also describe the product in a hidden
block for search engines, called JSON-LD:

```js
function priceFrom(html) {
  const blocks = html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g);
  for (const [, block] of blocks) {
    try {
      const offer = [JSON.parse(block)].flat().find((d) => d['@type'] === 'Product')?.offers;
      const price = Number([offer].flat()[0]?.price);
      if (price > 0) return Math.round(price * 100);
    } catch {
      /* not the block we want */
    }
  }
  return null;
}
```

Some shops put the product inside a list called `@graph`, or give a `lowPrice` for a
range. Look at the block of your shop first, and add what you need.

If there is no price, say so. Never save a zero. A zero would be the best offer you ever
saw, and it would send a message to everyone.

## One check

```js
const last = rows[0]?.cents; // the newest saved price
if (last && cents < last && cents <= item.alert_below_cents) {
  // throws if Slack doesn't take the message
  await tellSlack(`${item.name} fell from $${last / 100} to $${cents / 100}: ${item.url}`);
}
if (cents !== last) {
  await db.query('insert into prices (item_id, cents) values ($1, $2)', [item.id, cents]);
}
```

The message depends on a change, not on the price alone. If you only ask "is it below
$100?", you get the same message every hour until the sale ends.

The order matters too: first the message, then the row. Our first version did it the other
way around. If Slack failed then, the new price was already saved, the next check saw no
change, and nobody heard about the offer.

When a page fails, count it in `failures`. One failure is normal. Twenty in a row mean
that the shop changed its page or blocks you, and you want to know that too.

## Run it

```bash
gregale cron create --app my-tracker --path /jobs/check \
  --schedule "17 * * * *" --timezone UTC --skip-if-running
```

That is once an hour, at minute 17. Many programs run at minute 0, so choose another one.
Let the route refuse everybody except the schedule:

```js
if (req.headers['x-faas-invocation-source'] !== 'cron') return json(res, 403, {});
```

Between two checks the app sleeps. If each check keeps it awake for two minutes, that is
24 hours a month. With 256 MB, it uses about 6 GB-hours. The Hobby plan ($10 a month)
includes 200.

## Be a polite visitor

- **Read the shop's terms and its `robots.txt`.** Some shops don't allow this. Many have
  an API or a feed for partners, which is better than reading pages.
- **Ask rarely.** Once an hour is enough for almost everything.
- **Say who you are** in the `user-agent` header.
- **Stop when you are blocked.** Don't work around it.

Pages that draw the price with JavaScript return no price here. A headless browser can
read them, but it needs much more memory.

## What we tested

We ran this in production on December 22, 2026, against a product page that we made for
the test. We didn't test it on real shops.

- **Four checks** gave the table at the top: three rows and one Slack message.
- **The message service was down** when the price fell again, to $89. The run failed and
  no price was saved. The next run sent one message and saved the price. The one after
  that sent nothing.
- **The job's address, called from outside:** `403`.
- **Memory:** 68 MB on a normal minute, 86 MB at most, so 128 MB or 256 MB is enough.

## When to choose something else

| You want                         | Use                                                            |
| -------------------------------- | -------------------------------------------------------------- |
| To watch a few pages, no code    | [Visualping](https://visualping.io/pricing), from $10 a month  |
| The same, on your own server     | [changedetection.io](https://changedetection.io/), open source |
| Prices from one very large shop  | That shop's partner API                                        |
| Your own rules and your own data | This guide                                                     |

Checked on December 22, 2026. Visualping's price is for a yearly payment.

## Check it yourself

1. Make a small page with a JSON-LD price that you can change.
2. Lower the price twice, once above and once below your limit. Expect one message.
3. Remove the price from the page. The history must not change, and `failures` must grow.
4. Call the job from your own computer. It must answer `403`.

## Sources

Gregale facts come from the runs above, [cron jobs](/docs/crons) and
[plans](/docs/plans). The format of the price block is in
[Google's product documentation](https://developers.google.com/search/docs/appearance/structured-data/product-snippet).

## Related

- [Run a script on a schedule: hosts compared](/articles/run-script-on-schedule-cron-hosting-compared)
- [Keep cron jobs from overlapping](/articles/prevent-overlapping-cron-jobs)
- [Send a nightly report by email](/articles/build-nightly-report-email-postgres)
