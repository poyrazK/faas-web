**ERR_NAME_NOT_RESOLVED means the browser couldn't turn the site's name into
an IP address.** Either the name has no DNS record, or the lookup failed on
the way: a resolver that doesn't answer, a stale cache, a VPN or filter
blocking the name. If the name fails everywhere, fix the DNS records. If it
fails only on one machine or network, fix the lookup there.

Chrome's error list describes it in one line: "The host name could not be
resolved." When Chrome can run a DNS probe afterwards, it may show a more
specific code instead: [DNS_PROBE_FINISHED_NXDOMAIN](/articles/dns-probe-finished-nxdomain)
when DNS works and the name doesn't exist, DNS_PROBE_FINISHED_NO_INTERNET when
it can't reach DNS at all, and DNS_PROBE_FINISHED_BAD_CONFIG when the local DNS
setup is broken.

## Does it fail everywhere, or just here?

Ask two public resolvers:

```sh
dig +short app.example.com @1.1.1.1
dig +short app.example.com @8.8.8.8
```

- **No answer from either:** the problem is the domain's DNS. Go to the
  server-side causes.
- **They answer, your machine doesn't:** the problem is your machine or
  network. Go to the local causes.

## Server-side causes

1. **No record for the name.** The `www`, `api` or apex record was never
   created, or was created at a DNS provider the domain doesn't use. Check
   `dig NS example.com +short` against where you edited the records.
2. **A CNAME to a missing name.** The record exists, but it points at a target
   that doesn't resolve. `dig app.example.com` shows the chain and where it
   stops.
3. **The domain expired or isn't delegated yet.** `whois` shows the status;
   `dig +trace` shows where the chain breaks.
4. **A record added minutes ago.** Resolvers that looked the name up before
   cache the "doesn't exist" answer for a while, set by the zone's SOA record.

## Local causes

1. **A stale cache.** Clear Chrome's at `chrome://net-internals/#dns`, then
   the operating system's (`sudo dscacheutil -flushcache` on macOS,
   `ipconfig /flushdns` on Windows, `resolvectl flush-caches` on systemd
   Linux).
2. **A VPN, ad blocker or filtering DNS** that refuses the name. Turn it off
   and retry.
3. **Chrome's secure DNS** set to a provider that can't reach the name, or
   that conflicts with a company network. Try turning it off under Settings,
   Privacy and security, Security, "Use secure DNS".
4. **A hosts file entry** for the name. Check `/etc/hosts` or
   `C:\Windows\System32\drivers\etc\hosts`.
5. **Internal names** that only resolve on an office network or VPN.

## Running the app on Gregale

App names under `gregale.app` come from a wildcard record and always resolve,
so ERR_NAME_NOT_RESOLVED on one is a local lookup problem. For a custom domain,
publish the records `gregale domain create` prints: a TXT record at
`_faas-verify.<domain>` and a CNAME to the target it shows (A/AAAA at a zone
apex). `gregale domain doctor` checks what DNS returns and names the record to
change. See [custom domains](/docs/custom-domains).

If the name resolves but the browser then can't connect, the error changes:
[ERR_CONNECTION_REFUSED](/articles/err-connection-refused) or
[ERR_CONNECTION_TIMED_OUT](/articles/err-connection-timed-out). In Node.js,
the same failure is [`getaddrinfo ENOTFOUND`](/articles/getaddrinfo-enotfound); the
[ECONNREFUSED guide](/articles/econnrefused) compares it with the other
connection errors. For other browser errors, see the
[HTTP status codes reference](/articles/http-status-codes#errors-that-arent-status-codes).

Sources: Chromium's [network error list](https://github.com/chromium/chromium/blob/main/net/base/net_error_list.h)
and [DNS probe results](https://github.com/chromium/chromium/blob/main/components/error_page/common/net_error_info.h),
and the [dig manual](https://bind9.readthedocs.io/en/latest/manpages.html),
checked on 8 December 2026.
