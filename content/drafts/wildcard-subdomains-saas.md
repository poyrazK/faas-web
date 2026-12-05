# Set up wildcard subdomains for a multi-tenant SaaS

> **Draft. Not for publication.** The local HTTP tests exercise hostname routing. Deploy the exact starter and verify DNS, TLS and both tenant responses on Gregale before adding a public route. The hosted test needs a disposable DNS suffix we control.

Use one wildcard DNS record and one Gregale app to serve `alpha.sites.example.com` and `beta.sites.example.com`. The app chooses a landing page from the hostname. Gregale issues a separate certificate for each hostname on its first HTTPS connection. A wildcard binding saves you from configuring a new DNS record for every tenant, but it doesn't give you a single wildcard certificate or authenticate your users.

**Check your onboarding rate first.** Wildcard domains are available on Pro and Scale. Gregale can issue certificates to at most **40 new names per wildcard every seven days**; already issued names renew normally. A wildcard certificate allowlist holds up to 100 names. If you expect more than 40 new hostnames in a week, don't treat one wildcard as unlimited onboarding capacity. See [custom domains](/docs/custom-domains#wildcard-host-allowlist).

## Deploy one app with two public demo sites

The starter in `examples/wildcard-subdomains-saas/` is a dependency-free Node app that maps the exact request hostname to two synthetic public landing pages. It returns an app-owned 404 for any unknown host that reaches it. Run `npm test` locally before deploying.

Use a disposable workspace and a **new suffix in a DNS zone you control**. Never reuse a tenant wildcard. You'll need Python 3, Node 22+, the Gregale CLI, and a scoped `GREGALE_TOKEN`. The helper reads it from the environment and never puts it in the receipt or logs. Use the same workspace and credential for the CLI, with the production API at `https://api.gregale.dev`.

Run from the starter directory, stopping if any command fails. Keep the receipt, slug, and suffix together in the same shell:

```sh
export GREGALE_API_URL=https://api.gregale.dev
BASE="demo.example.com" # Replace with an authorized disposable suffix
WILDCARD="*.$BASE"
receipt_dir="$(mktemp -d)"
RECEIPT="$receipt_dir/wildcard-demo.json"
APP="$(python3 identity.py reserve "$BASE" "$RECEIPT")"
```

The reservation accepts only HTTP 201 for its new random slug, records the returned UUID in a private receipt, then checks that the new app is protected by the Gregale API-key gate. It never treats an existing app, a conflict, or a lost response as a reservation. A CLI deploy by name alone may use an existing app. Keep the receipt outside the source tree.

```sh
CHECKED_APP="$(python3 identity.py check-app "$RECEIPT" --private)" &&
  test "$CHECKED_APP" = "$APP" &&
  gregale deploy --preview --name "$APP" --source=worktree
CHECKED_APP="$(python3 identity.py check-app "$RECEIPT" --private)" &&
  test "$CHECKED_APP" = "$APP" &&
  gregale deploy --name "$APP" --source=worktree --wait --timeout 6m
```

If the wait fails, stop and inspect the accepted deployment rather than repeating the deploy by slug. A successful wait is followed by a fresh UUID check before any settings change. Set the suffix, restart the app, and open only this synthetic app for anonymous HTTPS:

```sh
CHECKED_APP="$(python3 identity.py check-app "$RECEIPT" --private --base "$BASE")" &&
  test "$CHECKED_APP" = "$APP" &&
  printf 'TENANT_BASE_DOMAIN=%s\n' "$BASE" |
  gregale env push --app "$APP" --from-stdin --restart
CHECKED_APP="$(python3 identity.py check-app "$RECEIPT" --private)" &&
  test "$CHECKED_APP" = "$APP" &&
  gregale app update "$APP" --no-require-authn
```

## Attach the wildcard and restrict certificate issuance

```sh
CHECKED_APP="$(python3 identity.py check-app "$RECEIPT" --base "$BASE")" &&
  test "$CHECKED_APP" = "$APP" &&
  test "$WILDCARD" = "*.$BASE" &&
  gregale domain create --app "$APP" --domain "$WILDCARD"
CHECKED_DOMAIN="$(python3 identity.py check-domain "$RECEIPT")" &&
  test "$CHECKED_DOMAIN" = "$WILDCARD" &&
  gregale domain host set "$WILDCARD" alpha beta
CHECKED_DOMAIN="$(python3 identity.py check-domain "$RECEIPT")" &&
  test "$CHECKED_DOMAIN" = "$WILDCARD" &&
  gregale domain host get "$WILDCARD"
```

