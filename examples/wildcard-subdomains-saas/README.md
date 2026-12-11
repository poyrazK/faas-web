# Wildcard subdomains for a SaaS app

One Node server serves two synthetic public landing pages, selected by the exact request hostname. No tenant data, credentials, databases, or dependencies are included.

## Run locally

With Node 22 or later:

```sh
npm test
PYTHONDONTWRITEBYTECODE=1 python3 -m unittest
TENANT_BASE_DOMAIN=sites.example.test npm start
```

In another terminal, verify both pages on the same listener without modifying DNS or `/etc/hosts`:

```sh
curl -fsS -H 'Host: alpha.sites.example.test' http://127.0.0.1:3000/
curl -fsS -H 'Host: beta.sites.example.test' http://127.0.0.1:3000/
curl -sS -i -H 'Host: unlisted.sites.example.test' http://127.0.0.1:3000/
```

Expect exact `site` values `alpha` and `beta`, the same `demo` marker, and an app-owned HTTP 404 for the third request. These HTTP tests exercise application routing only. They don't test wildcard DNS, TLS, or the Gregale edge.

## Hosted test inputs

Use a throwaway suffix delegated to a DNS zone you control (for example `demo.your-domain.tld`), a new test app reserved with `identity.py`, and a Pro or Scale workspace. Substitute the lowercase suffix without `*.` in `TENANT_BASE_DOMAIN`. Never use an existing wildcard with this demo: the host allowlist command replaces its whole list.

The helper accepts only a new HTTP 201 response with its generated slug and a UUID, saves no credentials, and checks the app and bound wildcard before any cleanup. Keep the receipt outside the starter directory.

Use normal HTTPS with the hostname in the URL. A Host override on a platform URL does not send the intended hostname during the TLS handshake. Do not bypass certificate verification. Consult the companion draft guide for wildcard registration, HTTPS checks and cleanup.

## Before adapting this to a SaaS product

The hostname selects a public landing page, not an authenticated tenant session. Check authenticated membership in the specific tenant on every private operation, scope database queries to its tenant ID, and plan cookie and cache boundaries before introducing authenticated routes. This fixture deliberately does not implement those features.
