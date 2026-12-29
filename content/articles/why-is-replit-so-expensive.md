**Most of a Replit bill is AI work, not hosting. Replit Core costs $20 a
month and includes $20 of credits. Agent requests in Power and Max mode are
billed by effort, one checkpoint per request, and once the credits are gone
everything is billed by usage: AI work, published apps, data transfer and the
production database draw from the same balance.** Free Mode is the exception:
it costs nothing within an allowance that refreshes every five hours. And since
November 2026, new accounts can no longer start on the free Starter plan.

_Gregale publishes this page. Replit’s prices come from its
[pricing page](https://replit.com/pricing) and its docs on
[AI billing](https://docs.replit.com/billing/ai-billing),
[publishing costs](https://docs.replit.com/billing/deployment-pricing),
[publishing and database billing](https://docs.replit.com/billing/about-usage-based-billing)
and [managing spend](https://docs.replit.com/billing/managing-spend), checked
on December 25, 2026. Gregale’s come from its [plans page](/docs/plans)._

## What Replit costs

| Plan       | Price                                     | What you get                                                                                                     |
| ---------- | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Starter    | $0, closed to new builders                | A limited Free Mode allowance and 1 published app that goes down after 30 days, for accounts that already had it |
| Core       | $20 a month, or $18 a month billed yearly | $20 of credits a month that don’t roll over, Free Mode, up to 5 builders                                         |
| Pro        | $100 a month, or $90 billed yearly        | $100 of credits a month that roll over for two months, larger credit tiers, up to 15 builders                    |
| Enterprise | Custom                                    | SSO, SCIM, audit logs and private networking                                                                     |

New accounts can try Core free for 3 days. Development databases are free on
every plan; only the production database is billed.

## Where the money goes

### Agent work in Power and Max mode

Replit bills paid Agent work with what it calls effort-based pricing. Each
request ends in one checkpoint, and the checkpoint’s price depends on how much
work the request took: a bug fix costs less than a whole feature. Replit asks
before a request moves from Free Mode to a paid mode.

Three things make this add up faster than people expect:

- **Planning counts.** In Power or Max mode, a planning request is billed like
  any other, even when it changes no code.
- **AI features inside your app** use Replit AI Integrations, which call
  models such as Claude, ChatGPT and Gemini for you. Replit bills them at the
  provider’s public API rate from your credits.
- **There’s no fixed price per checkpoint.** Replit doesn’t publish one; you
  see each checkpoint’s cost after it’s done, in the Agent tab and on the
  Usage page, which can run up to 30 minutes behind.

### One balance for everything

Core’s $20 covers AI work, publishing, outbound data transfer, app storage and
the production database. Unused Core credits don’t roll over, and when they
run out, Replit bills further usage to your card unless you’ve set a usage
limit. Top-up
credits you buy expire six months after purchase. So a busy week with the
Agent also eats the money that would have paid for hosting.

### Hosting and the database

Replit cut its cloud prices on August 1, 2026: Autoscale compute units fell
from $3.20 to $0.60 per million, requests from $1.20 to $0.40 per million,
data transfer from $0.10 to $0.05 per GiB, and database storage from $1.50 to
$0.35 per GiB a month. Many complaints about Replit hosting costs online
predate that.

| Publishing option     | How it’s billed                                                                                                                        |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Autoscale             | $2 a month, plus compute units ($0.60 per million; a CPU-second is 18 units, a GB-second of RAM 2) and $0.40 per million requests      |
| Scheduled             | $2 a month, plus the same compute units while the job runs                                                                             |
| Reserved VM           | $15 a month for a shared 0.5 vCPU with 2 GB. Dedicated: $35 (1 vCPU, 4 GB), $50 (2 vCPU, 8 GB) or $130 (4 vCPU, 16 GB). Runs all month |
| Static                | Free hosting; data transfer past Core’s 100 GiB a month costs $0.05 per GiB                                                            |
| Production PostgreSQL | $0.16 per compute hour while active, plus $0.35 per GiB a month of storage                                                             |

The $2 base fee is charged for each Autoscale or Scheduled app, even in a month
with no visitors. Apart from that, Autoscale bills CPU and memory only while it
handles requests, so quiet hours cost nothing extra.

Replit’s docs work out three examples:

| App                    | Requests a month | Compute | Requests | With the $2 base fee |
| ---------------------- | ---------------: | ------: | -------: | -------------------: |
| Small business website |           75,000 |   $0.36 |    $0.03 |                $2.39 |
| API service            |          300,000 |   $2.38 |    $0.12 |                $4.50 |
| One daily job          |                0 |   $0.03 |       $0 |                $2.03 |

So hosting is rarely the expensive part. **The database is the line to watch.**
It counts as active while it gets queries and for 5 minutes after the last one.
A health check, a cron job or a page that asks the database something every few
minutes keeps it active all month: 730 hours at $0.16 is about $117, more than
five times the price of Core.

## Is Replit free?

Not for new accounts. As of November 2026, the Starter plan is closed to new
builders, who can start a 3-day Core trial instead. Accounts that were already
on Starter keep it: a limited Free Mode allowance, Lite build only, and 1
published app that goes down after 30 days and shows a “Made with Replit”
badge.

## How to spend less on Replit

- **Start in Free Mode** and switch to Power or Max only when a task needs
  it.
- **Plan in Free Mode too.** Replit suggests planning before building; in a
  paid mode the plan is billed, in Free Mode it uses your allowance.
- **Set a usage limit** in Settings → Usage. A service shutdown limit stops
  billing at a set amount, but it also suspends your published apps until the
  next billing cycle or until you raise it.
- **Pick the publishing type that fits the traffic.** Static for a site with
  no server, Autoscale for anything that’s idle most of the day, a Reserved
  VM only for steady traffic.
- **Let the production database suspend.** Don’t query it from health checks
  or keep-alive pings.

## Build on Replit, host somewhere else

The Agent is what most people pay Replit for, and you can keep using it while
the app runs elsewhere, with its own budget. Push the project to GitHub from
Replit’s Git pane and deploy it from there; see
[migrating from Replit](/docs/migrate-from-replit).

On Gregale, the Free plan runs 1 app with 256 MB and 20 GB-RAM-hours a
month. Hobby is $10 a month for 5 apps with 512 MB each and 200
GB-RAM-hours, and includes 1 managed Postgres database. Compute is billed by
RAM and running time with CPU included, an idle app parks and isn’t billed,
and every paid plan has a hard spend cap: on Hobby it starts at $10 of
overage. If most of your Replit bill is Agent work, moving the hosting won’t
change it much; it only separates the two.

[The same app on other hosts](#what-the-same-app-costs-on-other-hosts) has the numbers.

## What the same app costs on other hosts

An API that answers 10,000 requests a day, all within the same three hours, with a 1 GB Postgres database:

| Platform                          | The app                        | The database                     | A month    |
| --------------------------------- | ------------------------------ | -------------------------------- | ---------- |
| **Replit** (paid from Core's $20) | $4.50, Replit's own example    | $15.15: active 92.5 hours, 1 GiB | **$19.65** |
| **Fly.io**                        | About $0.65, stopped when idle | $4.28, Developer plan            | **$4.93**  |
| **Gregale** Hobby                 | 46 of its 200 GB-RAM-hours     | Included                         | **$10**    |
| **DigitalOcean App Platform**     | $5                             | $7, development database         | **$12**    |
| **Render**                        | $7                             | $6.30                            | **$13.30** |

On Replit this app uses almost all of Core's credits, before any AI work. The sizes aren't equal: Fly.io's and
Render's databases have 256 MB of memory. Railway bills for real use, and an app this small usually stays near
its $5 minimum. The prices are calculated from each vendor's list.

### The same 10,000 requests, spread over the whole day

The three hours in that table matter more than the 10,000 requests. On December 29, 2026 we sent this
traffic at two speeds to a small Flask API with 512 MB on Gregale, and compared the billed time:

|                              | All within three hours                 | Spread over 24 hours                                            |
| ---------------------------- | -------------------------------------- | --------------------------------------------------------------- |
| One request every            | 1.1 seconds                            | 8.6 seconds                                                     |
| Our test                     | 1,111 requests in 20 minutes           | 34 requests in 5 minutes                                        |
| Billed                       | 1,206 seconds: the app never went idle | 46 seconds: it paused in between, about 1.4 seconds per request |
| At 10,000 a day, for a month | 46 GB-RAM-hours                        | 58 GB-RAM-hours                                                 |

No request failed. Spreading the requests out costs a quarter more app time. The database is where the pace
really shows. Three busy hours a day keep it awake for about 92 hours a month. A visitor every few seconds,
day and night, keeps it awake for all 730:

| Platform                      | Within three hours | Spread over the day                                                                 |
| ----------------------------- | ------------------ | ----------------------------------------------------------------------------------- |
| **Replit**                    | $19.65             | **About $122**, of which $117 is the database                                       |
| **Fly.io**                    | $4.93              | About $8, because the app never stops                                               |
| **Gregale** Hobby             | $10                | Doesn't fit: the plan's database allowance lasts for about 100 hours awake, not 730 |
| **DigitalOcean App Platform** | $12                | $12                                                                                 |
| **Render**                    | $13.30             | $13.30                                                                              |

If your visitors come in bursts, pay for use. If a few arrive every minute around the clock, choose a fixed
monthly price, above all for the database.

## Which part of Replit do you want to replace?

Replit does four jobs, and you can replace one of them:

- **The AI builder.** Lovable is the closest if you don't write code, and it includes a backend. Bolt counts
  tokens, which grow with the size of the project; Pro is $25 a month. v0 fits Next.js and publishes on Vercel.
  Connect GitHub on the first day with any of them.
- **The agent, on your own code.** Claude Code works in your terminal, editor or browser and comes with the paid
  Claude plans, from $20 a month. Then the AI and the hosting are two separate bills.
- **The editor in the browser.** GitHub Codespaces gives a personal account 120 core-hours a month, which is 60
  hours on the smallest machine. It is for writing code: when it stops, the app in it stops.
- **The hosting.** See the table above, and the steps below.

### Move only the hosting

1. Push the project to GitHub from Replit's Git pane.
2. Search the code for `@replit/`, and replace its database and storage clients with a normal Postgres and S3
   client.
3. Make the server listen on `0.0.0.0` and the port in `PORT`.
4. Copy the secrets, without the ones that start with `REPL`.
5. Deploy a test copy and open every page before you change the domain:

```bash
gregale deploy --dry-run
gregale deploy --name my-api --secrets-file replit.env
gregale app health my-api --errors
```

The [Replit migration guide](/docs/migrate-from-replit) covers the database too.

### What happened to a Replit project on another host

We made a small Flask project the way Replit lays one out, with `.replit`, `replit.nix`, `pyproject.toml` and
port 5000 in the code, and deployed it to Gregale on December 29, 2026:

- **`.replit` and `replit.nix` only count on Replit.** The run command in `.replit` was ignored. Gregale found
  Flask in `pyproject.toml` and started `gunicorn main:app` by itself. If your code needs a system library from
  `replit.nix`, install it in a `Dockerfile`.
- **`uv.lock` has to be in the repository.** Without it our first deploy failed with `gunicorn: not found`,
  because the packages weren't installed. After `uv lock` and a second deploy, the app was live in 32 seconds.
- **The fixed port 5000 gave a warning, not an error.** Gunicorn took its port from `PORT`. If you start the app
  with `python main.py`, change the port in the code.
- **`REPL_SLUG` was empty.** Code that builds links from it needs a variable of your own.

## When Replit is still the right choice

- **You build with the Agent and want building and hosting in one place**,
  without setting up Git or a second account.
- **The app is small.** Replit’s own examples put a small site or API on
  Autoscale at $2.39 to $4.50 a month.
- **A small team shares one budget.** Core covers up to 5 builders on one
  subscription.

## What we verified

Replit’s plans, prices, billing rules and cost examples come from its pricing
page and docs on December 25, 2026. We read about the August 2026 price cut on
December 3. We didn’t use Replit Agent for this page, and Replit doesn’t publish
a price per checkpoint. Gregale’s plans are from its plans page. We ran the two
traffic tests and the test deploy on December 29, 2026, on Gregale only. The
prices for the other platforms are calculations.
