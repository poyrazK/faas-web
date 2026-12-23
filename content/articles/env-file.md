**A `.env` file is a plain-text file of `KEY=value` lines that a tool loads into
environment variables before your app reads them.** It keeps configuration
such as database URLs, API keys and feature switches out of the code, so the
same code runs with different settings on your laptop, in CI and in
production. It's a convention, not a standard. Each loader reads the file a
little differently, and nothing reads it unless a library or tool is told to.

The idea comes from the Twelve-Factor App's rule to store configuration in the
environment. The `dotenv` libraries for Ruby and Node.js made the file
popular, and most languages now have one.

## What a .env file looks like

```sh
# Local development settings
DATABASE_URL=postgres://app:app@localhost:5432/app
PORT=3000
API_KEY="sk_test_123"
```

- One `KEY=value` pair per line. Leaving out spaces around `=` works
  everywhere.
- A line starting with `#` is a comment. Inline comments, quoting and
  multi-line values differ between loaders.
- Some loaders accept `export KEY=value` and `${OTHER_KEY}` references, and
  others don't.
- Every value arrives as a string: `PORT=3000` is `"3000"` in the app.

## How tools load it

| Tool                   | How it loads the file                                                   | Worth knowing                                                                                                |
| ---------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Node.js 20.6 and later | `node --env-file=.env app.js`, or `process.loadEnvFile()` from 20.12    | A variable already in the environment wins. A missing file is an error; `--env-file-if-exists` (22.9) isn't. |
| Node.js, any version   | The `dotenv` package: `import 'dotenv/config'`                          |                                                                                                              |
| Python                 | `python-dotenv`: `from dotenv import load_dotenv`, then `load_dotenv()` | Doesn't replace variables that are already set unless you pass `override=True`.                              |
| Docker Compose         | A `.env` beside `compose.yaml` fills `${VAR}` in the Compose file       | That alone doesn't put the variables inside the container; `env_file:` or `environment:` does.               |
| Vite                   | `.env`, `.env.local`, `.env.[mode]` and `.env.[mode].local`             | Only `VITE_` variables reach browser code, through `import.meta.env`.                                        |
| Next.js                | `.env`, `.env.local`, `.env.development` and `.env.production`          | `NEXT_PUBLIC_` variables are copied into the browser bundle at build time; tests don't load `.env.local`.    |

## Keep it out of Git

- Add `.env` and `.env.*.local` to `.gitignore`, and commit a `.env.example`
  that lists every key with a placeholder value.
- Rotate any secret that was ever committed. Deleting the file in a later
  commit leaves it in the history, and rewriting history doesn't reach clones
  and forks.
- Treat `VITE_` and `NEXT_PUBLIC_` values as public. They ship inside the
  JavaScript every visitor downloads, so never put a secret behind those
  prefixes.

## .env files in production

Hosting platforms generally don't read a `.env` file from your repository. You
set the variables in the platform, and they reach the process environment:
config vars on Heroku, environment variables on Render, Railway, Vercel and
Cloud Run, secrets on Fly.io. Render can add variables in bulk from a `.env`
file, and Railway's raw editor takes a pasted one. Sensitive values belong in
the platform's secret store, not in plain variables.

## .env files on Gregale

- **A deploy that uploads files from disk leaves `.env` and `.env.*` on your
  machine** (no Git repository or remote, or `--source=worktree`) and names
  each file it left out; `.env.example`, `.env.sample` and `.env.template`
  are uploaded. A `.env` file that does ship is scanned, and values shaped
  like credentials are redacted before upload. Run
  `gregale deploy --dry-run --explain-files` to see exactly what ships.
- **Push the values instead.** `gregale env push -f .env --app my-api` sets
  ordinary variables, and `gregale env set --file secrets.env` stores
  credentials as sealed secrets.
- **Gregale reads these files the way dotenv and Docker Compose do:** an
  optional `export ` prefix, `#` comment lines, double-quoted values with
  `\n`, `\"` and `\\` unescaped, and single-quoted values kept literal.
  `env push` skips `KEY=` lines with an empty value and warns.
- **Pull a skeleton for another environment:**
  `gregale env pull --app my-api --env production -o .env.production` adds the
  missing keys as empty assignments. It never returns sealed secret values.

See [environment variables](/docs/env) and [secrets](/docs/secrets) for the
full commands, and
[undo a bad environment variable change](/articles/undo-bad-environment-variable-change)
for recovering from a wrong value.

Related: [getaddrinfo ENOTFOUND](/articles/getaddrinfo-enotfound), the usual
error when a variable a hostname comes from isn't set.

Sources: the Node.js [command-line](https://nodejs.org/api/cli.html#--env-filefile)
and [process](https://nodejs.org/api/process.html#processloadenvfilepath)
documentation, the [python-dotenv README](https://github.com/theskumar/python-dotenv),
Docker's [Compose interpolation](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/)
guide, Vite's [env variables and modes](https://vite.dev/guide/env-and-mode),
Next.js's [environment variables](https://nextjs.org/docs/app/guides/environment-variables)
guide, Render's [environment variables](https://render.com/docs/configure-environment-variables),
Railway's [variables](https://docs.railway.com/guides/variables) and
[The Twelve-Factor App](https://12factor.net/config), checked on 9 December 2026.

To find a missing name before your users do, see [how to fail CI when production is missing a secret](/articles/fail-ci-when-production-secret-is-missing).

If the same value is in several files, [share one secret across your apps](/articles/share-one-secret-across-apps).

After a change, a running app keeps the old values. See [why an app still sees the old environment variable](/articles/app-still-sees-old-environment-variable).
