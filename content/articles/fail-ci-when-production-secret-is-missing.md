**Keep a list of the secret names your app needs in the repository, and compare
it with what is set in production before a release counts as done.** The list
holds names only, never values. On Gregale (we make it) the command is
`gregale env check`. It exits with 1 when a name is missing, so the CI job turns
red and says which one, instead of a customer finding out.

```json
["DATABASE_URL", "STRIPE_KEY", "SMTP_PASSWORD"]
```

```sh
gregale env check --app my-api --required-file config/required-secrets.json
```

In our test app `API_KEY` was missing. The run printed the name and the next
command, and exited with 1:

```text
API_KEY: missing required secret
```

## Why releases break this way

Somebody adds a payment provider on Tuesday. The code reads `STRIPE_KEY`. It
works on their laptop and in the test environment, where they set it. Nobody
sets it in production. The app starts fine, because the key is only read when a
customer pays. The first failed payment is the alarm.

CI doesn't notice this by itself. In GitHub Actions, for example, a secret that
isn't set is just an empty string, and the job carries on.

There are two places to catch it:

| Where                     | What it catches                    | What it misses                   |
| ------------------------- | ---------------------------------- | -------------------------------- |
| In your app, at startup   | A missing name in any environment  | You only find out when it starts |
| In CI, against production | A missing name before users notice | A value that is set but wrong    |

Use both. The first one is a few lines:

```js
const required = ['DATABASE_URL', 'STRIPE_KEY', 'SMTP_PASSWORD'];
const missing = required.filter((name) => !process.env[name]);
if (missing.length) {
  console.error(`Missing settings: ${missing.join(', ')}`);
  process.exit(1);
}
```

On a platform that checks a new version before sending traffic to it, an app
that stops at startup never replaces the one that works. That makes this small
check worth a lot.

## Add the check to GitHub Actions

Put it after the deployment, not before it. A secret that was set while the app
is asleep stays "pending" until the app starts again, and the check reports that
as a failure too.

```yaml
name: production secrets
on:
  push:
    branches: [main]
  schedule:
    - cron: '0 6 * * *'
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      # Install the gregale CLI here and log in with your CI token.
      - run: gregale env check --app my-api --required-file config/required-secrets.json
```

The token needs the `apps:read` and `secrets:write` permissions. The check
itself only reads names and status. It never shows a value and never restarts
the app. The daily run catches the case where somebody deletes a secret by hand.

For a job that needs details, `gregale --json env check` prints one entry per
name with its status, still without values.

## Fill in what is missing

Have the command write a file with the empty names, fill it in on your own
computer, and upload it:

```sh
gregale env check --app my-api --missing-template missing.env
gregale env push -f missing.env --dry-run
gregale env push -f missing.env
rm missing.env
```

The file can be read only by you (mode 0600). Keep it out of Git, and delete it
when you're done.

## Three things that surprise people

- **A shared secret counts as missing.** If the app gets a key from a
  [secret group](/articles/share-one-secret-across-apps), this check still says
  it isn't there, because it looks at the app's own secrets only. Leave those
  names out of the list.
- **Plain settings count as missing too.** The list is for secrets. A log level
  doesn't belong on it.
- **A wrong value passes.** A test key in production has the right name. Send
  one real request after each release to catch that.

## Keep the list correct

The list is only useful when it matches the code. A simple rule works: the pull
request that adds `process.env.SOMETHING` also adds the name to the list. You
can let CI look for names that are in the code but not on the list:

```sh
grep -rhoE 'process\.env\.[A-Z0-9_]+' src | cut -d. -f3 | sort -u > used.txt
jq -r '.[]' config/required-secrets.json | sort -u > listed.txt
comm -23 used.txt listed.txt
```

It prints the names you forgot. Some, like `PORT`, are supposed to be there, so
read the result and don't fail the build on it.

## What we tested

We ran the check on production on December 23, 2026, against a small app:

- With every name set, it exited with 0.
- With `API_KEY` missing, it exited with 1 and named it.
- A key that came only from a secret group was reported as missing.
- `--required-file` read a list from the repository.
- `--missing-template` wrote a file with mode 0600 and an empty `API_KEY=` line.
- `--json` listed each status without a value.

We ran the commands from a terminal, not from a GitHub workflow.

## How the options compare

| Option                        | Where it looks                 | Good to know                                      |
| ----------------------------- | ------------------------------ | ------------------------------------------------- |
| `gregale env check`           | The secrets set on the app     | Also says whether the app has received them       |
| A check when the app starts   | The running app                | Works on any host; do this in any case            |
| dotenv-linter                 | Your `.env` files              | Finds mistakes in files, not in production        |
| 1Password `op run`, Infisical | A vault that you read at start | One home for all secrets; one more service to run |

Checked on December 23, 2026.

**Choose a vault when** the same secrets are used by laptops, CI and several
hosts. **Choose the startup check alone when** your host already refuses to
switch to a version that doesn't start.

## Check it yourself

1. Write the list for one app.
2. Run the check. Fix what it finds.
3. Remove one harmless secret from a test app and run it again.
4. Check that the exit code is 1: `echo $?`.
5. Put it in CI, and make sure the job turns red for the test app.

## Sources

Gregale facts come from the run above and
[the CI check guide](/docs/secrets-ci-check). Others, checked December 23, 2026:
[GitHub: using secrets in Actions](https://docs.github.com/en/actions/security-for-github-actions/security-guides/using-secrets-in-github-actions),
[dotenv-linter](https://github.com/dotenv-linter/dotenv-linter),
[1Password secret references](https://developer.1password.com/docs/cli/secret-references/).

## Related

- [Share one secret across several apps](/articles/share-one-secret-across-apps)
- [Keep an npm token out of your Docker image](/articles/keep-npm-token-out-of-docker-image)
- [Undo a bad environment variable change](/articles/undo-bad-environment-variable-change)
