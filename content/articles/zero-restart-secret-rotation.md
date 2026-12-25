**To change a secret without downtime, start new instances with the new value,
move traffic to them, and only then stop the old ones.** On Gregale (we run it)
that is `gregale env rotate … --restart`. In our production test 90 of 90
requests succeeded while a key changed, and the new value was in use 2.5
seconds after the command. Sleeping apps are covered too: a changed secret
makes the saved copy of the app's memory invalid, so it can't wake up with the
old key. Gregale also refuses a deploy that has a live key in its files.

## Why changing a secret goes wrong

A running process read its environment when it started. Changing the value in a
dashboard does nothing for that process until it restarts. Three things can go
wrong from there:

- **All instances restart at once,** and visitors get errors for a few seconds.
- **One instance keeps the old key.** It works until you revoke the key, and
  then a part of your requests fails.
- **A sleeping app wakes from a saved copy of its memory,** with the old key
  still in it.

## Change it with a rolling restart

```bash
gregale env set --app my-api STRIPE_SECRET_KEY="$STRIPE_SECRET_KEY"
gregale env rotate --app my-api DATABASE_URL="$NEW_DATABASE_URL" --restart
gregale env list --app my-api
gregale env unset --app my-api STRIPE_SECRET_KEY
```

`--restart` starts new instances with the new value, sends traffic to them,
lets the old ones finish their requests and then stops them. Nobody can read a
secret back: Gregale stores it encrypted and hands it to the app when it
wakes.

- **Sleeping apps.** Changing a secret makes the saved memory invalid. The next
  request starts the app fresh, with the new value.
- **Proof.** `gregale env list` shows each key as `pending`, `delivered` or
  `failed`, so you can see when no instance is waiting for the new value.
- **Order.** Keep the old key valid at the provider until the list says
  `delivered`. Then revoke it.

For multi-service apps, project environment secrets (`gregale environment secrets set shop production`) share credentials across every service in the environment (up to `Free 8`, `Hobby 25`, `Pro 50`, `Scale 100` per environment) without repeating per-app edits.

## Zero-restart hot reload and startup readiness

Applications that can swap database pools or API clients inside a live process can opt in with an OCI image label:

```dockerfile
LABEL com.gregale.secret-reload-signal="SIGHUP"
LABEL com.gregale.secret-reload-readiness="required"
```

1. On start, after registering its signal handler (`SIGHUP`, `SIGUSR1`, or `SIGUSR2`, distinct from `STOPSIGNAL`), the app writes `ready\n` to `FAAS_SECRETS_RELOAD_READY_FILE` so signals never arrive before handlers are installed.
2. When a secret changes, guest-init (polling every 10 seconds) writes an atomic mode-`0400` snapshot `{revision,secrets}` on `/tmp` tmpfs (`FAAS_SECRETS_SNAPSHOT_FILE`) and signals the workload.
3. After updating its internal pools/clients, the app can POST its self-attestation (`revision`, `status: "applied"`, and `FAAS_SECRETS_RELOAD_GENERATION`) to `FAAS_SECRETS_RELOAD_ACK_ENDPOINT`.

Process generations isolate restarts inside the VM so an exiting process's late acknowledgement can never overwrite a new process's status.

## Verify rotation and revocation from CI or incident scripts

```bash
gregale env rotate --app my-api DATABASE_URL="$NEW_DATABASE_URL" --wait-for-ack
gregale env unset --app my-api COMPROMISED_KEY --wait-for-ack --timeout 2m
```

- `gregale env rotate --wait-for-ack` polls the complete roster of authorized active runtimes until every reload-enabled target acknowledges the current revision, failing fast with a non-zero exit if any target lacks reload support or reports failure.
- `gregale env unset --wait-for-ack --timeout 2m` records a durable, value-free revocation record (queryable at `GET /v1/apps/{slug}/secret-revocations/{id}`) containing the exact target roster, status codes, and timestamps—and exits non-zero if any runtime times out or cannot live-reload.

## Managed Postgres: the old login stays valid until the refresh completes

Database credentials follow the same rules, with one addition: during a rotation both logins work.

```bash
gregale postgres bindings list orders
gregale postgres bindings rotate BINDING_ID --wait
```

- Rotation creates the next database login and replaces the sealed app secret, which invalidates existing snapshots.
- The previous login stays valid until Gregale confirms the rolling runtime refresh; then it is revoked with retry-safe cleanup. The binding reports `rotation_pending` while both logins exist, and `--wait` polls until that clears, for up to five minutes (`--wait-timeout`). An app with no live deployment or running instances has its old login queued for cleanup right away.
- A retried rotation reuses its generation, and recovery queues the refresh even if the original request failed or the worker restarted.
- To switch pools inside a running process, start from the `rest-api-postgres` or `rest-api-postgres-python` starter (`gregale init --template rest-api-postgres`). Both ship a `SecretReloadCoordinator` and set the SIGHUP reload label: on a new secret revision it builds a fresh pool, validates it with a real connection, publishes it, retires older pools once their last lease is released, and acknowledges the revision only after every consumer succeeds. New acquisitions fail closed during the switch; queries that already hold a connection finish.

