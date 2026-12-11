**NET::ERR_CERT_COMMON_NAME_INVALID means the server sent a valid certificate,
but not for the name in the address bar.** The usual causes are a certificate
that covers `example.com` but not `www.example.com` (or the other way round),
and a DNS record that still points at another server, which answers with its
own certificate. Get a certificate that lists every name you serve, and make
sure each name points at the server that holds it.

Chrome reports it as error -200. Browsers compare the name you visited with
the names listed in the certificate's Subject Alternative Name field; a
wildcard such as `*.example.com` covers `api.example.com`, but not
`example.com` itself and not `v2.api.example.com`.

## Common causes

### 1. www and the bare domain

The certificate was issued for one of them and the site is reached by both.
Add both names to the certificate, or redirect one to the other from a server
that has a certificate for the name being redirected: a redirect can't happen
until the handshake for that name succeeds.

### 2. DNS points at another server

After moving hosts, or while a domain is half set up, the record still points
at the old server or at a platform that doesn't have the domain yet. That
server answers with its own default certificate: its own domain, or another
customer's. Check where the name resolves before touching certificates.

### 3. Several sites on one IP address

A server that hosts several sites picks the certificate by the name the client
sends (SNI). A missing or misordered virtual host, or a client that doesn't
send SNI, gets the server's default certificate.

### 4. A different name than the one on the certificate

Visiting by IP address, by an internal short name (`intranet` instead of
`intranet.example.com`), or through a captive Wi-Fi portal that intercepts
HTTPS all present a certificate for some other name.

## Find the cause

See which names the certificate actually covers, and where DNS sends you:

```sh
openssl s_client -connect example.com:443 -servername example.com </dev/null 2>/dev/null \
  | openssl x509 -noout -subject -ext subjectAltName
dig +short example.com
dig +short www.example.com
```

If the names listed don't include the one you visited, either the certificate
is incomplete (fix the certificate) or you reached the wrong server (fix DNS).

## Running the app on Gregale

Each custom domain on Gregale gets its own certificate for exactly that name,
issued automatically on the first HTTPS connection once the domain verifies.
Serving both `example.com` and `www.example.com` means adding both as domains;
the zone apex uses the A/AAAA records Gregale lists instead of a CNAME. On a
wildcard domain (Pro and Scale), each subdomain gets its own certificate on
its first HTTPS connection. See [custom domains](/docs/custom-domains).

Gregale's edge never answers with a fallback certificate for a name it has no
certificate for: it aborts the handshake, which Chrome shows as
[ERR_SSL_PROTOCOL_ERROR](/articles/err-ssl-protocol-error). So if a domain you
pointed at Gregale shows ERR_CERT_COMMON_NAME_INVALID, the name is still
reaching another server. Compare `dig +short` with the records
`gregale domain doctor` expects.

Related: [ERR_TOO_MANY_REDIRECTS](/articles/err-too-many-redirects) and the
[HTTP status codes reference](/articles/http-status-codes).

Sources: Chromium's [network error list](https://github.com/chromium/chromium/blob/main/net/base/net_error_list.h)
and the OpenSSL [s_client](https://docs.openssl.org/master/man1/openssl-s_client/)
and [x509](https://docs.openssl.org/master/man1/openssl-x509/) manuals,
checked on 8 December 2026.
