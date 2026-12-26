**A SaaS app on Gregale can give every customer their own address: a
subdomain under one wildcard domain (`acme.yourapp.com`), or a domain the
customer owns (`app.acme.com`).** Both point at the same app, and Gregale
issues and renews each hostname's HTTPS certificate on its own. Your app
reads the hostname and picks the tenant. Wildcard domains are on Pro ($30 a
month) and Scale. Exact custom domains are on every plan, and Gregale has no
per-domain or per-certificate fee. This page covers both patterns, adding
customer domains through the API, keeping tenants apart, and what Vercel for
Platforms, Cloudflare for SaaS, Render, Railway and Fly.io charge and limit.

## Pattern 1: a subdomain for every customer

Add one wildcard domain to the app:

```sh
gregale domain create --app my-saas --domain '*.yourapp.com'
gregale domain verify '*.yourapp.com' --wait --timeout 10m
```

Publish the two records the command prints: a TXT record at
`_faas-verify.yourapp.com` that proves you own the domain, and a wildcard
CNAME (`*.yourapp.com`) that sends traffic to Gregale. Gregale checks the
wildcard CNAME through `gregale-wildcard-check.yourapp.com`, which only the
wildcard answers, so explicit records such as `www` can still point
anywhere.

Each subdomain gets its own certificate on its first HTTPS connection. At
most **40 new subdomains per wildcard** get a certificate in any 7 days;
subdomains that already have one keep it and renew normally. Because anyone
can connect with a random name under your wildcard, and each name uses one
of those 40, list the names you actually serve:

```sh
gregale domain host set '*.yourapp.com' acme globex initech
gregale domain host get '*.yourapp.com'
```

The edge then refuses a certificate for any other name. A list holds up to
100 names; `gregale domain host clear` removes it. Routing doesn't change:
an unlisted name just can't complete an HTTPS handshake.

Once the wildcard verifies, names under it belong to your account. Another
account can't add `acme.yourapp.com` or `*.eu.yourapp.com` while you hold
`*.yourapp.com`; it gets `409`.

## Pattern 2: the customer's own domain

