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
on December 3, 2026. Gregale’s come from its [plans page](/docs/plans)._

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

| Publishing option     | How it’s billed                                                                                                   |
| --------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Autoscale             | Compute units ($0.60 per million; a CPU-second is 18 units, a GB-second of RAM 2) plus $0.40 per million requests |
| Reserved VM           | $15 a month for a shared 0.5 vCPU with 2 GB, dedicated VMs from $35 a month; runs all month                       |
| Static                | Free hosting; data transfer past Core’s 100 GiB a month costs $0.05 per GiB                                       |
| Production PostgreSQL | $0.16 per compute hour while active, plus $0.35 per GiB a month of storage                                        |

An Autoscale app goes idle after 15 minutes without requests and costs
nothing while idle. The database is the line to watch: it counts as active
while it gets queries and for 5 minutes after the last one. A health check, a
cron job or a page that polls the database every few minutes keeps it from
ever suspending, and a month has about 730 hours.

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

[Replit alternatives](/articles/replit-alternatives) compares other hosts.

## When Replit is still the right choice

- **You build with the Agent and want building and hosting in one place**,
  without setting up Git or a second account.
- **The app is small.** At the August 2026 prices, Replit’s own examples put
  a small site or API on Autoscale at a few dollars a month.
- **A small team shares one budget.** Core covers up to 5 builders on one
  subscription.

## What we verified

Replit’s plans, prices, billing rules and the August 2026 price cut come from
its pricing page and docs on December 3, 2026. We didn’t use Replit Agent for
this page, and Replit doesn’t publish a price per checkpoint. Gregale’s plans
are from its plans page on the same date.
