**On Gregale, one app can answer under a different address for every customer: a subdomain of
yours (`acme.yourapp.com`), or a domain the customer owns (`app.acme.com`).** Both lead to the
same app. Gregale gets and renews the HTTPS certificates, and your code looks at the address
to know whose data to show. There is no fee per domain.

Subdomains for customers need the Pro plan or higher. A customer's own domain works on every
plan.

## Way 1: a subdomain for every customer

Add one domain with a star to the app:

```sh
gregale domain create --app my-saas --domain '*.yourapp.com'
gregale domain verify '*.yourapp.com' --wait --timeout 10m
```

The first command prints two records for your DNS provider. One proves that the domain is
yours, the other sends the visitors to Gregale. When both are in place, every name works,
also the ones of customers who sign up tomorrow. Records that you set yourself, such as
`www`, can still point anywhere.

Then list the names that you really use:

```sh
gregale domain host set '*.yourapp.com' acme globex initech
```

This matters more than it looks. Each new name gets its own certificate on its first visit,
and a star domain can get **40 new ones in 7 days**. Without a list, a bot that tries random
names can use them up. With the list, Gregale answers only for your customers. We tried it on
December 26, 2026, and the answer was "Only these names … get certificates: acme, globex". A
list holds up to 100 names.

## Way 2: the customer's own domain

Your sign-up page can add the domain through the API, with an [API key](/docs/auth#api-keys):

```sh
curl -X POST https://api.gregale.dev/v1/domains \
  -H "Authorization: Bearer $GREGALE_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"domain": "app.acme.com", "app_id": "<your app id>"}'
```

The answer has two records. Show them to the customer:

| Record                                    | What it is for                   |
| ----------------------------------------- | -------------------------------- |
| `_faas-verify.app.acme.com  TXT  <token>` | Proves that the domain is theirs |
| `app.acme.com  CNAME  <target>`           | Sends the visitors to your app   |

Customers get this step wrong all the time, so the status page is the part that saves you
support mail. `GET /v1/domains/app.acme.com/status` tells you which of three things is
missing: the proof, the routing or the certificate. In our test it named the exact record to
add, the time of the next check and the day when the claim ends. Copy that text into your own
settings page.

Tell your customers four things:

- **Keep both records.** Without them the certificate can't be renewed.
- **Turn off the proxy** at Cloudflare for this name (the grey cloud).
- **Use a subdomain** such as `app.acme.com`. The bare `acme.com` can't have this kind of
  record at most providers.
- **Allow Let's Encrypt,** if the domain has a rule about who may issue certificates.

A domain that isn't proven within 7 days is let go. Until then it counts toward a limit:

| Plan  | Waiting per app | Waiting per account |
| ----- | --------------: | ------------------: |
| Free  |               2 |                   5 |
| Hobby |               5 |                  20 |
| Pro   |              20 |                 100 |
| Scale |             100 |                 500 |

Domains that are proven don't count. If somebody else has claimed your customer's domain and
never proved it, the customer can still win it back with one more record.

## Show the right customer's data

Gregale brings every address to the same app. Which customer it belongs to is decided in your
code, and this is where a mistake shows one company the data of another. This is the code we
tested:

```js
function tenantFor(req) {
  const host = (req.headers.host ?? '').toLowerCase().split(':')[0];
  return tenants.get(host);
}

const tenant = tenantFor(req);
if (!tenant) return send(404, { error: 'unknown address' });
const session = sessions.get(sessionIdFrom(req));
if (!session) return send(401, { error: 'sign in' });
if (session.tenantId !== tenant.id) return send(403, { error: 'not a member' });
```

We called it as Ana, who works at Acme:

| Address                           | Signed in as Ana       |
| --------------------------------- | ---------------------- |
| `acme.yourapp.com`                | Her Acme page          |
| `app.acme.com`, Acme's own domain | The same page          |
| `ACME.yourapp.com:443`            | The same page          |
| `globex.yourapp.com`              | `403`, not a member    |
| `nobody.yourapp.com`              | `404`, unknown address |
| `acme.yourapp.com`, not signed in | `401`, sign in         |

Three rules are behind it:

- **Refuse addresses you don't know.** Never fall back to a "first" customer.
- **Compare the customer on every request.** The domain proves who owns the name. It doesn't
  prove who is sitting at the keyboard.
- **Leave `Domain` out of the session cookie.** Then the browser sends the cookie for
  `acme.yourapp.com` only there, and never to `globex.yourapp.com`.

## What others charge and limit

| Host                    | Subdomains with a star                       | How many domains                                   | Price per domain                                |
| ----------------------- | -------------------------------------------- | -------------------------------------------------- | ----------------------------------------------- |
| **Gregale**             | Pro and Scale. 40 new certificates in 7 days | No limit for proven domains                        | None                                            |
| **Vercel**              | Every plan. Vercel must run the DNS for it   | 50 per project on Hobby, about 100,000 on Pro      | None listed                                     |
| **Cloudflare for SaaS** | Yes, in front of a server you host elsewhere | Up to 50,000 on Free, Pro and Business             | 100 included, then $0.10 a month each           |
| **Render**              | Yes                                          | 2 included on Hobby, 15 on Pro, 25 on Scale        | $0.25 a month each past that                    |
| **Railway**             | Yes                                          | 2 per service on Hobby, 20 on Pro, more if you ask | None listed                                     |
| **Fly.io**              | Yes                                          | None listed                                        | 10 included, then $0.10 a month. $1 with a star |

If you already have a big app on another cloud and only need the domains, Cloudflare for SaaS
is made for that.

Checked against each vendor's public documentation on December 26, 2026:
[Vercel](https://vercel.com/docs/platforms/multi-tenant-platforms/limits),
[Cloudflare for SaaS](https://developers.cloudflare.com/cloudflare-for-platforms/cloudflare-for-saas/plans/),
[Render](https://render.com/pricing),
[Railway](https://docs.railway.com/networking/domains/working-with-domains),
[Fly.io](https://fly.io/docs/about/pricing/).

## What we didn't test

We used names that we don't own, so we saw every step up to the DNS records, but no
certificate for a customer's domain. The certificate rules above come from the
[domain documentation](/docs/custom-domains). We ran the customer check on our own computer,
with the addresses set by hand.

## Next steps

- [Custom domains on Gregale](/features/custom-domains), with the limits of each plan
- [Give each client their own copy of the app](/articles/host-client-backends-for-agency), if
  sharing one app is not an option
- [Limit what each customer spends on AI calls](/articles/vercel-ai-gateway-alternatives-customer-spend-limits)
- [Limits and releases for each customer](/solutions/b2b-saas)
- [What each plan includes](/pricing)
