**For a site with one background job, Netlify keeps everything in one
project: a scheduled function runs for up to 30 seconds and a background
function for up to 15 minutes, paid in credits. Render needs a second
service for the job, a $1-minimum cron or a $7 worker, but has no time
limit that matters. In our test, a 500,000-row CSV export took about 4
seconds, well inside Netlify's 30 seconds, but its 33.9 MB file was too
big to return from a function.**

| Site, contact form and a nightly export, a month | Netlify Personal                  | Render, Hobby workspace                    |
| ------------------------------------------------ | --------------------------------- | ------------------------------------------ |
| Plan                                             | $9 for 1,000 credits              | $0                                         |
| Static site                                      | Included                          | Static site, $0                            |
| Form                                             | Netlify Forms, no credits         | Your own endpoint or a form service        |
| Nightly export                                   | Scheduled function, 30 s limit    | Cron job, billed by the second, $1 minimum |
| On-demand exports                                | Background function, 15 min limit | A $7 Starter web service or worker         |
| Bandwidth                                        | 20 credits per GB                 | 5 GB included, then $0.15 per GB           |

## What we saw

On 20 December 2026 we exported 500,000 rows from an 80 MB Postgres 17
table to a gzipped CSV in Node 26 on an M3 Pro laptop.

| Measure        | Result       |
| -------------- | ------------ |
| Wall time      | 3.6 to 4.1 s |
| CPU time       | 3.2 to 3.5 s |
| Peak memory    | 70 to 71 MB  |
| Gzipped output | 33.9 MB      |

The run fits Netlify's 30-second scheduled limit with room to grow. The
file doesn't fit a response: Netlify caps buffered responses at 6 MB and
streamed ones at 20 MB, so the function writes the file to storage and
sends a link. On Render, a cron job writes it the same way; its runs can
last up to 12 hours.

## What the credits come to

Netlify bills compute at 10 credits per GB-hour, and functions get 1 GB
by default. Our scenario for a month:

| Item                             | Netlify credits |
| -------------------------------- | --------------- |
| 30 production deploys, 15 each   | 450             |
| 20 GB of bandwidth, 20 per GB    | 400             |
| 1 million requests, 2 per 10,000 | 200             |
| 30 nightly exports at 4 s, 1 GB  | 0.3             |
| 2,000 on-demand exports at 4 s   | 22              |
| **Total**                        | **1,072**       |

That's over Personal's 1,000, so one 500-credit pack for $5 brings it to
$14, or Pro's 3,000 credits for $20. On Render: a $0 static site, 15 GB
of extra bandwidth at $2.25, a $1 cron and a $7 service for the on-demand
exports, $10.25 in all. Deploys cost nothing on Render, which matters if
you deploy often: 30 deploys are 42% of Netlify's credits here.

## Why the job runs differently

### Netlify retries a failed background function twice

A background function that returns an error runs again after one minute,
then after two more. Anything the job did before the error happens again,
so give emails and payments an idempotency key built from the job's ID.

### Scheduled functions skip previews

Netlify runs scheduled functions only on the published deploy; Deploy
Previews and branch deploys don't fire them. Render's cron job is its own
service, so a preview environment needs its own copy.

### Running out of credits pauses the site

On Netlify's Free plan, an empty credit balance pauses every project
until the next cycle. Paid plans can buy packs or turn on auto recharge.

## Compared

Checked 20 December 2026, against Netlify's
[pricing](https://www.netlify.com/pricing/), [credit
usage](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/how-credits-work/)
and [function
configuration](https://docs.netlify.com/build/functions/configuration/),
and Render's [pricing](https://render.com/pricing) and [cron
jobs](https://render.com/docs/cronjobs).

| Limit           | Netlify                         | Render                                      |
| --------------- | ------------------------------- | ------------------------------------------- |
| Request time    | 60 s synchronous                | Up to 100 minutes for a web service         |
| Scheduled job   | 30 s                            | Up to 12 hours                              |
| Long job        | Background function, 15 min     | Background worker, no limit                 |
| Memory for jobs | 1 GB default, up to 4 GB on Pro | 512 MB on Starter, more on larger instances |
| Deploys         | 15 credits each in production   | No charge                                   |

## Which to pick

- **Netlify:** a content site whose jobs run in seconds or minutes, and
  you want forms and functions in the same project.
- **Render:** jobs longer than 15 minutes, a worker that should always
  run, or frequent deploys. For a job that runs an hour or more, see the
  [90-minute nightly batch comparison](/articles/nightly-batch-cloud-run-jobs-railway-render).

## On Gregale

On Gregale (we run it), the site and the job can be one app: a cron sends
an HTTP request on schedule, every minute at most, and the app scales back
to zero afterwards. The request time limit is 1 minute on Hobby and 5 on
Pro, so a 4-second export fits either. Hobby is $10 a month for 5 apps,
with 100 GiB of egress and 10 GiB of object storage for the export files.

Related: [can Netlify host a backend](/articles/can-netlify-host-a-backend),
[move a Netlify site with an API and background jobs](/articles/move-netlify-site-api-background-jobs) and
[Render vs Vercel for a Next.js app with a worker](/articles/render-vs-vercel-nextjs-background-worker).

Sources: Netlify's pricing, credits, functions configuration, background
functions and scheduled functions documentation; Render's pricing, cron
jobs and Render vs Vercel pages, checked 20 December 2026; the test
described above.
