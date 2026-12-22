**An internal admin tool is mostly rules: who may see a customer, who may change one, and
who changed what. Put those rules in the database, and the tool itself can be a simple
web page.** We built the backend for one on Gregale (we run it) without writing any
server code: two tables, three commands and a Postgres API. Support could add notes but
not give credit, the manager could, and the change was in the history with their name.

| Rule                                      | Where it lives                |
| ----------------------------------------- | ----------------------------- |
| Only our staff see customers              | A row rule on the table       |
| Only a manager changes plan or credit     | A second rule, by role        |
| Nobody gives more than $500 of credit     | A `check` on the column       |
| Every change has a name and a time        | Row history                   |
| A note belongs to the person who wrote it | A default value on the column |

The API is called the Data API. It is in beta, from the Hobby plan ($10 a month).

## Why not put the rules in the page?

A hidden button is not a rule. Anyone who can open the page can also send the request
behind it. If the database says no, it doesn't matter how the request was made, and a
second tool or a script gets the same answer.

## The tables

Begin with the starter, because its `migrations` folder has the scripts that run your SQL:

```bash
gregale init --template data-api-starter --path my-admin
```

Replace its example SQL files with this one, `migrations/sql/0001_customers.sql`:

```sql
create table api.customers (
  id bigint generated always as identity primary key,
  org_id text not null default 'acme',
  email text not null unique,
  plan text not null default 'trial' check (plan in ('trial', 'pro', 'cancelled')),
  credit_cents int not null default 0 check (credit_cents between 0 and 50000),
  created_at timestamptz not null default now()
);
create table api.notes (
  id bigint generated always as identity primary key,
  org_id text not null default 'acme',
  customer_id bigint not null references api.customers(id) on delete cascade,
  author text not null
    default (current_setting('request.jwt.claims', true)::jsonb ->> 'sub'),
  body text not null check (length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
```

Look at `author`. The database fills it in from the login of the person who sends the
note.

A default can still be overwritten by someone who sends their own `author`. If your
staff might do that, add a rule that compares the two.

## The rules

```bash
gregale data-api create my-admin --database my-db \
  --issuer https://login.example.com --jwks-url https://login.example.com/jwks.json \
  --audience my-admin
gregale data-api policy add api.customers --tenant-column org_id --write-roles manager
gregale data-api policy add api.notes --tenant-column org_id
gregale data-api history add api.customers --keep 365d
gregale data-api deploy my-admin --migrations migrations
```

`--issuer` and `--jwks-url` belong to the login service you already use. Each person's
token must carry two facts: `org_id`, and `org_role` with `support` or `manager`.

Each `policy` and `history` command writes a normal SQL file into your `migrations`
folder. Read it before you deploy, and keep it in Git. That file is the rule.

## The page

Everything the page needs is one request:

```js
const api = 'https://my-admin.gregale.app/rest/v1';
const headers = {
  apikey: PUBLISHABLE_KEY,
  authorization: `Bearer ${token}`,
  'content-type': 'application/json',
  prefer: 'return=representation',
};

// search, with the notes of each customer
const url = `${api}/customers?email=ilike.*${encodeURIComponent(q)}*`;
const found = await fetch(`${url}&select=id,email,plan,credit_cents,notes(author,body)`, {
  headers,
}).then((r) => r.json());

// a manager gives $25
const changed = await fetch(`${api}/customers?id=eq.${id}`, {
  method: 'PATCH',
  headers,
  body: JSON.stringify({ credit_cents: 2500 }),
}).then((r) => r.json());
if (changed.length === 0) show('You may not change this customer.');
```

The last line is easy to forget. When a rule stops a change, Postgres doesn't report an
error. It says that it changed nothing: the answer is `200` with an empty list. A page
that only looks at the status would tell the support person that it worked.

The publishable key may be in the page. The token is the part that opens the door.

## What we tested

We ran this in production on December 22, 2026, with three people: Maya from support, Leo
the manager, and someone from another company. We made their logins ourselves and called
the API directly. We didn't build a finished page.

- **Without a login:** `401`.
- **The other company:** an empty list, for customers and for the history.
- **Maya gives credit:** `200` and an empty list. Nothing changed.
- **Maya writes a note:** saved, with `maya` as the author, which she hadn't sent.
- **Leo gives $25:** done.
- **Leo tries $20,000:** `400`, "violates check constraint".
- **The history:** one entry, "`credit_cents` from 0 to 2500, by `leo`", with the time.

On our first try the tables were missing, and every request got `404`. We had only the SQL
files, without the scripts from the starter that run them. If you get `404` for a table
that you just made, look at the `migrations` folder first.

## Actions that aren't one row

Some buttons do more than change a value: cancel a subscription in Stripe, send an email,
delete an account. Don't do those from the page. Make one route in your own backend for
each, check the same role there, and write down who used it. A refund is a good example,
because a second person should approve it. We built
[that workflow](/articles/build-refund-approval-that-waits-days) too.

## When to choose something else

| Tool                                             | Choose it when                          | Price                                 |
| ------------------------------------------------ | --------------------------------------- | ------------------------------------- |
| This guide on Gregale                            | You want your own page and rules in SQL | Part of the plan, from $10 a month    |
| [Retool](https://retool.com/pricing)             | You need twenty screens this week       | Per person, for builders and users    |
| [Appsmith](https://www.appsmith.com/pricing)     | You want to host the builder yourself   | Free to host, or $15 per user a month |
| [Supabase](https://supabase.com/docs/guides/api) | Your data is there already              | The same kind of API is included      |

Checked on December 22, 2026.

**Retool and Appsmith are quicker** for many tables and forms. Their rules live in the
tool, though. A script that talks to the database goes around them.

## Check it yourself

1. Log in as support and try to change the credit with `curl`, not with the page.
2. Change the user's role and try again with the old token. Know how long it still works.
3. Look for a customer of another company by ID.
4. Change a value as the manager and find it in the history.

## Sources

Gregale facts come from the runs above, the [Data API guide](/docs/data-api) and
[plans](/docs/plans).

## Related

- [See who changed which row in Postgres](/articles/postgres-row-history-who-changed-what)
- [A Postgres REST API with row-level security](/articles/postgres-rest-api-row-level-security)
- [Refund approvals that wait for days](/articles/build-refund-approval-that-waits-days)
