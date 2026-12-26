**On Gregale, a setting that breaks your app is undone for you.** After every change,
Gregale watches the first requests. If the app starts to answer with errors, it puts the
old values back and restarts the app. For a wrong value that causes no errors, one command
takes you back to any earlier point, passwords and keys included.

We tried both in production on December 26, 2026, on a small shop API with steady traffic:

| What we did                                    | What happened                                                           |
| ---------------------------------------------- | ----------------------------------------------------------------------- |
| Set `PAYMENT_MODE=broken`, which breaks orders | The first error came 1.4 s after the change                             |
| Did nothing                                    | The old values were back after 17 s, and orders worked again after 20 s |
| Counted the damage                             | 24 requests failed, out of 210                                          |
| Went back to an earlier point by hand          | One command restored six values, keys included, in about a second       |
| Restarted to use them                          | 7 seconds                                                               |

## Why this is worth having

A deploy gets a review, tests and a gradual release. A setting usually gets none of that.
Somebody pastes a key with a space at the end, or points production at the test payment
account, and every request fails at once.

The usual fix is to remember what the value was before. If nobody wrote it down, you search
through chat messages while the shop is down.

## What happens after a change

```bash
gregale env set --app my-api PAYMENT_MODE=live --restart
```

`--restart` applies the value now. Without it, the app picks it up the next time it starts
fresh.

From the first request with the new value, Gregale compares the answers with the hour
before. It steps in when **at least 5 requests fail with a server error and they are at
least half of the requests**. It keeps watching for 10 minutes. With no traffic it waits,
and gives up after 24 hours.

This is what our history looked like afterwards. The three lines under it are the two
changes we made 14 seconds earlier and the one that broke the app:

```text
gregale env history my-api

Config guard: restored revision 1 after 5xx after the config change
(new config 7/7, 100.0%; old config 0/1, 0.0%).
REV  WHEN                  CHANGE                   GUARD
9    2026-12-26T12:56:41Z  guard restored 1         -
8    2026-12-26T12:56:23Z  secret.set PAYMENT_MODE  restored
7    2026-12-26T12:56:09Z  secret.set LOG_LEVEL     restored
6    2026-12-26T12:56:09Z  secret.set PAYMENT_MODE  restored
```

**Look at the word "restored" on lines 6 and 7.** Those two values were fine. Gregale was
still watching them, so it undid them together with the bad one. It goes back to the last
point it is sure about. After an automatic undo, read the history and set the good values
again.

## Going back by hand

A wrong value doesn't always cause errors. A debug log level or an old email address just
sits there. Find the point you want in the history and go back to it:

```bash
gregale env history my-api
gregale env rollback 7 --app my-api
gregale app restart my-api --fresh --wait
```

In our test this also brought back the values that the automatic undo had removed. The
answer named each one:

```text
Restored secrets of revision 7 from their retained values: LOG_LEVEL,
OPENAI_API_KEY, OPENAI_BASE_URL, PAYMENT_MODE and two more.
```

For one value, there is a shorter way:

```bash
gregale env rotate --undo LOG_LEVEL --app my-api --restart
```

Gregale never shows an old secret. It keeps the replaced values locked for 30 days, up to
10 for each name, only so that it can put them back.

**Did a key leak?** Then you don't want the old value to come back. Set a new one, and
destroy the earlier ones with `gregale env version purge STRIPE_KEY --app my-api`.

## What it doesn't do

- **It can't see a wrong value that answers `200`.** If your app catches the error and shows
  an empty page with status 200, nothing is undone.
- **A quiet app isn't protected for long.** With no requests there is nothing to judge.
- **A deleted or rotated secret isn't put back automatically.** Gregale notes the errors, and
  you decide.
- **It leaves a fix alone.** If the app was failing before the change, Gregale never returns
  it to the failing values.

Breaking a test app on purpose? Add `--no-guard` to the command.

## How other hosts handle it

| Host        | Going back after a bad setting                                                                                         |
| ----------- | ---------------------------------------------------------------------------------------------------------------------- |
| **Gregale** | Undone automatically when errors rise. By hand, one command to an earlier point                                        |
| **Heroku**  | Each change creates a release. `heroku rollback` brings back the settings and the code of an earlier release           |
| **Render**  | A rollback brings back the settings of that deploy, together with its code. Shared environment groups stay as they are |
| **Vercel**  | Instant Rollback returns to an earlier build. It doesn't change the variables in the project settings                  |

Checked against each vendor's public documentation on December 26, 2026:
[Heroku releases](https://devcenter.heroku.com/articles/releases),
[Render rollbacks](https://render.com/docs/rollbacks),
[Vercel Instant Rollback](https://vercel.com/docs/instant-rollback).

The history and the automatic undo cost nothing extra on every plan: Free, Hobby ($10 a
month), Pro ($30) and Scale ($99). The
[environment variable documentation](/docs/env#config-guard) has every rule.

Two related problems have their own guides: a
[value that was never set in production](/articles/fail-ci-when-production-secret-is-missing),
and an [app that still sees the old value](/articles/app-still-sees-old-environment-variable).
Bad code instead of a bad setting? See
[rolling back a release and its database](/articles/rollback-code-and-database).
