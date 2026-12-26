**To change a key without downtime, start new copies of your app with the new value, move the
visitors over, and only then stop the old copies.** On Gregale that is one command. An app
that can read a new value while it runs doesn't even need the new copies.

We changed a key in production on December 26, 2026, and sent requests the whole time:

| How we changed it                   | New value in use                  | Failed requests |
| ----------------------------------- | --------------------------------- | --------------: |
| `--restart`, for any app            | 1.8 seconds after the command     |        0 of 100 |
| `--wait-for-ack`, without a restart | 5.7 seconds after the command     |        0 of 110 |
| While the app was asleep            | On the next request, 1.69 seconds |          0 of 2 |
| Taking the change back              | A few seconds                     |     Not counted |

## Why changing a key goes wrong

An app reads its keys when it starts. If you change a value in a dashboard, a running app
doesn't notice. From there, three things happen often:

- **Every copy restarts at once,** and visitors get errors for some seconds.
- **One copy keeps the old key.** All is well until you delete that key at the provider. Then
  some of your requests fail, and only some.
- **A sleeping app wakes up with the old key,** because it continues from a saved copy of its
  memory.

Gregale handles all three. It replaces copies one after the other. It shows you which copies
still have the old value. And it throws the saved memory away when a key changes, so a sleeping
app starts fresh.

## Change a key

```bash
printf 'PARTNER_KEY=%s\n' "$NEW_KEY" |
  gregale env rotate --app my-api --from-stdin --restart

gregale env list --app my-api
```

`--from-stdin` keeps the value out of your shell history. New copies start with the new value,
the old ones finish the requests they have, and then they stop. The list shows `delivered` when
no copy is waiting any more. Delete the old key at the provider after that, not before.

Nobody can read a value back later. Gregale stores it encrypted and gives it only to the app.

If the new key turns out to be wrong, take it back:

```bash
gregale env rotate --undo PARTNER_KEY --app my-api --restart
```

After a leak you want the opposite. `gregale env version purge PARTNER_KEY --app my-api`
destroys the old values for good.

## Change it without a restart

This helps when a restart is expensive, for example with long connections or a big cache. Two
lines in the Dockerfile say that your app can do it:

```dockerfile
LABEL com.gregale.secret-reload-signal="SIGHUP"
LABEL com.gregale.secret-reload-readiness="required"
```

When a key changes, Gregale writes the new values to a file and sends the signal. Your app
reads the file and reports back. This is the code we ran:

```js
const fs = require('node:fs');
let key = process.env.PARTNER_KEY;

process.on('SIGHUP', async () => {
  const file = process.env.FAAS_SECRETS_SNAPSHOT_FILE;
  const { revision, secrets } = JSON.parse(fs.readFileSync(file, 'utf8'));
  key = secrets.PARTNER_KEY;
  await fetch(process.env.FAAS_SECRETS_RELOAD_ACK_ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      revision,
      generation: process.env.FAAS_SECRETS_RELOAD_GENERATION,
      status: 'applied',
    }),
  });
});

// Tell Gregale that the app is ready for the signal. On your laptop this is skipped.
const ready = process.env.FAAS_SECRETS_RELOAD_READY_FILE;
if (ready) fs.writeFileSync(ready, 'ready\n');
```

Then change the key and wait for the answer:

```bash
printf 'PARTNER_KEY=%s\n' "$NEW_KEY" |
  gregale env rotate --app my-api --from-stdin --wait-for-ack --timeout 1m
```

After 7.2 seconds the command said that all running copies had confirmed the new key. The
process was still the same one. If a copy doesn't answer, or the app has no such code, the
command fails, so a script notices. Gregale believes what your app reports. It can't look
inside your app to see whether an old key is still in a variable.

## Database passwords

With a managed Postgres you don't have to think of a new password:

```bash
gregale postgres bindings list shop-db
gregale postgres bindings rotate BINDING_ID --wait
```

For a short time both logins work, and the list shows `rotation_pending`. Gregale removes the
old login after your app has switched. `--wait` waits for that,
up to five minutes (`--wait-timeout`). The starters `rest-api-postgres` and
`rest-api-postgres-python` already contain the code that changes the connections without a
restart. [Rotate a Postgres password](/articles/rotate-postgres-password-without-downtime) has
our test of this.

## One key for several apps

In a project, set a key once for every service in an environment:

```bash
printf 'STRIPE_KEY=%s\n' "$STRIPE_KEY" |
  gregale environment secrets set shop production --from-stdin
```

An environment can hold up to `Free 8`, `Hobby 25`, `Pro 50`, `Scale 100` keys. See
[how to share one secret across apps](/articles/share-one-secret-across-apps).

## Keys in your code

A new key doesn't help if it sits in the repository again. Gregale looks for live keys when you
deploy, on every plan (in beta). We wrote an invented key in Stripe's format into a file, and
the deploy stopped after three seconds:

```text
Secret-shaped values found in uploaded source
  config.js:1 [stripe_live] sk_liv…PfkP
  hint: The server rejected this submission; nothing was deployed.
```

**Don't rely on it alone.** The same kind of key was not found when the line around it looked
different. Keep reading changes to settings files yourself. And if a real key was in the code,
create a new one at the provider. Whoever has the old commits still has the old key.

## How other platforms compare

| Platform                 | How a running app gets a new value                                                                          |
| ------------------------ | ----------------------------------------------------------------------------------------------------------- |
| **Gregale**              | You choose: new copies one after the other, or the same process reads the new value and confirms it         |
| **Heroku**               | Each change restarts the app and makes a new release                                                        |
| **AWS ECS**              | Values are read when a container starts. After a change you start new tasks                                 |
| **Google Cloud Run**     | Environment variables are read when a copy starts. A secret mounted as a file is read at its latest version |
| **Azure Container Apps** | A Key Vault value is picked up within 30 minutes, and the versions that use it are restarted                |

Checked against each vendor's public documentation on December 26, 2026:
[Heroku](https://devcenter.heroku.com/articles/config-vars),
[Amazon ECS](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/secrets-envvar-secrets-manager.html),
[Cloud Run](https://docs.cloud.google.com/run/docs/configuring/services/secrets),
[Azure](https://learn.microsoft.com/en-us/azure/container-apps/manage-secrets).

## Which one to use

Use `--restart` unless you have a reason not to. It works for every app, and you don't write any
code. Choose the reload when your app holds connections that you don't want to cut. Both are
part of every plan: Free, Hobby ($10 a month), Pro ($30) and Scale ($99).

## Related

- [Secrets and keys on Gregale](/features/secrets-and-keys)
- [All secret commands](/docs/secrets) and [how the reload works](/docs/secrets-reload)
- [Let a coding agent set up an app without seeing the keys](/articles/let-coding-agent-set-up-app-without-seeing-secrets)
- [Fail the build when a production key is missing](/articles/fail-ci-when-production-secret-is-missing)