See [Managed PostgreSQL](/docs/postgres) for the binding commands.

## Keep secrets out of the code you deploy

A rotated key doesn't help if the new one is in the repository too. Gregale
looks for credentials twice (in beta, on every plan, with nothing to set up):

1. **When you upload.** Source that contains something shaped like a live key
   is refused before the build.
2. **When the image is built.** The files in the image are scanned for live
   Stripe keys, GitHub tokens, AWS access keys, OpenAI, Anthropic and Google
   API keys, and private keys. A match fails the deploy.

We tried it on December 22, 2026 with an invented key in Stripe's live format,
written into `config.js`. The deploy stopped after three seconds:

```text
Secret-shaped values found in uploaded source
  config.js:1 [stripe_live] sk_liv…D1AF
  hint: The server rejected this submission; nothing was deployed.
```

The message shows the file, the line and a shortened value, never the whole
key. If the key was real, removing it from the code isn't enough. Anyone with
the repository's history still has it, so create a new one at the provider and
revoke the old one.

`gregale deployment DEPLOYMENT_ID --show-secret-scan` lists what the image scan
found. The scan knows common formats. It won't notice a database password in
plain words, so keep reviewing changes that touch configuration.

## Verified on Gregale, December 22, 2026

We rotated a value in a running app while sending it a request about once a
second:

```sh
printf 'PARTNER_KEY=%s\n' "$NEW_KEY" |
  gregale env rotate --app my-api --from-stdin --restart
```

| Check                                            | Result                        |
| ------------------------------------------------ | ----------------------------- |
| First answer from an instance with the new value | 2.5 seconds after the command |
| Restart finished                                 | 4 seconds                     |
| Failed requests                                  | 0 of 90                       |

If the new value turns out to be wrong,
`gregale env rotate --undo PARTNER_KEY --app my-api --restart` puts the last one
back. After a leak, do the opposite and destroy the old values with
`gregale env version purge PARTNER_KEY --app my-api`.

## How other platforms compare

| Platform                  | Getting a rotated secret into running instances                                                                                                                                                      |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Gregale**               | Every secret change invalidates memory snapshots; `--restart` drains and replaces instances, and apps that declare a reload signal take the new value in place and acknowledge it (`--wait-for-ack`) |
| **Heroku**                | Setting or removing a config var restarts the app and creates a new release                                                                                                                          |
| **AWS ECS**               | Secrets Manager values injected as environment variables are read when the container starts; a rotated value needs a new task or a forced new deployment                                             |
| **Google Cloud Run**      | Secrets in environment variables are resolved at instance startup, so Google recommends pinning a version; a secret mounted as a volume is read at its latest version, which suits rotation          |
| **Azure Container Apps**  | A Key Vault reference picks up a newer version within 30 minutes and restarts active revisions that use it in an environment variable; other secret changes need a new revision or a restart         |
| **HashiCorp Vault Agent** | Re-renders a template when the secret changes and can run a command when the output changes, for example to signal the app to reload                                                                 |

Checked against each vendor's public documentation on December 6, 2026:
[Heroku config vars](https://devcenter.heroku.com/articles/config-vars),
[Amazon ECS: Secrets Manager environment variables](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/secrets-envvar-secrets-manager.html),
[Cloud Run secrets](https://cloud.google.com/run/docs/configuring/services/secrets),
[Azure Container Apps secrets](https://learn.microsoft.com/en-us/azure/container-apps/manage-secrets),
[Vault Agent templates](https://developer.hashicorp.com/vault/docs/agent-and-proxy/agent/template).

## What to expect and when to use `--restart`

- **Self-attestation vs memory inspection:** Application acknowledgements reflect trusted app self-reporting; removing a key from the projected file cannot purge credentials your app forgot to drop from heap variables.
- **No handler? Use `--restart`:** Images without `com.gregale.secret-reload-signal` cannot live-reload and fail `--wait-for-ack` intentionally rather than silently succeeding; use `--restart` for apps that read `process.env` only once at boot.

See [Manage secrets](/docs/secrets), [Set environment variables](/docs/env), [How scaling to zero works](/docs/scale-to-zero), and [Security](/docs/security).

If several apps use the same key, [share one secret and change it once](/articles/share-one-secret-across-apps).

For a database login, see [how to rotate a Postgres password without downtime](/articles/rotate-postgres-password-without-downtime).

For a short overview with a test under traffic, see [secrets and keys on Gregale](/features/secrets-and-keys).
