**NET::ERR_CERT_DATE_INVALID means the certificate is expired or not yet
valid, by the visiting computer's clock.** Either the site's certificate ran
out because renewal stopped working, or the visitor's clock is wrong. If every
visitor sees it, renew the certificate and fix whatever stopped the renewal.
If only one machine sees it, fix that machine's date and time.

Chrome's error list (-201) gives three readings: an attacker presenting an
old certificate whose key they obtained, a server presenting an invalid
certificate, or the browser's own clock being wrong.

## If the site isn't yours

Check your computer's date, time and time zone, and turn on automatic time.
A clock that's off by days or years makes every HTTPS site fail. If the clock
is right and only this site fails, its certificate expired and its owner has
to renew it.

## Common causes

### 1. Renewal stopped

Certificates are short-lived: Let's Encrypt's default lasts 90 days, and its
newer profiles 45 days or about 160 hours. Automated renewal is the only safe
way to run them, and it breaks quietly:

- the renewal job or timer was removed in a server move;
- the ACME challenge fails, because DNS moved, a firewall blocks port 80, or
  a DNS API token expired;
- the certificate renewed on disk, but the server was never reloaded and still
  serves the old one from memory.

Check when the served certificate expires:

```sh
echo | openssl s_client -connect example.com:443 -servername example.com 2>/dev/null \
  | openssl x509 -noout -dates
```

Compare `notAfter` with the file on disk. If the file is newer, reload the
server. If both are old, run the renewal by hand and read its error.

### 2. The visitor's clock is wrong

A dead motherboard battery, a virtual machine restored from a snapshot, or a
manually set date puts the clock outside the certificate's validity window.
The error then appears on many sites at once. Turn on network time.

### 3. A cache or CDN still serves the old certificate

A CDN or load balancer with its own copy of the certificate keeps serving it
after the origin renews. Upload the new certificate there, or let the CDN
manage it.

### 4. The chain includes an expired intermediate

A server bundle that still includes an old, expired intermediate or
cross-signed root can fail on some clients. Use the chain your CA issues today.

## Running the app on Gregale

Gregale renews certificates for you. App names under `gregale.app` use a
Let's Encrypt certificate from the short-lived profile, about 160 hours long,
which Gregale checks every hour and replaces four days before it expires: in
practice a new one roughly every 64 hours. Custom domains are renewed before
they expire, as long as both DNS records stay in place.

Renewal of a custom domain stops if the routing record (the CNAME, or A/AAAA
at an apex) is removed or changed to point elsewhere: Gregale marks the domain
`dns_drifted`. If the zone publishes CAA records, they must keep allowing
`letsencrypt.org`. `gregale domain doctor` reports the DNS and certificate
state for a domain. See [custom domains](/docs/custom-domains).

If a visitor sees this error on a healthy Gregale domain, check their clock
first, then whether a CDN or proxy in front of the name serves its own
expired certificate.

Related: [NET::ERR_CERT_AUTHORITY_INVALID](/articles/err-cert-authority-invalid),
[NET::ERR_CERT_COMMON_NAME_INVALID](/articles/err-cert-common-name-invalid),
and the [HTTP status codes reference](/articles/http-status-codes#errors-that-arent-status-codes).

Sources: Chromium's [network error list](https://github.com/chromium/chromium/blob/main/net/base/net_error_list.h),
Let's Encrypt's [certificate profiles](https://letsencrypt.org/docs/profiles/)
and the [OpenSSL s_client manual](https://docs.openssl.org/master/man1/openssl-s_client/),
checked on 8 December 2026.