For `app.acme.com`, add an exact custom domain per customer. Your onboarding
flow can do it through the API with an [API key](/docs/auth#api-keys):

```sh
curl -X POST https://api.gregale.dev/v1/domains \
  -H "Authorization: Bearer $GREGALE_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"domain": "app.acme.com", "app_id": "<your app id>"}'
```

The response lists `dns_records` to show the customer:

| Record                                    | Purpose                               |
| ----------------------------------------- | ------------------------------------- |
| `_faas-verify.app.acme.com  TXT  <token>` | Proves the customer controls the name |
| `app.acme.com  CNAME  <target>`           | Sends the traffic to Gregale          |

`GET /v1/domains/app.acme.com/status` (or `gregale domain verify`) reports
ownership, routing and HTTPS separately, with an overall status of
`awaiting_ownership`, `fix_routing`, `preparing_https` or `ready`, and a
`checks` list that says which record to change. Gregale also re-checks on
its own. Once both records are in place, the certificate is issued on the
first HTTPS connection, usually within a minute, and renewed before it
expires.

Tell customers:

- **Keep both records.** Removing the CNAME stops renewal; two failed
  routing checks in a row mark the domain `dns_drifted`.
- **Use DNS only.** If a proxy such as an orange-clouded Cloudflare record
  answers for the name, Gregale can't get a certificate.
- **Allow Let's Encrypt.** If the zone publishes CAA records, they must
  allow `letsencrypt.org`.
- **Use a subdomain.** A zone apex (`acme.com`) can't hold a CNAME, and
  Gregale lists A/AAAA records for it only when it publishes edge addresses.

A domain that isn't verified within 7 days is released. Unverified domains
also count toward a pending limit (verified ones don't):

| Plan  | Pending per app | Pending per account |
| ----- | --------------: | ------------------: |
| Free  |               2 |                   5 |
| Hobby |               5 |                  20 |
| Pro   |              20 |                 100 |
| Scale |             100 |                 500 |

If another account added the customer's domain but never verified it, the
create call returns `409` with a TXT record to publish. Once it's published,
adding the domain again moves the claim to your app. A verified domain
can't be taken this way.

## Pick the tenant from the hostname

Gregale routes every hostname to the same app; deciding which customer a
request belongs to is your app's job:

```js
const tenant = await db.tenants.findByHost(req.headers.host);
if (!tenant) return res.status(404).end();
if (!req.session || req.session.tenantId !== tenant.id) return res.status(401).end();
```

- **Refuse unknown hosts** instead of falling back to a default tenant.
- **Make cookies host-only.** Leave out the cookie's `Domain` attribute, so
  a session for `acme.yourapp.com` is never sent to `globex.yourapp.com`.
- **Check membership on every request.** DNS proves who controls a
  hostname, not who belongs to a workspace. Bind the session to the tenant
  and compare it each time.

## How other platforms compare

Checked on each host's own pages on December 9, 2026:

| Platform            | Wildcard domains                                                  | Domain limit                                                      | Per-domain cost                                                 |
| ------------------- | ----------------------------------------------------------------- | ----------------------------------------------------------------- | --------------------------------------------------------------- |
| Gregale             | Pro and Scale; certificate per subdomain, 40 new a week           | Only unverified domains are limited (table above)                 | None                                                            |
| Vercel              | Every plan; Vercel must answer the DNS challenge for the wildcard | 50 per project on Hobby; Pro soft limit of 100,000 per project    | None listed                                                     |
| Cloudflare for SaaS | Custom hostnames in front of your origin                          | Up to 50,000 hostnames on Free, Pro and Business                  | 100 hostnames included, then $0.10 per hostname a month         |
| Render              | Yes; the root domain must also point to Render                    | 2 included on Hobby, 15 on Pro, 25 on Scale, per workspace        | $0.25 a month per domain past the included amount               |
| Railway             | Yes                                                               | 2 per service on Hobby, 20 per service on Pro (raised on request) | None listed                                                     |
| Fly.io              | Yes                                                               | Not listed                                                        | First 10 certificates free, then $0.10 a month; $1 per wildcard |

Cloudflare for SaaS sits in front of an origin you host somewhere else, so
it adds a second provider. On Railway, a service tops out at 20 domains
unless support raises it; on Render, each domain past the plan's allowance
costs $0.25 a month.

## Limits

- Wildcard domains need Pro or Scale; exact custom domains work on every
  plan.
- A wildcard issues at most 40 new subdomain certificates in any 7 days.
  For fast onboarding of many subdomains, plan around it or use the host
  allowlist so random names don't use the budget.
- A custom domain can be attached once the app has a live deployment. For atomic multi-tenant customer onboarding bundles, reconciliation plans, and single-transaction offboarding receipts, see [Multi-tenant SaaS customer lifecycle](/articles/multi-tenant-saas-customer-onboarding-and-offboarding).

## Sources

Gregale facts come from the [domains docs](/docs/custom-domains), the
`gregale domain` CLI help in rc.398, the domains API
(`POST /v1/domains`, `GET /v1/domains/{domain}/status`) and the pending
domain limits in Gregale's plan limits. Other platforms, checked December 9,
2026:
[Vercel multi-tenant limits](https://vercel.com/docs/platforms/multi-tenant-platforms/limits),
[Cloudflare for SaaS plans](https://developers.cloudflare.com/cloudflare-for-platforms/cloudflare-for-saas/plans/),
[Render custom domains](https://render.com/docs/custom-domains),
[Railway domains](https://docs.railway.com/networking/domains/working-with-domains),
[Fly.io pricing](https://fly.io/docs/about/pricing/).

For the two DNS records and the limits by plan, see [custom domains on Gregale](/features/custom-domains).

If each customer should have their own copy of the app, see [how to host small backends for many clients](/articles/host-client-backends-for-agency).

For limits and releases for each customer, see [Gregale for B2B SaaS](/solutions/b2b-saas).
