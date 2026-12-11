**ERR_SSL_VERSION_OR_CIPHER_MISMATCH means the browser and the server found
no TLS version and cipher they both accept, or the server had no certificate
it could use.** The classic cause is a server that only offers TLS 1.0 or 1.1,
or old ciphers, which current browsers refuse. Today it's at least as often a
CDN with no certificate for the name yet: Cloudflare shows this error for a
new domain whose certificate isn't active, and for multi-level subdomains its
default certificate doesn't cover.

Chrome's error list: "The client and server don't support a common SSL
protocol version or cipher suite" (-113). Firefox calls the same failure
SSL_ERROR_NO_CYPHER_OVERLAP.

## If the site isn't yours

Make sure the browser and operating system are up to date, and turn off
antivirus HTTPS scanning, which can offer an outdated TLS setup in the
browser's place. If an up-to-date browser still fails, the server is out of
date and only its owner can fix it.

## Common causes

### 1. The server only speaks TLS 1.0 or 1.1

TLS 1.0 and 1.1 are formally deprecated, and current browsers no longer offer
them. Old appliances, embedded devices, and servers that haven't been
updated in years fail here. Enable TLS 1.2 and 1.3 in the server's
configuration. Test which versions the server accepts:

```sh
openssl s_client -connect example.com:443 -servername example.com -tls1_2
openssl s_client -connect example.com:443 -servername example.com -tls1_3
```

If both fail, the server doesn't speak a version current browsers use.

### 2. Only weak ciphers are enabled

A cipher list restricted to RC4, 3DES or other retired ciphers leaves nothing
in common with a current browser. Use your server's or framework's default
modern cipher list rather than a hand-written one.

### 3. A CDN has no certificate for the name

Cloudflare's own troubleshooting page lists these causes for this error:

- the domain was added recently and its certificate isn't active yet;
- the DNS record isn't proxied, so Cloudflare's certificate isn't the one
  visitors get;
- a custom certificate expired;
- a **multi-level subdomain** such as `test.dev.example.com`, which the
  default certificate (`example.com` and `*.example.com`) doesn't cover.

Wait for activation, or add a certificate that covers the deeper name.

## Find the cause

1. Run the two `openssl s_client` commands above and note which version, if
   any, connects.
2. Run `openssl s_client` without `-servername` too. A server that answers
   one way and not the other has a per-name certificate problem.
3. If the name goes through a CDN, check its certificate status for that
   exact hostname.

## Running the app on Gregale

Gregale's edge accepts TLS 1.2 and TLS 1.3 and refuses older versions, so
current browsers always have a version in common with it. If a custom domain
has no certificate yet, the edge ends the handshake with an alert that Chrome
shows as [ERR_SSL_PROTOCOL_ERROR](/articles/err-ssl-protocol-error), not as
this error.

So ERR_SSL_VERSION_OR_CIPHER_MISMATCH on a custom domain pointed at Gregale
almost always means a CDN answers for the name, most often a proxied
(orange-cloud) Cloudflare record with no Cloudflare certificate for that
hostname. Gregale needs the name to point straight at it: set the record to
**DNS only**, and Gregale issues its own certificate on the first HTTPS
connection. See [custom domains](/docs/custom-domains) and
[a domain stuck on pending](/articles/custom-domain-stuck-pending-dns-ssl).

Very old clients that only speak TLS 1.0 or 1.1, such as outdated embedded
devices, can't connect to Gregale at all; they need a client or library
update.

Related: [NET::ERR_CERT_COMMON_NAME_INVALID](/articles/err-cert-common-name-invalid),
[ERR_CERT_AUTHORITY_INVALID](/articles/err-cert-authority-invalid), and the
[HTTP status codes reference](/articles/http-status-codes#errors-that-arent-status-codes).

Sources: Chromium's [network error list](https://github.com/chromium/chromium/blob/main/net/base/net_error_list.h),
Cloudflare's [ERR_SSL_VERSION_OR_CIPHER_MISMATCH troubleshooting](https://developers.cloudflare.com/ssl/troubleshooting/version-cipher-mismatch/),
[RFC 8996](https://www.rfc-editor.org/rfc/rfc8996.html) (deprecating TLS 1.0
and 1.1) and the [OpenSSL s_client manual](https://docs.openssl.org/master/man1/openssl-s_client/),
checked on 8 December 2026.
