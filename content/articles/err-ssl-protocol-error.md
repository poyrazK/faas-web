**ERR_SSL_PROTOCOL_ERROR means Chrome started an HTTPS handshake and the
server broke it: either it answered with something that isn't TLS, or it
aborted the handshake with an error.** The usual causes are an `https://` URL
pointing at a port that speaks plain HTTP, and a server that has no
certificate for the name you asked for. `openssl s_client` tells the two apart
in one command.

Chrome reports it as error -107, "an SSL protocol error occurred". It's
Chrome's catch-all: Chromium maps every TLS failure it has no more specific
code for to this one, including the internal-error alert a server sends when
it aborts a handshake.

## Common causes

### 1. HTTPS to a port that speaks plain HTTP

`https://localhost:3000` to a development server that only speaks HTTP, or a
proxy that forwards HTTPS traffic to an app's plain-HTTP port. The server
answers the TLS hello with an HTTP response, and the handshake fails. Use
`http://` for the plain port, or put TLS in front of it. If Chrome keeps
switching a local name to `https://`, it has an HSTS entry for it: delete it at
`chrome://net-internals/#hsts`.

### 2. No certificate for the name

Servers that pick the certificate by name (SNI), and especially platforms that
issue certificates on demand for custom domains, abort the handshake when they
have no certificate for the requested name. That happens before a new domain
is verified, while it still points somewhere else, or when the certificate
authority refused to issue (for example because of a CAA record). Chrome shows
ERR_SSL_PROTOCOL_ERROR; `openssl` shows an alert.

### 3. Something between the browser and the server

Antivirus "HTTPS scanning", a corporate proxy or a captive Wi-Fi portal can
intercept the handshake and break it for one network or one machine only. If
the site works from your phone's mobile data, look there.

If the server only offers old TLS versions or ciphers, Chrome shows a
different error, [ERR_SSL_VERSION_OR_CIPHER_MISMATCH](/articles/err-ssl-version-or-cipher-mismatch).

## Find the cause

```sh
openssl s_client -connect example.com:443 -servername example.com </dev/null
curl -v https://example.com/
```

| What you see                                                             | What it means                                                                                  |
| ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| `wrong version number`                                                   | The port speaks plain HTTP, not TLS                                                            |
| `tlsv1 alert internal error` (alert 80), `no peer certificate available` | The server has no certificate for that name and aborted                                        |
| A certificate chain and `Verify return code: 0 (ok)`                     | TLS works from here: look at the visitor's network, or at IPv6 vs IPv4 (`curl -4` / `curl -6`) |

## Running the app on Gregale

Gregale's edge gets a certificate for a custom domain automatically, on the
first HTTPS connection after the domain's TXT record has verified and the name
points at Gregale, usually within a minute. Until then it has no certificate
for the name and aborts the handshake with a TLS internal-error alert, which
Chrome shows as ERR_SSL_PROTOCOL_ERROR. (We checked this against the edge on
8 December 2026 with a name it has no certificate for.)

So on Gregale this error almost always means the certificate can't be issued
yet. The causes:

- The `_faas-verify` TXT record hasn't verified.
- The name points somewhere else, or through a proxy such as an
  orange-clouded Cloudflare record: set it to DNS only.
- A CAA record on the zone doesn't allow `letsencrypt.org`.
- On a wildcard domain, the name isn't on the host allowlist, or the wildcard
  already got 40 new subdomain certificates in the last 7 days.

`gregale domain doctor` checks DNS, certificate state and the route without
changing anything. See [custom domains](/docs/custom-domains) and
[a custom domain stuck on pending](/articles/custom-domain-stuck-pending-dns-ssl).

Your app never handles TLS itself: Gregale terminates it at the edge and
passes the request to the app over plain HTTP with `X-Forwarded-Proto: https`.
Don't make the app serve HTTPS on `$PORT`.

Related: [ERR_CERT_COMMON_NAME_INVALID](/articles/err-cert-common-name-invalid)
when a certificate arrives but names the wrong host, and
[ERR_TOO_MANY_REDIRECTS](/articles/err-too-many-redirects) for HTTPS redirect
loops, and [Cloudflare errors 525 and 526](/articles/cloudflare-error-525-526)
when the TLS failure is between Cloudflare and your origin.

Sources: Chromium's [network error list](https://github.com/chromium/chromium/blob/main/net/base/net_error_list.h)
and [TLS error mapping](https://github.com/chromium/chromium/blob/main/net/ssl/openssl_ssl_util.cc),
the OpenSSL [s_client manual](https://docs.openssl.org/master/man1/openssl-s_client/)
and Let's Encrypt's [CAA documentation](https://letsencrypt.org/docs/caa/),
checked on 8 December 2026.
