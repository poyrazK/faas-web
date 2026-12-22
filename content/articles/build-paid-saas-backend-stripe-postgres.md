**A paid product needs four small things behind it: accounts, a limit per plan, a
checkout, and a payment handler that changes the plan once.** We built all four on
Gregale (we run it) with one Node.js app, one function and one Postgres database, about
90 lines of code in total. A payment turned a trial account into a paid one within five
seconds. The same payment sent twice changed nothing the second time.

| Part            | Where it runs    | What it does                                   |
| --------------- | ---------------- | ---------------------------------------------- |
| Your API        | An app           | Sign-up, API keys, projects, plan limits       |
| Payment handler | A function       | Gets checked Stripe events, changes the plan   |
| Data            | Managed Postgres | Accounts, projects, the list of handled events |

All three can sleep when nobody uses them, which is most of the day for a new product.

## The tables

```sql
create table tenants (
  id bigint generated always as identity primary key,
  name text not null,
  api_key_hash text not null unique,
  plan text not null default 'trial' check (plan in ('trial', 'pro')),
  stripe_customer text unique
);
create table projects (
  id bigint generated always as identity primary key,
  tenant_id bigint not null references tenants(id),
  name text not null
);
create table stripe_events (id text primary key, type text not null);
```

The last table is the important one. It holds the ID of each Stripe event you have
already handled.

## Sign-up and the API key

Create a random key, show it once, and store only its hash. Someone who reads your
database then can't use your customers' keys.

```js
const key = 'sk_' + randomBytes(24).toString('base64url');
await db.query('insert into tenants (name, api_key_hash) values ($1, $2)', [
  company,
  createHash('sha256').update(key).digest('hex'),
]);
```

## The plan limit

Check the limit in the same query that adds the row:

```js
const LIMITS = { trial: 1, pro: 50 };
const { rows } = await db.query(
  `insert into projects (tenant_id, name)
   select $1, $2 where (select count(*) from projects where tenant_id = $1) < $3
   returning id, name`,
  [tenant.id, name, LIMITS[tenant.plan]]
);
if (!rows[0]) return json(res, 402, { error: 'plan limit reached', upgrade: '/billing' });
```

Two requests at the very same moment can still both pass. For a limit of projects that
is fine. For something that costs you money, lock the account's row first with
`select … for update`.

## Checkout

Let Stripe show the payment page. The one field you must not forget is
`client_reference_id`, because it tells you later who paid:

```js
const session = await stripe.checkout.sessions.create({
  mode: 'subscription',
  client_reference_id: String(tenant.id),
  line_items: [{ price: process.env.STRIPE_PRICE_ID, quantity: 1 }],
  success_url: 'https://app.example.com/welcome',
});
```

Don't change the plan on the `success_url` page. A customer can close the browser before
it opens, and anyone can type the address.

## The payment handler

Stripe says that an event can arrive more than once and that the order is not fixed. So
write the event's ID and the plan change in one transaction:

```js
export default {
  async fetch(request) {
    const event = await request.json();
    const o = event.data.object;
    const c = await db.connect();
    try {
      await c.query('begin');
      const first = await c.query(
        'insert into stripe_events (id, type) values ($1, $2) on conflict do nothing',
        [event.id, event.type]
      );
      if (first.rowCount) {
        if (event.type === 'checkout.session.completed')
          await c.query("update tenants set plan = 'pro', stripe_customer = $2 where id = $1", [
            o.client_reference_id,
            o.customer,
          ]);
        if (event.type === 'customer.subscription.deleted')
          await c.query("update tenants set plan = 'trial' where stripe_customer = $1", [
            o.customer,
          ]);
      }
      await c.query('commit');
      return Response.json({ applied: first.rowCount === 1 });
    } catch (e) {
      await c.query('rollback');
      throw e; // the event is delivered again
    } finally {
      c.release();
    }
  },
};
```

There is no signature check in this code, because Gregale does it before your function
runs. You ask for that in `gregale.yaml`:

```yaml
functions:
  - name: stripe
    root: functions/stripe
    runtime: node24
    webhooks:
      - name: stripe
        provider: stripe
        signing_secret_env: STRIPE_WEBHOOK_SECRET
        delivery_path: /
```

The deploy prints the address to paste into Stripe. It is shown once, so copy it. Stripe
gets its answer as soon as the event is stored, even if your function is asleep or
broken at that moment.

On another host, check the `Stripe-Signature` header yourself with Stripe's library. Give
it the request body exactly as it arrived, before anything parses the JSON.

## What we tested

We ran this in production on December 22, 2026. We signed the test events ourselves, the
way Stripe does. No real Stripe account or card was involved, so test the checkout with
Stripe's test cards.

- **Limits:** the first project was created, the second got `402` with a link to upgrade.
- **Wrong signature:** `400`, and the function never ran.
- **Payment:** the event was accepted at 18:50:27, and the plan was `pro` at 18:50:32.
  The second project then worked.
- **The same event again:** accepted, marked as a duplicate, no second change.
- **Cancellation:** the account went back to `trial`. Its two projects stayed, and a
  third got `402`. Decide what your product should do here before it happens.
- **A call straight to the function:** `401`. A new Gregale app isn't public until you
  open it.

## What it costs to run

On Hobby ($10 a month) you get five apps, one Postgres database and 200 GB-hours of
running time. An app with 256 MB can be awake for about 775 hours on that, which is more
than a month. Sleeping apps use nothing. Stripe's fee comes on top.

## When to choose something else

- **You sell to consumers in many countries.** A seller such as Paddle or Polar handles
  sales tax and VAT for you. The handler above stays almost the same.
- **You need users, passwords and a database, and little own code.** Supabase or Firebase
  gives you those from the first minute.
- **You charge by use.** Then you must also count and report it, which this page doesn't
  cover.

## Check it yourself

1. Send one signed test event twice. The plan should change once.
2. Send one with a wrong signature. Your code should not run.
3. Stop the database for a minute during a test payment. The event should arrive again.
4. Cancel a test subscription and look at what the customer still sees.

## Sources

Gregale facts come from the runs above, [inbound webhooks](/docs/inbound-webhooks) and
[plans](/docs/plans). Stripe, checked December 22, 2026:
[webhooks](https://docs.stripe.com/webhooks),
[client_reference_id](https://docs.stripe.com/api/checkout/sessions/create). Sellers of
record: [Paddle](https://www.paddle.com/pricing),
[Polar](https://polar.sh/docs/merchant-of-record/introduction).

## Related

- [Keep Stripe subscriptions and access in sync](/articles/stripe-subscription-webhooks-access-sync)
- [Fulfill a checkout only once](/articles/stripe-checkout-session-completed-fulfill-once)
- [A domain for each SaaS customer](/articles/custom-domains-for-saas-customers)
