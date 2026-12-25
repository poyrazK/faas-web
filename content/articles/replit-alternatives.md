**It depends on which part of Replit you want to replace. For the AI app builder,
look at Lovable, Bolt or v0. For a coding agent on your own code, Claude Code or
Cursor. For the editor in the browser, GitHub Codespaces. For hosting an app you
have already built, Gregale (we make it), Railway, Render, Fly.io or Vercel.**
Replit does all four jobs in one place, and that is its real strength. You don't
have to replace all of it: many people keep building there and only move the
hosting.

| What bothers you                                    | Start with                                                                                                            |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| The AI work eats your credits                       | [Other AI builders](#if-you-want-another-ai-app-builder) or [your own agent](#if-you-want-the-agent-on-your-own-code) |
| You want to write code in a browser, without the AI | [GitHub Codespaces](#if-you-want-an-editor-in-the-browser)                                                            |
| The production database costs more than the app     | [The bill for a small app](#what-a-small-app-costs-on-each-one)                                                       |
| You can't test a change before it goes live         | [Hosts with previews](#if-you-want-to-host-the-app-somewhere-else)                                                    |
| You need the app in another region, or a disk       | [Fly.io](#flyio)                                                                                                      |
| You want a bill that can't run away                 | [Gregale](#gregale) or [Railway](#railway)                                                                            |

_Gregale publishes this page. Each entry says where that product is the better
choice, and every price comes from the vendor's own pricing page or docs, checked
on December 25, 2026._

## What Replit costs today

Replit Core is $20 a month ($18 billed yearly) and includes $20 of credits that
don't roll over. The credits pay for everything: AI work, hosting, traffic and the
production database. New accounts can't start on the free Starter plan any more;
they get a 3-day trial of Core.

- **Autoscale hosting:** $2 a month for each app, plus compute and requests. It
  goes idle after 15 minutes without visitors.
- **Reserved VM:** from $15 a month, always on.
- **Production PostgreSQL:** $0.16 for each hour it is active, plus $0.35 per GiB
  a month.

If the AI work is your problem, moving the hosting won't change the bill much.
[Why is Replit so expensive?](/articles/why-is-replit-so-expensive) shows how to
find out which part you are paying for.

## If you want another AI app builder

These three also turn a description into a working app in the browser.

| Builder     | Free                                    | Paid                                       | Your code                                   |
| ----------- | --------------------------------------- | ------------------------------------------ | ------------------------------------------- |
| **Lovable** | 5 build credits a day, up to 30 a month | Plans are priced by credits, not by people | Two-way sync with GitHub, GitLab and others |
| **Bolt**    | 1 million tokens a month, 300,000 a day | Pro is $25 a month with 10 million tokens  | Syncs with GitHub                           |
| **v0**      | 7 messages a day                        | Plus is $30 per user with $30 of credits   | Syncs with GitHub, deploys to Vercel        |

- **Lovable** is the closest swap if you don't write code. It includes a backend
  with sign-in, a database and file storage, and hosting your published app
  doesn't use credits for the hosting itself. The backend does use credits.
- **Bolt** counts tokens, and they grow with the size of your project, because it
  reads your files each time. Unused tokens stay for up to two months on paid
  plans.
- **v0** fits Next.js and design work. It is made by Vercel and publishes there.

Whichever you pick, connect GitHub on the first day. Then you can change the
builder or the host later without starting over.

## If you want the agent on your own code

**Claude Code** works in your terminal, your editor or on the web, and changes
files in your own repository. It comes with the paid Claude plans, from $20 a month.
**Cursor**, now called Grok Build, is an editor with an agent inside. It has a free plan, and paid plans
start at $8 a month.

You need a Git repository and a place to host. In return, the price of the AI and
the price of the hosting are two separate numbers, and neither can use up the
other. If the agent also deploys, read [the best cloud for AI coding
agents](/articles/best-cloud-for-ai-coding-agents) first.

## If you want an editor in the browser

**GitHub Codespaces** gives you VS Code in a browser tab, with a Linux machine
behind it. Personal accounts get 120 core-hours and 15 GB of storage a month: 60
hours on the smallest, 2-core machine. After that it is $0.18 an hour. It is for
writing code, not for hosting: when the codespace stops, so does the app in it.

## If you want to host the app somewhere else

| Platform                      | Try it without paying                                       | Lowest paid plan                      | Preview for each pull request | When nobody uses the app                         |
| ----------------------------- | ----------------------------------------------------------- | ------------------------------------- | ----------------------------- | ------------------------------------------------ |
| **Replit**                    | 3-day trial                                                 | $20 a month, with $20 of credits      | We found none in its docs     | Idle after 15 minutes; the $2 fee stays          |
| **Gregale**                   | Gregale Free: 1 app with 256 MB and 20 GB-RAM-hours a month | Gregale Hobby: $10 a month for 5 apps | Yes, on every plan            | Pauses about a second after the last request     |
| **Railway**                   | $5 of usage a month                                         | $5 a month, with $5 of usage          | Yes, when you turn it on      | Sleeps after 5 to 10 minutes, if you turn it on  |
| **Render**                    | One 512 MB service that sleeps after 15 minutes             | $7 a month for 512 MB                 | With Pro, $25 a month         | Paid services run and bill all the time          |
| **Fly.io**                    | $5 of usage a month once you add a card                     | $2.19 a month for a 256 MB Machine    | With a GitHub Action          | Machines can stop, and start on the next request |
| **Vercel**                    | Hobby, for personal, non-commercial projects                | $20 a month, with $20 of usage        | Yes, on every plan            | Billing stops when the last request finishes     |
| **DigitalOcean App Platform** | Static sites only                                           | $5 a month for 512 MiB                | With a GitHub Action          | Services bill all the time                       |

### Gregale

We make this one. It runs the backend you built: Node.js, Python, Go, Bun or a
Dockerfile, with managed Postgres, secrets, cron jobs and logs in one account.
You give a coding agent its own key, and choose which changes need your yes. New
code reaches 1% of visitors first, and goes back by itself when errors rise
(beta).

- **Pricing:** Gregale Free is $0 for 1 app with 256 MB and 20 GB-RAM-hours a
  month, and stops at the allowance rather than billing you. Paid plans are
  Hobby $10, Pro $30 and Scale $99 a month; Hobby covers 5 apps with 512 MB
  each and 200 GB-RAM-hours, with one Postgres database. Every paid plan has a
  hard spend cap.
- **Better than Replit when:** the code is in GitHub, the app is quiet for most of
  the day, and you want a test copy of every change before it goes live.
- **Watch out for:** there is no editor and no app builder. It has one region, in
  Canada, and files on the local disk don't survive a restart. Hobby stops at 512
  MB per app.

### Railway

You connect a repository and add databases on a canvas. Postgres, MySQL, Redis and
MongoDB are a click away. You pay for the memory and CPU you use, and a hard limit
can stop everything at an amount you choose.

- **Better than Replit when:** the app needs several databases, or a disk.
- **Watch out for:** you look after those databases yourself, and the limit takes
  the apps offline when you reach it.

### Render

A fixed price for each service, cron jobs from $1 a month, disks, and Postgres from
$6 a month.

- **Better than Replit when:** you want to know the bill before the month starts.
- **Watch out for:** prices step from $7 for 512 MB to $25 for 2 GB, and quiet apps
  cost the same as busy ones.

### Fly.io

Small virtual machines in several regions, with volumes. You describe the app in a
config file and work from the terminal.

- **Better than Replit when:** users are on different continents, or the app writes
  files.
- **Watch out for:** it asks for the most knowledge of the hosts here, and there is
  no spending cap on its pay-as-you-go plan.

### Vercel

The natural home for Next.js. It also runs Python, and Go or Docker images in beta.

- **Better than Replit when:** the app is mostly a website or a Next.js frontend.
- **Watch out for:** the free plan doesn't allow commercial projects. See [what
  Vercel can run](/articles/can-vercel-run-python-go-docker).

### DigitalOcean App Platform

Containers at a fixed price, next to Droplets and managed databases.

- **Better than Replit when:** one small service runs all day and $5 is fine.
- **Watch out for:** there is no disk, and a sleeping mode is only in private
  preview.

## What a small app costs on each one

An API that answers 10,000 requests a day, all within the same three hours, with a
small Postgres database of 1 GB.

| Platform                          | The app                        | The database                     | A month    |
| --------------------------------- | ------------------------------ | -------------------------------- | ---------- |
| **Replit** (paid from Core's $20) | $4.50, Replit's own example    | $15.15: active 92.5 hours, 1 GiB | **$19.65** |
| **Fly.io**                        | About $0.65, stopped when idle | $4.28, Developer plan            | **$4.93**  |
| **Gregale** Hobby                 | 46 of its 200 GB-RAM-hours     | Included                         | **$10**    |
| **DigitalOcean App Platform**     | $5                             | $7, development database         | **$12**    |
| **Render**                        | $7                             | $6.30                            | **$13.30** |

On Replit this app uses almost all of Core's credits, before any AI work. The
sizes are not equal: Fly.io's and Render's databases have 256 MB of memory. If the
database gets a query every few minutes all day, Replit's part grows to about
$117 a month.

Railway bills for what the app and database really use, so we can't put one number
here. An app this small usually stays near its $5 minimum.

## Move the hosting and keep Replit

1. Push the project to GitHub from Replit's Git pane.
2. Search for `@replit/` in the code. Replace Replit's database and storage
   clients with a normal Postgres and S3 client.
3. Make the server listen on `0.0.0.0` and the port in the `PORT` variable.
4. Copy the secrets, but leave out the ones that start with `REPL`.
5. Deploy a test copy and open every page before you change the domain.

On Gregale, step 5 looks like this:

```bash
gregale deploy --dry-run                                # shows what it would build
gregale deploy --name my-api --secrets-file replit.env
gregale app health my-api --errors
```

The [Replit migration guide](/docs/migrate-from-replit) also covers moving the
database. With the [deploy button](/deploy) you can do the same in the browser.

## When to stay on Replit

- You don't want to use Git, or manage a second account.
- You build prototypes that few people see. A small site costs $2.39 a month in
  Replit's own example.
- Up to 5 people share one Core plan, and that suits you.

## What we checked

All prices are from the vendors' pages on December 25, 2026. We didn't build the
same app in each builder, so we say nothing about whose AI writes better code. The
bill above is a calculation, not a measurement.

## Related pages

- [Gregale vs Replit](/vs/replit)
- [A FastAPI backend for a Lovable app](/articles/lovable-python-backend-fastapi)
- [Let Claude Code deploy safely](/articles/claude-code-deploy-production-safely)
- [Deploy from your repository](/docs/deploy-from-github)
- [Starter templates](/templates)

## Sources

[Replit pricing](https://replit.com/pricing),
[Replit publishing costs](https://docs.replit.com/billing/deployment-pricing),
[Replit usage billing](https://docs.replit.com/billing/about-usage-based-billing),
[Lovable plans and credits](https://docs.lovable.dev/introduction/plans-and-credits),
[Lovable GitHub sync](https://docs.lovable.dev/integrations/github),
[Bolt pricing](https://bolt.new/pricing),
[v0 pricing](https://v0.app/pricing),
[Claude pricing](https://claude.com/pricing),
[Cursor pricing](https://cursor.com/pricing),
[GitHub Codespaces billing](https://docs.github.com/en/billing/concepts/product-billing/github-codespaces),
[Railway pricing](https://railway.com/pricing),
[Render pricing](https://render.com/pricing),
[Fly.io pricing](https://fly.io/docs/about/pricing/),
[Vercel pricing](https://vercel.com/pricing),
[DigitalOcean App Platform pricing](https://docs.digitalocean.com/products/app-platform/details/pricing/),
[Gregale pricing](/pricing).
