**An app that an AI wrote can work perfectly on your laptop and still fail on its first day
online. Gregale checks it on the way: it finds leaked keys and old packages, refuses a version
that doesn't start, and lets you go back in one command.** You don't need to know which of
those problems your app has.

We tested that on December 26, 2026. An AI assistant wrote a small booking app for us, with
five mistakes that are common in such code. Then we deployed it:

| Mistake in the code                           | What happened                                                                              |
| --------------------------------------------- | ------------------------------------------------------------------------------------------ |
| It only listened on the laptop's own address  | The check before the deploy named the line and the fix                                     |
| A payment key was written into the code       | The deploy was refused after 2.6 seconds. Nothing went online                              |
| No start command, only `npm run dev`          | The deploy failed with the reason. No visitor saw it                                       |
| Old packages with known security holes        | 24 problems listed, 10 of them serious, with the version that fixes each                   |
| Bookings were saved in a file next to the app | The app went online, but a new booking gave an error. After a restart, everything was gone |

The last row matters most. No platform can fix that one for you, so start there.

## 1. Move the data into a database

AI assistants like to save data in a file such as `bookings.json`, or in SQLite, because it
works at once. Online, the app gets a fresh disk when it restarts, and more than one copy can
run at the same time. Ask your assistant for this:

> Store the bookings in Postgres instead of a file. Read the address from `DATABASE_URL`.
> Create the table in a separate `migrate.js`.

Then let Gregale create the database together with the app, in `gregale.yaml`:

```yaml
access: public
hosting:
  start: node server.js
  health: /healthz
release:
  command: node migrate.js
databases:
  - database: bookings
    env: DATABASE_URL
    access: read_write
    create:
      postgres_major: 17
  - database: bookings
    env: MIGRATION_DATABASE_URL
    access: migration
```

The database comes with the Hobby plan and higher. Nobody has to copy its password: the app
gets it as a setting that never appears in your code.

## 2. Take keys out of the code

Search your code for long strings next to words like `key`, `token` or `secret`. Move them
into a file called `.env.production`, one per line, and add that name to `.gitignore`:

```bash
STRIPE_KEY=sk_live_...
```

In the code, read `process.env.STRIPE_KEY`. You hand the file over once, in step 4, and
Gregale stores the values encrypted. If a key was ever in your repository, replace it
at the provider too. The refusal in our test stops the next mistake, not the last one.

## 3. Ask before you deploy

```bash
gregale deploy --dry-run
```

This changes nothing. In our test it said that the app listens on `127.0.0.1`, which only
the same computer can reach, and how to change it. The fix is one line:

```js
app.listen(process.env.PORT || 3000);
```

It doesn't find everything. It didn't see that our `package.json` had no `start` command. The
real deploy did, and it kept the broken version away from visitors.

## 4. Deploy, and read the security list

```bash
gregale deploy --name bookings --secrets-file .env.production
gregale release list --app bookings             # shows the ID of the release
gregale deployment DEPLOYMENT_ID --show-scan
```

The list names each old package, how serious the problem is and which version fixes it, for
example `[HIGH] lodash 4.17.15 (fixed in 4.17.21)`. You
can paste it to your assistant: "Update these packages to the fixed versions and run the
tests." Security scans are in beta.

## 5. Try it like a customer

An app that is online isn't an app that works. Ours answered the front page and still
couldn't take a booking. So do the one thing your customers come for: book, pay, sign up.
Then restart the app and look again:

```bash
gregale app restart bookings
```

If your booking is still there, the data is in the right place.

## 6. Prepare for the bad day

- **A new version is worse than the old one.** Updates go to 1% of visitors first and stop if
  errors go up (beta). You can also go back yourself: `gregale rollback bookings`.
- **Something loops and uses up your money.** Every paid plan has a hard spending cap from the
  first day. When it is reached, the apps stop, and so does the bill. [How the cap
  works](/articles/hard-cloud-spend-caps).
- **Bots try passwords on your login page.** One rule limits how often one visitor may try.
  Gregale refuses the rest before your app wakes up.
  [How to set it](/features/edge-security).

## 7. If the assistant deploys for you

Don't give it your own login. Make a key for it:

```bash
gregale key create my-agent --agent
gregale init --agents
```

The first line makes a key that asks you before it changes your billing. Add
`--approvals all` if it should also ask before it deletes something or changes production.
The second line writes the commands of this guide into `AGENTS.md`, where assistants look for
instructions. The file helps the assistant. The key protects you, because Gregale checks it
on every request, no matter what the assistant believes it may do.

You can also give it a [monthly budget](/articles/ai-agent-hosting-budget).

## What this doesn't check

- **Whether the app does what you want.** Only you know that a booking on a Sunday is wrong.
- **Whether customers can see each other's data.** This is the most common hole in apps with
  accounts. Sign in as two people and try to open the other one's page.
- **Your own copies.** Paid databases can go back to any second of the last 7 days. Files you
  keep somewhere else are yours to look after.

## Next steps

- [Set up Claude Code, Cursor or Codex with Gregale](/docs/agents)
- [Run a backend without a DevOps engineer](/articles/backend-without-devops)
- [How updates reach visitors step by step](/docs/releases)
- [What each plan includes](/pricing)
- [Give an app an AI built a real backend](/solutions/ai-built-apps)
