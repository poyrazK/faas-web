**ERR_NAME_NOT_RESOLVED means your browser asked for the site's IP address and
didn't get one.** If other sites load, check the spelling, then try the same
address on your phone with Wi-Fi off. If it opens there, the problem is your
computer or network: clear the DNS cache or switch to another DNS server. If
it fails everywhere, the domain's DNS records are missing or broken, and only
its owner can fix them.

Chrome often shows a more exact code on the page, such as
`DNS_PROBE_FINISHED_NXDOMAIN`, while its developer tools and logs say
`net::ERR_NAME_NOT_RESOLVED`. They are the same failure.

## Fix it on your computer or phone

Reload the page after each step.

1. **Check the address.** Look for a typo, a missing dot, or a `www` that the
   site doesn't use.
2. **Restart the browser and the router.** Unplug the router for 30 seconds.
   Most routers also answer DNS questions, and that part can hang while Wi-Fi
   still looks fine.
3. **Turn off the VPN, ad blocker and security filter.** Many of them block a
   site by refusing to give its address.
4. **Clear the DNS caches.** First Chrome's: open `chrome://net-internals/#dns`
   and click "Clear host cache". Then the system's:
   - **Windows:** `ipconfig /flushdns`
   - **macOS:** `sudo dscacheutil -flushcache`, then
     `sudo killall -HUP mDNSResponder`
   - **Linux with systemd-resolved:** `sudo resolvectl flush-caches`
   - **iPhone and Android:** restart the phone.
5. **Use another DNS server.** Enter `1.1.1.1` and `1.0.0.1` (Cloudflare) or
   `8.8.8.8` and `8.8.4.4` (Google):
   - **Windows 11:** Settings > Network & internet > your adapter > DNS server
     assignment > Edit.
   - **macOS:** System Settings > Network > your network > Details > DNS.
   - **iPhone:** Settings > Wi-Fi > the (i) next to the network > Configure DNS >
     Manual.
   - **Android:** Settings > Network & internet > Private DNS. It takes a name
     instead of a number: `one.one.one.one` or `dns.google`.
6. **Check Chrome's secure DNS.** Under Settings > Privacy and security >
   Security, "Use secure DNS" can send lookups to a provider you picked long
   ago. If that provider can't be reached, Chrome doesn't fall back to your
   system's DNS. Set it back to the default, or turn it off to test.
7. **Look in the hosts file** for the name: `/etc/hosts` on macOS and Linux,
   `C:\Windows\System32\drivers\etc\hosts` on Windows.

A work name such as `wiki.corp` resolves only on the office network or its VPN.
There, do the opposite of step 3: turn the VPN on.

## If it's your domain

Ask two public resolvers, and read the `status` line rather than only the
answer:

```sh
dig app.example.com @1.1.1.1
dig app.example.com @8.8.8.8
```

