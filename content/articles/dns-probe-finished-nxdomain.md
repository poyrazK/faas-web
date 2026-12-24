**DNS_PROBE_FINISHED_NXDOMAIN means DNS answered that the name doesn't
exist.** The lookup reached a working DNS server, and that server said there
is no record for the name. A typo in the address, a DNS record that was never
created or was deleted, a domain whose nameservers aren't set, or a domain
that expired all give this answer. Check the spelling, then check the records
at the DNS provider that the domain's nameservers point to.

Chrome shows it after a lookup fails. When the name can't be resolved, Chrome
runs a short DNS probe to explain why, and NXDOMAIN is the result that means
"the DNS servers are working fine, so the domain must not exist". If the probe
can't reach DNS at all you get DNS_PROBE_FINISHED_NO_INTERNET instead, and a
broken DNS setup on your machine gives DNS_PROBE_FINISHED_BAD_CONFIG.

**Chrome can also show it for a name that does exist.** On December 24, 2026 we
opened `dnssec-failed.org`, a test domain with broken DNSSEC, in Chrome 159. The
page said NXDOMAIN, while `dig` said `SERVFAIL`. So before you add a record,
check the status with `dig`; [the DNS status table](/articles/err-name-not-resolved#if-its-your-domain)
shows what each one means.

## If the site isn't yours

Check the address for typos, try another network (mobile data), and turn off a
VPN or a filtering DNS service. If the name fails from every network, only the
owner can fix it.

## Common causes

### 1. The record doesn't exist

The most common cause on a new site: the record for `www`, `api` or the bare
domain was never created, was created in a different DNS provider, or was
deleted with an old server. Ask the authoritative servers directly, which
skips every cache:

```sh
dig NS example.com +short              # which servers answer for the zone
dig api.example.com @ns1.provider.com  # ask one of them for the name
```

`status: NXDOMAIN` from the authoritative server is final: add the record
there.

### 2. The records are at the wrong DNS provider

A domain answers from the nameservers set at its registrar. If you edited
records at Cloudflare while the registrar still points at the registrar's own
nameservers (or the other way round), your records are never served. Compare
`dig NS example.com +short` with where you edited them.

### 3. The domain expired or isn't delegated

An expired domain loses its delegation, and a newly registered one may not be
delegated yet. `whois example.com` shows the expiry date and status;
`dig +trace example.com` shows where the delegation chain stops.

### 4. A CNAME points at a name that doesn't exist

`api.example.com CNAME app.host.example` resolves only if `app.host.example`
exists. A typo in the target gives NXDOMAIN for your name, even though your
own record is there. `dig api.example.com` shows the whole chain; the last
name in it is the one that's missing.

### 5. A cached negative answer

Resolvers remember an NXDOMAIN for the time the zone's SOA record sets, often
an hour or less. A record you just added can keep failing on resolvers that
asked before. Query a resolver that hasn't seen it, such as
`dig @1.1.1.1 api.example.com`, and flush your own cache. In Chrome,
`chrome://net-internals/#dns` has a "Clear host cache" button.

## Find the cause

1. `dig api.example.com +short` from your machine.
2. `dig api.example.com @1.1.1.1` and `@8.8.8.8` to rule out your resolver.
3. `dig +trace api.example.com` to see which level answers NXDOMAIN: the TLD
   (domain not delegated), your provider (record missing), or a CNAME target.

## Running the app on Gregale

Every app gets a name under `gregale.app`, which is a wildcard record: any name
under it resolves, so an app's default address never gives NXDOMAIN. A name
for an app that doesn't exist gets a 404 from Gregale instead.

A custom domain needs two records that `gregale domain create` prints: a TXT
record at `_faas-verify.<domain>` and a CNAME to the target it shows (or A/AAAA
records at a zone apex, where a CNAME isn't allowed). NXDOMAIN on a custom
domain means the routing record is missing or sits at a DNS provider the
domain doesn't use. `gregale domain doctor` checks the records and names the
one to fix. See [custom domains](/docs/custom-domains) and
[a domain stuck on pending](/articles/custom-domain-stuck-pending-dns-ssl).

For the same failure without the probe, see
[ERR_NAME_NOT_RESOLVED](/articles/err-name-not-resolved). For other browser
errors, see the [HTTP status codes reference](/articles/http-status-codes#errors-that-arent-status-codes).

Sources: Chromium's [DNS probe results](https://github.com/chromium/chromium/blob/main/components/error_page/common/net_error_info.h)
and [network error list](https://github.com/chromium/chromium/blob/main/net/base/net_error_list.h),
and the [dig manual](https://bind9.readthedocs.io/en/latest/manpages.html),
checked on 8 December 2026.
