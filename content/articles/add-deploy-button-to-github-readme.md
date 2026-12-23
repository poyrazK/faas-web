**Put an image in the README that links to a hosting platform, with the address
of your repository in the link.** People who like your project can then run
their own copy without reading a setup guide. The button is one line of
Markdown. The part that needs work is the repository behind it, because it must
start on a machine that knows nothing about you.

```markdown
[![Deploy on Gregale](https://gregale.dev/deploy-badge.svg)](https://gregale.dev/deploy?repo=https://github.com/OWNER/REPO)
```

This is the button for Gregale (we make it). Replace `OWNER/REPO` with yours.
The picture is a small SVG of 168 by 32 pixels, without a tracking script.

## Links for four platforms

| Platform | The link behind the button                              | Needs in the repository       |
| -------- | ------------------------------------------------------- | ----------------------------- |
| Gregale  | `gregale.dev/deploy?repo=https://github.com/OWNER/REPO` | Nothing for common frameworks |
| Vercel   | `vercel.com/new/clone?repository-url=...`               | Nothing for common frameworks |
| Render   | `render.com/deploy`                                     | A `render.yaml` file          |
| Heroku   | `heroku.com/deploy`                                     | An `app.json` file            |

Checked on December 23, 2026.

There is a difference in what happens to the code. Vercel copies your repository
into the visitor's own Git account and deploys the copy. The others deploy from
your repository. A copy is better for a starter that people will change.
Deploying from yours is better for a finished tool.

## Point it at a version that works

By default the button uses your main branch. If you break main on a Tuesday, the
button is broken for everybody. Add a tag:

```text
https://gregale.dev/deploy?repo=https://github.com/OWNER/REPO&ref=v1.0.0
```

Move the button to a new tag as part of each release. The link takes a branch, a
tag or a commit.

## Make the repository ready

Most buttons fail for one of these reasons:

- **The port.** Read it from `PORT` and listen on `0.0.0.0`. An app that listens
  on `localhost:3000` starts and can't be reached.
- **Missing settings.** Start without optional keys. If a key is required, stop
  with a clear message such as `Set STRIPE_KEY` instead of a stack trace.
- **The database.** Create the tables at the first start, or say in one sentence
  how to do it.
- **Your own values.** Search for your domain, your bucket and your email
  address in the code.
- **No lockfile.** Without one, a visitor gets other package versions than you.

Then say in the README what the person will have at the end, and what it will
cost them. "A chat server with one Postgres database" is a good sentence.

## Keep the button working

A button breaks quietly. A package disappears, a setting becomes required, and
you don't notice, because your own copy still runs. So let a scheduled job do
what a stranger does: take a fresh copy, install it, and ask for one page.

```sh
git clone --depth 1 https://github.com/OWNER/REPO try && cd try
npm ci
PORT=8099 npm start &
sleep 10
curl -fsS http://localhost:8099/healthz
```

Run it once a week with no secrets at all. If `curl` fails, the button is
broken. We ran these steps with one of our own starters, and the app answered 16
seconds after the clone began.

It doesn't test the platform behind the button. For that, click it yourself
after a larger change.

## Where to put it

Put it near the top, under the first paragraph, after people have read what the
project does. One or two buttons are enough. A row of six looks like an ad and
makes the choice harder.

Below the button, leave the manual way: clone, install, start. Many developers
want to run it on their own machine first.

A short text around the button answers the questions that people have before
they click:

```markdown
## Run your own copy

[![Deploy on Gregale](https://gregale.dev/deploy-badge.svg)](https://gregale.dev/deploy?repo=https://github.com/OWNER/REPO&ref=v1.0.0)

You get a chat server with one Postgres database. You need an account.
Set `STRIPE_KEY` later if you want payments; the app starts without it.
```

## What we tested

We opened the Gregale button on December 23, 2026, without being signed in:

- The page showed the name of the repository, the branch, a button to sign up, a
  button to sign in and the same step as a command for the terminal.
- It offers a check that tells whether the project is likely to run, before you
  create an account.
- `ref=main` in the link was shown on the page and kept for the next step. The
  Markdown text that the page offers for copying leaves the `ref` out, so add it
  by hand.
- A GitLab address and a link to a subfolder were both refused with a clear
  message.

So today the button works for public repositories on GitHub, with the app in the
main folder. We didn't count how many people click such buttons, and we didn't
test the buttons of the other platforms.

## Check it yourself

1. Open your own button in a private browser window.
2. Deploy with a new account that has none of your settings.
3. Time it, from the click to the first page that works.
4. Fix the first thing that made you look something up.
5. Repeat after each release, or let a scheduled job do it.

Step 2 is the one that finds the problems. In your own account a forgotten
variable is already set.

## Sources

Gregale facts come from the run above and
[the deploy button guide](/docs/deploy-button). Others, checked December 23,
2026: [Vercel Deploy Button](https://vercel.com/docs/deploy-button),
[Deploy to Render](https://render.com/docs/deploy-to-render),
[Heroku Button](https://devcenter.heroku.com/articles/heroku-button).

## Related

- [Test that a Docker image starts before you deploy](/articles/test-docker-image-boots-before-deploy)
- [Get a preview for every pull request](/articles/preview-environments)
- [What belongs in a .env file](/articles/env-file)
