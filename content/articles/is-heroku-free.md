**No. Heroku has had no free plan since November 28, 2022. The cheapest way to
run an app is an Eco dyno at $5 a month, which sleeps after 30 minutes without
web traffic; an always-on Basic dyno costs $7 a month, and the smallest
Postgres database $5.** Students in the GitHub Student Developer Pack can get
$13 a month in Heroku credits for 24 months. If you need $0, Render, Gregale
and several other hosts still have free tiers, each with its own catch.

_Gregale publishes this page. Heroku’s plans come from its own
[pricing page](https://www.heroku.com/pricing),
[Eco dyno hours](https://devcenter.heroku.com/articles/eco-dyno-hours) and
[GitHub Students](https://www.heroku.com/github-students) pages, checked on
December 2, 2026. Gregale’s come from its [plans page](/docs/plans)._

## What Heroku costs at the low end

| Plan                        | Monthly price | What you get                                                                                                            |
| --------------------------- | ------------: | ----------------------------------------------------------------------------------------------------------------------- |
| Eco dynos                   |            $5 | 1,000 dyno hours shared by every Eco dyno in your account; 0.5 GB; sleeps after 30 minutes idle; personal accounts only |
| Basic dyno                  |            $7 | 0.5 GB, always on                                                                                                       |
| Standard-1X dyno            |           $25 | 0.5 GB, horizontal scaling, app metrics and alerts                                                                      |
| Heroku Postgres Essential-0 |            $5 | 1 GB of storage                                                                                                         |
| Heroku Key-Value Store Mini |            $3 | 25 MB of RAM                                                                                                            |

So a small app with a database starts at $10 a month on Eco plus
Essential-0, if you can live with the sleep, or $12 on Basic plus Essential-0
for an app that stays up.

## What happened to Heroku’s free tier

On November 28, 2022, Heroku
[stopped offering](https://devcenter.heroku.com/changelog-items/2502) free
dynos, free (hobby-dev) Heroku Postgres and free Heroku Data for Redis. It
converted existing free dynos to Eco dynos scaled to zero, so those apps stayed
down until their owner subscribed to Eco or another paid plan, and queued the
free databases in personal and team accounts for deletion.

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
  it runs around the clock on your hours.
- **The pool covers one app awake all month, not two.** A month has at most
  744 hours, so a second app kept awake by pings runs the pool out with about
  ten days left.

## Heroku for students

If you’re in the [GitHub Student Developer Pack](https://education.github.com/pack)
and 18 or older, Heroku gives you platform credits worth $13 a month for 24
months, $312 in all. You need a credit or debit card on file, and Heroku
charges it for anything past the $13. That covers an Eco dyno plus an
Essential-0 database, or a Basic dyno plus Key-Value Store Mini.

## Heroku in 2026

On February 6, 2026, Heroku
[moved to a sustaining engineering model](https://www.heroku.com/blog/an-update-on-heroku/):
it focuses on stability, security, reliability and support “rather than
introducing new features”. Customers who pay by card see no change to pricing
or service, and existing enterprise contracts continue, but Heroku no longer
offers enterprise contracts to new customers. It’s still a supported,
production-ready platform. For a new project it’s worth knowing the platform
isn’t expected to change much.
[Is Heroku shutting down?](/articles/heroku-alternatives#is-heroku-shutting-down)
covers the change and the Heroku-22 build deadlines.

## Free alternatives to Heroku in 2026

| Host         | What’s free                                                  | The catch                                                                                                     |
| ------------ | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| Render Free  | Web services with 512 MB, sharing 750 instance hours a month | Spins down after 15 minutes idle and takes about a minute to wake; free Postgres expires after 30 days        |
| Gregale Free | 1 app with 256 MB and 20 GB-RAM-hours a month                | No managed Postgres, jobs or workers on Free; parks after 1 minute idle, restores in under 100 ms in our test |

[Free backend hosting in 2026](/articles/free-backend-hosting-tiers-compared)
covers the rest, including Cloud Run, Lambda, Cloudflare Workers, Railway,
Fly.io, Koyeb and Oracle Cloud, and
[Does Render sleep?](/articles/does-render-free-tier-sleep) goes through
Render’s spin-down in detail.

If you need a database too, the cheapest paid options are close in price.
Gregale’s Hobby plan is $10 a month for 5 apps with 512 MB each, 200
GB-RAM-hours, and 1 managed Postgres database with 1 GiB of storage and 25
CU-hours of compute. Its apps scale to zero when idle and wake from a memory
snapshot, so you pay for the time they run, not a fixed dyno.

## When Heroku is still the right choice

- **Your app already runs there** with add-ons, pipelines and review apps you
  rely on. Pricing hasn’t changed, so there’s no deadline to move.
- **You want a fixed price and an always-on app.** A $7 Basic dyno is simple
  to reason about.
- **You’re a student with the GitHub pack.** $13 a month for two years covers
  a small app and database.

If you’re moving, see [Heroku alternatives](/articles/heroku-alternatives) and
[migrating from Heroku](/docs/migrate-from-heroku).

## What we verified

Heroku’s prices, Eco rules, the student offer and the 2026 update come from
Heroku’s own pages on December 2, 2026, and the end of the free tier from its
Dev Center changelog. Render’s free tier is from Render’s docs on the same day.
Gregale’s plans are from its plans page, and the restore time from our
[cold start measurements](/articles/cold-start-times-by-language) of December
1, 2026.
