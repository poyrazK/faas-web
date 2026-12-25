**Store the value once, in one place, and connect each app to it.** Then a new
key is one change and not one per app. On Gregale (we make it) that place is a
secret group. You create the group, link your apps, and rotate the key with one
command. In our run two apps had the new value as soon as the command finished,
and one more command brought the old value back in both.

```sh
gregale secret-group create stripe-live
printf 'STRIPE_KEY=%s\n' "$STRIPE_KEY" | gregale secret-group set stripe-live --from-stdin
gregale secret-group link stripe-live --app checkout-api
gregale secret-group link stripe-live --app billing-worker
```

Each app reads `process.env.STRIPE_KEY` as before. There is nothing to change in
the code.

## The problem with copies

Four apps use the same Stripe key, so it is stored four times. Then the key has
to change:

- You update three of them. The fourth belongs to a colleague and fails at
  night, when Stripe turns the old key off.
- Nobody knows which apps have the key, so nobody dares to change it.
- After a leak you need to change it in minutes, and you're searching for it
  instead.

With one stored value, the list of linked apps **is** the answer to "who uses
this?":

```sh
gregale secret-group get stripe-live
```

## Change the key everywhere

```sh
printf 'STRIPE_KEY=%s\n' "$NEW_KEY" \
  | gregale secret-group rotate stripe-live --from-stdin --restart
```

An app reads its settings when it starts. Without `--restart` each app gets the
new value the next time it starts, and the command tells you how many are still
running with the old one. With `--restart` it happens now.

The safe order for a key change at a provider is always the same:

1. Create the new key at the provider. Keep the old one working.
2. Rotate the group with `--restart`.
3. Send one real request through each app.
4. Turn the old key off.

If you do step 4 before step 2, everything is down in between.

## Take it back

Typed the wrong key? This restores the value from before, in every linked app:

```sh
gregale secret-group rotate stripe-live --undo STRIPE_KEY --restart
```

Earlier values are kept, encrypted, for 30 days, and at most ten for each key.
`gregale secret-group history stripe-live STRIPE_KEY` shows when it changed, and
never the value.

After a **leak** you don't want the old value to stay. Rotate first, then
destroy the earlier ones:

```sh
gregale secret-group version purge stripe-live STRIPE_KEY
```

## Give one app a different value

If an app has its own `STRIPE_KEY`, that one wins over the group's. This is
useful when one service needs a key with fewer permissions. It's also a trap: if
you rotate the group, that app doesn't change. `secret-group get` points it out.
In our run it said that the app "keeps its own value for STRIPE_KEY".

Before you link a group to an app that already has the key, remove the app's own
copy, or the link does nothing for that key.

## Should every app have the same key?

Often not. If the provider can create several keys, give each app its own with
only the permissions it needs. Then a leak in one app doesn't open the others.

| Share one key                                 | Use a key per app                   |
| --------------------------------------------- | ----------------------------------- |
| The provider gives you only one               | The provider has restricted keys    |
| An email login that all your services use     | A payment key that can send refunds |
| A signing secret that two services must share | A database user with write access   |

Keep live and test values in two groups, such as `stripe-live` and
`stripe-test`. A group has one value for each name, and that keeps you from
mixing them.

## Limits

| Plan  | Groups | Keys in a group |
| ----- | ------ | --------------- |
| Free  | 2      | 8               |
| Hobby | 10     | 25              |
| Pro   | 50     | 50              |
| Scale | 200    | 100             |

A group can be linked to 100 apps. Two groups that are linked to the same app
can't both contain the same name. Gregale refuses the second one, so you never
have to guess which value an app got.

## What we tested

We ran this on production on December 23, 2026, with two small Node.js 24 apps.
Each app reported a fingerprint of the value it had, never the value.

- After `rotate --restart`, both apps had the new fingerprint at our first check.
- After `rotate --undo --restart`, both were back to the first one.
- An app with its own value kept that value.
- The history showed dates and no values.

We didn't time the change on a group with many apps, and we didn't test `purge`.

## How the options compare

| Option                              | Shared between                 | Good to know                                         |
| ----------------------------------- | ------------------------------ | ---------------------------------------------------- |
| Gregale secret group                | Up to 100 apps on Gregale      | Undo and restart are part of the same command        |
| Render environment groups           | Several services on Render     | Can also hold secret files                           |
| Railway shared variables            | Services in the same project   | Each service refers to the shared one                |
| Vercel shared environment variables | Projects in a team             | Same idea for frontend projects                      |
| Infisical, AWS Secrets Manager      | Any app that can sign in to it | Works across hosts; your app or a tool must fetch it |

Checked on December 23, 2026.

**Choose a separate secret manager when** the same key is used on more than one
host, or when an auditor asks who read it. For apps that all run in one place,
the built-in option is less to look after.

## Check it yourself

1. Write down every app that uses your payment key today. Notice how sure you
   are.
2. Create a test group with a made-up value and link two apps.
3. Rotate it with `--restart`, and check that both apps see the change.
4. Undo it.
5. Set the same key on one app and rotate again. Only the other one should
   change.

## Sources

Gregale facts come from the run above and
[the secret group guide](/docs/secret-groups). Others, checked December 23,
2026:
[Render environment variables](https://render.com/docs/configure-environment-variables),
[Railway variables](https://docs.railway.com/guides/variables),
[Vercel shared environment variables](https://vercel.com/docs/environment-variables/shared-environment-variables),
[Infisical secret references](https://infisical.com/docs/documentation/platform/secret-reference).

## Related

- [Secrets and keys on Gregale: change one, undo it, deploy without one](/features/secrets-and-keys)
- [Fail CI when a production secret is missing](/articles/fail-ci-when-production-secret-is-missing)
- [Rotate a secret without a restart](/articles/zero-restart-secret-rotation)
- [Undo a bad environment variable change](/articles/undo-bad-environment-variable-change)
- [Give a reporting tool read-only access](/articles/give-reporting-tool-read-only-access-postgres)
- [Rotate a Postgres password without downtime](/articles/rotate-postgres-password-without-downtime)
