**Cloudflare shows error 1016, "Origin DNS error", when it can't find an IP
address for your origin server.** The record for the name is proxied through
Cloudflare, but what it points at doesn't resolve: a CNAME to a hostname that
doesn't exist, or a missing A record. Fix the record so its target resolves,
or point the name at a host that exists.

A 1016 is about your DNS records at Cloudflare, so a visitor can't fix it;
only the site's owner can.

## Common causes

Cloudflare's error page lists these:

1. **A CNAME to an unresolvable domain.** The record's target has a typo,
   belongs to a service you closed, or was never created. A common case:
   the platform you deployed to gave you a target, and the record names
   something slightly different.
2. **No A record with an origin IP** for the name Cloudflare is proxying.
3. **Load Balancer pools** whose origin hostnames don't resolve, in the
   default, region or fallback pools.
4. **A Worker subrequest** to a hostname in the Worker's own partial (CNAME)
   zone that has no DNS record.
5. **Cloudflare for SaaS:** the custom hostname isn't validated yet, the
   fallback origin isn't set, or there's no DNS record for the hostname in
   the SaaS zone.

## Find the cause

With the proxy on, a lookup of your own name returns Cloudflare's addresses,
so look up the record's target instead. In the Cloudflare dashboard, open DNS,
Records, copy the target exactly, and resolve it:

```sh
dig +short your-target.host.example
```

If `dig` returns nothing for it, that's the 1016: the target needs to
exist, or the record needs a target that does. A target on a platform you
stopped using is a common leftover after a migration.

## Running the app on Gregale

Gregale needs a custom domain to point straight at it. `gregale domain create`
prints the records: a TXT record at `_faas-verify.<domain>` and a CNAME to the
target it shows (A/AAAA at a zone apex). At Cloudflare, add the CNAME with the
proxy **off (DNS only)**. With the proxy on, Cloudflare answers for the name
and Gregale can't obtain a certificate for it.

With the record set to DNS only, Cloudflare doesn't proxy the name, so a 1016
can't happen on it. If you see one on a domain meant for Gregale:

1. Turn the record's proxy off.
2. Check the CNAME target matches the one `gregale domain create` printed,
   character for character.
3. Run `gregale domain doctor` for the domain, which checks DNS, the
   certificate and the route.

See [custom domains](/docs/custom-domains) and
[a domain stuck on pending](/articles/custom-domain-stuck-pending-dns-ssl).

Related Cloudflare errors: [520](/articles/cloudflare-error-520),
[521](/articles/cloudflare-error-521) and [522](/articles/cloudflare-error-522).
For the same failure without Cloudflare in front, see
[DNS_PROBE_FINISHED_NXDOMAIN](/articles/dns-probe-finished-nxdomain). For
every status code, see the [HTTP status codes reference](/articles/http-status-codes).

Sources: Cloudflare's [error 1016 page](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-1xxx-errors/error-1016/)
and the [dig manual](https://bind9.readthedocs.io/en/latest/manpages.html),
checked on 8 December 2026.
