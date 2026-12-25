**Cloudflare shows error 1016, "Origin DNS error", when it can't find an IP
address for your origin server.** The record for the name is proxied through
Cloudflare, but what it points at doesn't resolve: a CNAME to a hostname that
doesn't exist, or a missing A record. Copy the record's target from the
Cloudflare dashboard and look it up:

```sh
dig +noall +comments +answer your-target.host.example
```

| What `dig` says                        | What it means                                       | Fix                                                                     |
| -------------------------------------- | --------------------------------------------------- | ----------------------------------------------------------------------- |
| `status: NXDOMAIN`                     | The target doesn't exist: a typo, or it was deleted | [Correct or replace the target](#1-a-cname-to-a-name-that-doesnt-exist) |
| `status: NOERROR`, and no answer lines | The name exists, but it has no address              | The same: the service behind it isn't set up or was removed             |
| An IP address                          | The target is fine                                  | [Look at tunnels, Workers and SaaS domains](#3-cloudflare-tunnel)       |
| `status: SERVFAIL`                     | The target's own DNS is broken                      | Fix it at that domain's DNS provider, often DNSSEC or name servers      |

Look up the record's **target**, not your own domain. With the proxy on, your own
domain always answers with Cloudflare's addresses, so it looks healthy.

A visitor can't fix a 1016, and it doesn't mean that Cloudflare blocked them.
Only the site's owner can. The page usually arrives with HTTP status 530, which
Cloudflare uses when it can't resolve the origin.

## Fix it by cause

### 1. A CNAME to a name that doesn't exist

This is the most common cause. The record's target has a typo, belongs to a
service you closed, or was never created. In the dashboard, open **DNS >
Records** and compare the target with the one your host shows, character for
character. Three mistakes come up often:

- The target includes `https://` or a path. It must be a bare hostname.
- The platform gave you a new target when you recreated the app, and the record
  still has the old one.
- Your domain was added at the end, as in `my-app.host.example.example.com`. In
  some DNS tools, a target without a trailing dot gets the domain appended.

After a migration, look for records that still name the old platform. To list
every CNAME in the zone with its target, use a token that can only read DNS:

```sh
curl -s -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \
  "https://api.cloudflare.com/client/v4/zones/$ZONE_ID/dns_records?type=CNAME&per_page=100" |
  jq -r '.result[] | [.name, .content, .proxied] | @tsv'
```

Delete the records of services you closed. Besides showing a 1016, a forgotten
CNAME to a hosting platform can let someone else claim that name there and serve
their own content on your subdomain.

### 2. No A record with the origin's address

If you run your own server, the name needs an A record with its public IP
address. `curl -4 https://ifconfig.me`, run on the server, prints it.

A name that has no server at all, because a redirect rule or a Worker answers for
it, still needs a proxied record. Cloudflare's documentation uses the
placeholder address `192.0.2.1` for that.

### 3. Cloudflare Tunnel

A tunnel's record is a CNAME to `<UUID>.cfargotunnel.com`. That name isn't a
public address, so `dig` can't confirm it. Compare the UUID with the list, and
check that the tunnel is running:

```sh
cloudflared tunnel list
cloudflared tunnel info TUNNEL_NAME
```

Cloudflare's tunnel documentation says visitors see a 1016 when a tunnel stops,
because its record stays in place. Its error pages give
[1033](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-1xxx-errors/error-1033/)
for a tunnel that isn't connected. Treat both the same way: start `cloudflared`,
and run it as a service so that it comes back after a reboot. If you deleted the
tunnel and made a new one, point the record at the new UUID. The record and the
tunnel must be in the same Cloudflare account.

### 4. A custom domain on someone else's platform

Many hosted products put customers' domains on Cloudflare for SaaS. A 1016 on
such a domain means the product hasn't finished setting it up, or dropped it:

- Ask for verification again in the product's domain settings, and check that
  every record it lists is still in your DNS, including TXT records.
- Supabase, for one, links a 1016 on its custom domains to an expired
  certificate. Its advice is to verify the DNS records again, then remove and
  add the domain if that doesn't help.

If it's your own product, check three things in the Cloudflare dashboard: the
custom hostname's status is **Active**, the fallback origin is set and has its
own proxied record, and the customer's domain isn't also a separate zone that
takes priority over a wildcard hostname.

### 5. Load balancers, Spectrum and Workers

- **Load Balancer:** every hostname in the default, region and fallback pools has
  to resolve. Put an IP address in the fallback pool, so it works even when a
  hostname doesn't.
- **Spectrum:** an app with a CNAME origin needs that CNAME to exist in
  Cloudflare's DNS first.
- **Workers:** a `fetch()` to a hostname in the Worker's own partial (CNAME) zone
  fails when Cloudflare's DNS has no record for it. Add a DNS-only record with
  the same name.

## Check that it's fixed

Changes to a proxied record apply within minutes, because visitors already reach
Cloudflare's addresses and only the target changed. If you corrected the target
at another DNS provider, wait for the old record's TTL to run out. Then test:

```sh
curl -sI https://example.com | head -1
```

A new error means progress. [522](/articles/cloudflare-error-522) or
[521](/articles/cloudflare-error-521) says that Cloudflare now has an address, and
the server there doesn't accept the connection.

## 1016 compared with nearby errors

| Error                                                                | What failed                                                     |
| -------------------------------------------------------------------- | --------------------------------------------------------------- |
| **1016**                                                             | Cloudflare couldn't turn the record's target into an IP address |
| **1033**                                                             | The record points at a tunnel that isn't connected              |
| **[521](/articles/cloudflare-error-521)**                            | The address was found, and the server refused the connection    |
| **[522](/articles/cloudflare-error-522)**                            | The address was found, and nothing answered in time             |
| **[NXDOMAIN](/articles/dns-probe-finished-nxdomain)** in the browser | Your own domain doesn't resolve, so nobody reaches Cloudflare   |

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

For every status code, see the [HTTP status codes reference](/articles/http-status-codes).

Sources: Cloudflare's pages on [error 1016](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-1xxx-errors/error-1016/),
[error 1033](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-1xxx-errors/error-1033/)
and [error 530](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-5xx-errors/error-530/),
its guides to [tunnel DNS records](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/routing-to-tunnel/dns/),
[redirecting a domain](https://developers.cloudflare.com/fundamentals/manage-domains/redirect-domain/)
and [custom hostnames](https://developers.cloudflare.com/cloudflare-for-platforms/cloudflare-for-saas/start/getting-started/),
[Supabase's note](https://supabase.com/kb/troubleshooting/cloudflare-origin-error-1016-on-custom-domain)
and the [dig manual](https://bind9.readthedocs.io/en/latest/manpages.html),
checked on 25 December 2026.