Before pointing DNS at Gregale, confirm the wildcard is bound to the new app and the allowlist contains only `alpha` and `beta`. The `set` command **replaces** the list; it does not append. If the host allowlist cannot be set, stop before publishing DNS rather than leaving a test wildcard open to certificate requests.

Publish the exact ownership TXT and DNS-only wildcard CNAME from the command output. The TXT name is `_faas-verify.<suffix>`; the CNAME name is `*.<suffix>`. If you use Cloudflare DNS, leave proxying off for that CNAME. If your zone uses CAA, verify that it allows Let's Encrypt. Don't add per-tenant DNS records for this test.

```sh
CHECKED_DOMAIN="$(python3 identity.py check-domain "$RECEIPT")" &&
  test "$CHECKED_DOMAIN" = "$WILDCARD" &&
  gregale domain verify "$WILDCARD"
```

Inspect ownership and routing first. Do not use the control-plane result alone as proof that either individual hostname serves the expected page over HTTPS.

## Verify both sites and one never-allowed hostname

```sh
for site in alpha beta; do
  body="$(curl --noproxy '*' --fail --silent --show-error --max-time 20 "https://$site.$BASE/")" || exit 1
  printf '%s\n' "$body" |
    node -e '
      const assert = require("node:assert/strict");
      const body = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
      assert.equal(body.demo, "gregale-wildcard-v1");
      assert.equal(body.site, process.argv[1]);
      console.log(body);
    ' "$site" || exit 1
done
```

For first-time issuance, if ownership and routing are confirmed but TLS isn't ready yet, wait briefly and retry the two verified requests within a bounded window. Keep certificate validation on. Each response must match its own tenant marker even though both hosts go to one deployment.

Now choose a fresh hostname that has never been allowed or issued a certificate:

```sh
UNKNOWN="not-listed-$(node -e 'console.log(require("node:crypto").randomBytes(6).toString("hex"))').$BASE"
dig +short CNAME "$UNKNOWN"
curl --noproxy '*' -v --max-time 20 "https://$UNKNOWN/"
```

The fresh hostname should resolve through the wildcard but fail to establish valid HTTPS, without returning an HTTP response. A DNS error, network timeout or ordinary HTTP 404 does **not** prove the certificate allowlist works. Keep the error evidence and repeat the two allowed HTTPS requests as controls. Make these checks from a direct connection that can reach the edge without a TLS-intercepting proxy. No hostname or certificate has been exercised on the hosted path yet.

## Keep certificate issuance separate from tenant access

The allowlist controls certificates, **not application routing or tenant authorization**. Removing a name does not immediately revoke a certificate the edge already holds; it can continue to serve until the edge's next reload or renewal. Clearing the list allows every name again.

In your SaaS app, bind each configured hostname to a tenant ID and reject unknown hosts. For private requests, independently authenticate the caller and check membership in that specific tenant before reading or writing tenant data. Don't use a wildcard hostname, the `Host` header or a forwarding header as proof of authorization. The starter deliberately serves only public synthetic pages and ignores `X-Forwarded-Host`.

## Clean up

First run `python3 identity.py check-domain "$RECEIPT"`. If the recorded app UUID and wildcard binding both match, remove only the two test DNS records you created. If anything fails the identity check, stop; do not change DNS or detach a different wildcard.

```sh
CHECKED_DOMAIN="$(python3 identity.py check-domain "$RECEIPT")" &&
  test "$CHECKED_DOMAIN" = "$WILDCARD" &&
  gregale domain delete "$WILDCARD" --app "$APP" &&
  CHECKED_APP="$(python3 identity.py check-app "$RECEIPT" --base "$BASE")" &&
  test "$CHECKED_APP" = "$APP" &&
  gregale app delete "$APP"
```

If setup stopped before a domain was attached, confirm that independently and run only the app cleanup after `check-app` succeeds. An empty receipt after an interrupted create is not authority to delete anything. Use the printed slug to inspect what happened rather than inferring ownership from the name.
