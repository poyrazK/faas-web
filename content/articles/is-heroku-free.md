**No. Heroku has had no free plan since November 28, 2022.
The lowest price for an app is an Eco dyno at $5 a month, which sleeps after 30
minutes without web traffic. An app that stays awake costs $7 a month, and $12 with
the smallest Postgres database.** Students in the GitHub Student Developer Pack get
$13 a month in Heroku credits for 24 months, which covers a small app and its
database. If you need $0, other hosts still have free plans, each with its own catch.

_Gregale publishes this page. Heroku’s plans come from its own
[pricing page](https://www.heroku.com/pricing),
[Eco dyno hours](https://devcenter.heroku.com/articles/eco-dyno-hours) and
[GitHub Students](https://www.heroku.com/github-students) pages, checked on
December 25, 2026. Gregale’s come from its [plans page](/docs/plans)._

## How much does Heroku cost per month?

Heroku charges per dyno and per add-on, so add up the parts your app has:

| What you run                                               | What it adds up to                                             | A month |
| ---------------------------------------------------------- | -------------------------------------------------------------- | ------: |
| A demo that can sleep                                      | Eco dynos                                                      |      $5 |
| A demo with a database                                     | Eco, Postgres Essential-0                                      |     $10 |
| A small site that stays up, with a database                | Basic dyno, Postgres Essential-0                               |     $12 |
| The same with a background worker                          | 2 Basic dynos, Postgres Essential-0                            |     $19 |
| A business app with two web dynos and a dedicated database | 2 Standard-1X dynos, Postgres Standard-0                       |    $100 |
| That app with a worker and a Redis cache                   | 3 Standard-1X dynos, Postgres Standard-0, Key-Value Store Mini |    $128 |

The jump in the middle is what surprises people. Once you want two copies of the web process, which needs Standard
dynos, and a database on its own server, the bill is $100 before any other add-on.

## What each small plan includes

| Plan                        | Monthly price | What you get                                                                                                            |
| --------------------------- | ------------: | ----------------------------------------------------------------------------------------------------------------------- |
| Eco dynos                   |            $5 | 1,000 dyno hours shared by every Eco dyno in your account; 0.5 GB; sleeps after 30 minutes idle; personal accounts only |
| Basic dyno                  |            $7 | 0.5 GB, always on                                                                                                       |
| Standard-1X dyno            |           $25 | 0.5 GB, several copies of a process, app metrics and alerts                                                             |
| Standard-2X dyno            |           $50 | 1 GB, the same features                                                                                                 |
| Heroku Postgres Essential-0 |            $5 | 1 GB of storage, 20 connections, shared server                                                                          |
| Heroku Postgres Essential-1 |            $9 | 10 GB of storage, 20 connections, shared server                                                                         |
| Heroku Postgres Standard-0  |           $50 | 64 GB of storage, 4 GB of memory, 120 connections, its own server                                                       |
| Heroku Key-Value Store Mini |            $3 | 25 MB of memory, 20 connections                                                                                         |

## Can you run a Heroku app for free anyway?

Three things people try, and what happens:

- **Signing up without a card.** You can create an account, but every dyno and database
  plan on the pricing page has a price, so nothing runs until you add a card.
- **Pinging an Eco app so it never sleeps.** It works for one app. The $5 pool has
  1,000 hours and a month has at most 744, so a second app kept awake uses up the pool
  about ten days before the month ends, and then both stop.
- **Scaling dynos to zero.** `heroku ps:scale web=0` stops the charge for Basic and
  larger dynos, because Heroku counts the time a dyno runs. The database keeps
  billing, and the app is offline.

## What happened to Heroku’s free tier

On November 28, 2022, Heroku
[stopped offering](https://devcenter.heroku.com/changelog-items/2502) free
dynos, free (hobby-dev) Heroku Postgres and free Heroku Data for Redis. It
converted existing free dynos to Eco dynos scaled to zero, so those apps stayed
down until their owner subscribed to Eco or another paid plan, and queued the
free databases in personal and team accounts for deletion.

If you find an old tutorial that says “deploy free on Heroku”, it was written before
that date. The commands still work once you pay for a plan.

## How Eco dynos work

- **$5 a month for a pool of 1,000 dyno hours**, shared by every Eco dyno you
  own, including Eco dynos in review apps and Heroku CI. The plan renews on
  the first of the month, and you pay the full $5 even if you subscribe
  mid-month.
- **An Eco web dyno sleeps after 30 minutes without web traffic.** If the app
  also has an Eco worker dyno, the worker sleeps with it. A sleeping dyno
  doesn’t use hours, and the next request wakes it “after a short delay”;
  Heroku doesn’t give a number.
- **A worker-only app never sleeps**, because it doesn’t serve web requests, so
  it runs around the clock on your hours. A chat bot is the usual example.
- **Teams can’t use it.** Only personal apps run on Eco. An app in a Heroku Team
  starts at Basic.

## Heroku for students

If you’re in the [GitHub Student Developer Pack](https://education.github.com/pack)
and 18 or older, Heroku gives you platform credits worth $13 a month for 24
months, $312 in all. That covers a Basic dyno with an Essential-0 database.

Know these four rules before you apply:

- You need a credit or debit card on file, and Heroku charges it for anything past
  the $13.
- Credits you don’t use in a month are lost.
- They don’t pay for add-ons from other companies.
- You can join once. When the 24 months end, scale your apps down or start paying.

## Is Heroku still a safe choice in 2026?

Yes, if you pay by card. In a
[post it rewrote on December 4, 2026](https://www.heroku.com/blog/an-update-on-heroku/),
Heroku says the platform “is not changing” for card customers, that new customers can
still sign up, and that it will keep maintaining and updating it. New Enterprise
contracts are limited.
[Is Heroku shutting down?](/articles/heroku-alternatives#is-heroku-shutting-down)
covers that post and the Heroku-22 build deadlines.

## Free alternatives to Heroku in 2026

| Host         | What’s free                                                  | The catch                                                                                                     |
| ------------ | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| Render Free  | Web services with 512 MB, sharing 750 instance hours a month | Spins down after 15 minutes idle and takes about a minute to wake; free Postgres expires after 30 days        |
| Railway Free | $5 of usage a month, databases included                      | Up to 3 services in 1 project; they sleep when quiet, and everything stops when the $5 is used up             |
| Fly.io Free  | $5 of usage a month and up to 3 Machines                     | Needs a card; past the $5 you move to pay-as-you-go                                                           |
| Gregale Free | 1 app with 256 MB and 20 GB-RAM-hours a month                | No managed Postgres, jobs or workers on Free; parks after 1 minute idle, restores in under 100 ms in our test |

Pick by what the app needs. For a class project with a database, Railway has both on
its free plan. For a demo you show twice a month, any of the four works. For anything
a customer uses, pay for a plan: every free one has a limit that pauses or stops the app.

[Free backend hosting in 2026](/articles/free-backend-hosting-tiers-compared)
covers the rest, and
[Does Render sleep?](/articles/does-render-free-tier-sleep) goes through
Render’s spin-down in detail.

If you need a database too, the lowest paid options are close in price.
Gregale’s Hobby plan is $10 a month for 5 apps with 512 MB each, 200
GB-RAM-hours, and 1 managed Postgres database with 1 GiB of storage and 25
CU-hours of compute. Its apps scale to zero when idle and wake from a memory
snapshot, so you pay for the time they run, not a fixed dyno. For one busy app that
never rests, a $7 Basic dyno is the better deal.

## When Heroku is still the right choice

- **Your app already runs there** with add-ons, pipelines and review apps you
  rely on. Pricing hasn’t changed, so there’s no deadline to move.
- **You want a fixed price and an always-on app.** A $7 Basic dyno is simple
  to reason about.
- **You’re a student with the GitHub pack.** $13 a month for two years covers
  a small app and database.

If you’re moving, [Heroku alternatives](/articles/heroku-alternatives) prices a web
process, a worker and Postgres on six hosts, and
[migrating from Heroku](/docs/migrate-from-heroku) has the commands.

## What we verified

Heroku’s prices, Eco rules, the student offer and the December post come from
Heroku’s own pages on December 25, 2026, and the end of the free tier from its
Dev Center changelog. The free plans of Render, Railway and Fly.io are from their own
docs on the same day. Gregale’s plans are from its plans page, and the restore time
from our [cold start measurements](/articles/cold-start-times-by-language) of
December 1, 2026. We didn’t open a new Heroku account for this page.
