# How to offer custom domains in a multi-tenant SaaS

Attach both customer hostnames to the same Gregale app. Gregale verifies the
DNS records and serves HTTPS. Your app maps the incoming hostname to a
workspace and checks that the signed-in user belongs there. DNS proves
control of a hostname, not membership in a workspace.

This example uses ordinary [app custom domains](custom-domains.md), not the
tenant-surface management API. It shows two synthetic workspaces in one
application, not separate databases or compute instances.

## 1. Deploy one app with two hostname mappings

[Download the runnable starter](/examples/saas-custom-domains.zip). Extract it
and run `npm test` with Node 22 or newer. It tests that each hostname selects
the right workspace and a session for either workspace is denied by the other.

Pick two **unused subdomains in a test DNS zone you control**. Set
`TENANT_A_HOST` and `TENANT_B_HOST` to the two exact names, without
`https://`. The app refuses unknown hosts on its workspace routes. It does
not use a client-supplied forwarded hostname to select a workspace.

From the extracted folder, reserve a disposable app. Replace the hostname
placeholders before running:

```sh
APP=saas-domain-demo
export TENANT_A_HOST=studio-a.example.com TENANT_B_HOST=studio-b.example.com
export TENANT_A_KEY="$(openssl rand -hex 32)"
export TENANT_B_KEY="$(openssl rand -hex 32)"
SESSION_SIGNING_KEY="$(openssl rand -hex 32)"

gregale deploy --name "$APP" --create-only --require-authn
printf 'TENANT_A_HOST=%s\nTENANT_B_HOST=%s\nTENANT_A_KEY=%s\nTENANT_B_KEY=%s\nSESSION_SIGNING_KEY=%s\n' \
  "$TENANT_A_HOST" "$TENANT_B_HOST" "$TENANT_A_KEY" "$TENANT_B_KEY" "$SESSION_SIGNING_KEY" |
  gregale env set --app "$APP" --from-stdin
gregale deploy --name "$APP" --require-authn --wait
```

The test keys and signing key are disposable, not shared passwords. Don't
commit them or put them in client-side code. Use your identity provider and
a workspace membership check in a real SaaS.

## 2. Verify DNS for both customer domains

```sh
gregale domain create --app "$APP" --domain "$TENANT_A_HOST"
gregale domain create --app "$APP" --domain "$TENANT_B_HOST"
```

Have the owner of each name publish the exact records Gregale returns. The
ownership TXT proves the customer controls the name, and the routing CNAME
points it to Gregale. Use DNS-only records if your DNS host offers a proxy
setting. If ownership or routing is pending, inspect the recorded result
with `gregale domain get` before retrying.

```sh
gregale domain verify "$TENANT_A_HOST" --wait --timeout 10m
gregale domain verify "$TENANT_B_HOST" --wait --timeout 10m
```

Both names must be ready for HTTPS. Do not replace active customer DNS
records for this example.

## 3. Verify routing and authorization separately

On the **disposable app only**, allow traffic to reach the app's own session
check. The app still requires a valid workspace session before returning a
marker. Use no private data.

```sh
gregale app update "$APP" --no-require-authn
unset GREGALE_SMOKE_TOKEN
python3 smoke.py "https://$TENANT_A_HOST" "https://$TENANT_B_HOST"
```

The script uses normal HTTPS certificate validation. It signs in separately
to A and B, checks both workspace markers, then deliberately sends each
session cookie to the other hostname. Both replays must return HTTP 401.
An HTTP 200 from a health endpoint is not proof of domain routing or tenant
isolation.

The cookie is host-only and has no `Domain` attribute; the application also
signs the workspace into the session and checks it on every request. Treat
this sample as an authorization fixture. It does not provide production
accounts, session revocation, tenant data storage, or onboarding automation.

## Clean up

Remove both test bindings from Gregale, remove only the TXT and routing
records created for this test, and delete the disposable app. Never remove
another customer's records when offboarding a domain.