| `status`   | Answer       | What it means                                      | Go to                                                                                |
| ---------- | ------------ | -------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `NXDOMAIN` | none         | The name doesn't exist in DNS                      | [1](#1-the-record-is-missing), [2](#2-the-domain-expired-or-uses-other-name-servers) |
| `NOERROR`  | 0 records    | The name exists, but has no A or AAAA record       | [1](#1-the-record-is-missing)                                                        |
| `NOERROR`  | a CNAME only | It points at a target that has no address          | [3](#3-the-cname-points-at-nothing)                                                  |
| `SERVFAIL` | none         | The domain's name servers or DNSSEC are broken     | [4](#4-dnssec-is-broken)                                                             |
| `NOERROR`  | an address   | DNS is right; the visitor's cache or network isn't | [5](#5-the-record-is-new)                                                            |

No `dig`? `nslookup app.example.com 1.1.1.1` works on Windows.

### 1. The record is missing

Add an A or AAAA record with the server's address, or a CNAME with the name
your host gave you. Check `www` and the bare domain separately: each needs its
own record.

### 2. The domain expired or uses other name servers

```sh
dig NS example.com +short
```

Compare the result with the provider where you edited the records. If they
differ, you changed records that nobody reads. An empty result usually means
the domain expired or isn't delegated yet; your registrar's page shows which.

### 3. The CNAME points at nothing

A typo in the target, or an app you deleted at your host, breaks your name even
though your own record is correct. `dig app.example.com` shows each step of the
chain.

### 4. DNSSEC is broken

If the lookup says `SERVFAIL`, ask again with checking off:

```sh
dig +cd app.example.com @1.1.1.1
```

If that returns an address, the DNSSEC signatures are wrong. It often happens
after a move to a new DNS provider while the old DS record is still at the
registrar. Remove or replace that DS record, and check the domain with
[DNSViz](https://dnsviz.net/).

### 5. The record is new

Resolvers also remember that a name did **not** exist, for the time set in the
zone's SOA record. On December 24, 2026 that was 15 minutes for unregistered
`.com` names and 30 minutes for `gregale.dev`. So create the record before you
open the name for the first time. To skip the wait on the two big resolvers, use
[Cloudflare's purge page](https://one.one.one.one/purge-cache/) and
[Google's flush page](https://developers.google.com/speed/public-dns/cache).

## What we tested

On December 24, 2026 we opened broken names in Chrome 159 on a Mac and looked
them up with `dig`.

| Name                                                 | `dig` status | Code on Chrome's page                |
| ---------------------------------------------------- | ------------ | ------------------------------------ |
| A name that doesn't exist                            | `NXDOMAIN`   | DNS_PROBE_FINISHED_NXDOMAIN          |
| `dnssec-failed.org`, which exists with broken DNSSEC | `SERVFAIL`   | DNS_PROBE_FINISHED_NXDOMAIN          |
| A one-word name, `printer`                           | not checked  | DNS_PROBE_FINISHED_NXDOMAIN          |
| Any site, with secure DNS set to a dead provider     | not checked  | DNS_PROBE_FINISHED_BAD_SECURE_CONFIG |

All four were `net::ERR_NAME_NOT_RESOLVED` underneath. **The second row matters
to site owners:** Chrome says NXDOMAIN, "doesn't exist", for a domain that
does exist. Don't trust the code on the page; ask `dig`.

We didn't test Windows or phones; those steps follow the documentation in the
sources.

## Codes you may see instead

| Code                                                                 | Meaning                                           |
| -------------------------------------------------------------------- | ------------------------------------------------- |
| [DNS_PROBE_FINISHED_NXDOMAIN](/articles/dns-probe-finished-nxdomain) | The lookup failed; usually the name doesn't exist |
| DNS_PROBE_FINISHED_NO_INTERNET                                       | Chrome couldn't reach any DNS server              |
| DNS_PROBE_FINISHED_BAD_CONFIG                                        | Your computer's DNS setting is broken             |
| [ERR_CONNECTION_REFUSED](/articles/err-connection-refused)           | The name resolved, but nothing listens there      |
| [ERR_CONNECTION_TIMED_OUT](/articles/err-connection-timed-out)       | The name resolved, but the server didn't answer   |
| [`getaddrinfo ENOTFOUND`](/articles/getaddrinfo-enotfound)           | The same failure in Node.js                       |

## Running the app on Gregale

On Gregale (we make it), app names under `gregale.app` come from a wildcard
record and always resolve, so this error on one is a local lookup problem.

For a custom domain, publish the records that `gregale domain create` prints: a
TXT record at `_faas-verify.<domain>`, and a CNAME to the target it shows
(A/AAAA at the bare domain). `gregale domain doctor` checks what DNS returns and
names the record to change. See [custom domains](/docs/custom-domains).

Related: the
[HTTP status codes reference](/articles/http-status-codes#errors-that-arent-status-codes)
lists the other browser errors.

Sources, checked on December 24, 2026: Chromium's
[network error list](https://github.com/chromium/chromium/blob/main/net/base/net_error_list.h)
and [DNS probe results](https://github.com/chromium/chromium/blob/main/components/error_page/common/net_error_info.h),
Google on [secure DNS in Chrome](https://support.google.com/chrome/answer/10468685),
[Private DNS on Android](https://support.google.com/android/answer/9654714) and
[Google Public DNS setup](https://developers.google.com/speed/public-dns/docs/using),
Apple on [DNS settings](https://support.apple.com/guide/mac-help/change-dns-settings-on-mac-mh14127/mac),
Cloudflare's 1.1.1.1 setup for [Windows](https://developers.cloudflare.com/1.1.1.1/setup/windows/)
and [iPhone](https://developers.cloudflare.com/1.1.1.1/setup/ios/),
Microsoft's [network steps for Windows](https://support.microsoft.com/en-us/windows/fix-wi-fi-connection-issues-in-windows-9424a1f7-6a3b-65a6-4d78-7f07eee84d2c),
[RFC 2308 on negative caching](https://www.rfc-editor.org/rfc/rfc2308) and the
[dig manual](https://bind9.readthedocs.io/en/latest/manpages.html).
