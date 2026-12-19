**Cloudflare error 525 means the TLS handshake between Cloudflare and your
origin server failed, so no encrypted connection was made. Error 526 means
the handshake worked but the origin's certificate failed Cloudflare's
checks, which happens only in Full (strict) mode.** For 525, look at the
origin's TLS setup: is it serving TLS on that port at all, does it accept
the host name Cloudflare asks for, and do both sides share a TLS version
and cipher. For 526, look at the certificate: expired, self-signed, wrong
host name, or missing its intermediate certificate.

Test the origin directly, bypassing Cloudflare, the way Full (strict) does:

```sh
openssl s_client -connect ORIGIN_IP:443 -servername www.example.com \
  -verify_return_error -verify_hostname www.example.com </dev/null
```

A `Verify return code: 0 (ok)` line means the certificate would pass
Full (strict). A handshake failure means 525. A verify error means 526.

## What we saw

We ran an origin with `openssl s_server` and connected with
`openssl s_client` (OpenSSL 4.1.1) on 19 December 2026, once only checking
that a handshake completes, as Full mode does, and once also verifying the
certificate against a CA and the host name, as Full (strict) does:

| Origin                                                 | Handshake only (Full)                     | Verified (Full strict)                                       |
| ------------------------------------------------------ | ----------------------------------------- | ------------------------------------------------------------ |
| Valid certificate with its intermediate                | OK                                        | OK                                                           |
| Intermediate certificate not sent                      | OK                                        | `verify error:num=20:unable to get local issuer certificate` |
| Expired certificate                                    | OK                                        | `verify error:num=10:certificate has expired`                |
| Certificate for another host name                      | OK                                        | `verify error:num=62:hostname mismatch`                      |
| Self-signed certificate                                | OK                                        | `verify error:num=18:self-signed certificate`                |
| Origin rejects the SNI host name                       | `tlsv1 unrecognized name`                 | —                                                            |
| No cipher in common                                    | `tls alert handshake failure` (alert 40)  | —                                                            |
| No TLS version in common (origin 1.2, client 1.3 only) | `tlsv1 alert protocol version` (alert 70) | —                                                            |
| Plain HTTP on the TLS port                             | `wrong version number`                    | —                                                            |

The pattern matches the two errors. Every certificate problem passed the
handshake-only check and failed verification: those are 526 cases, and
switching to Full would hide them. Every handshake failure broke both
checks: those are 525 cases.

## Cloudflare 525: handshake failed

Cloudflare's 525 page lists these causes:

### 1. The origin doesn't speak TLS on that port

The origin stops the handshake before sending a certificate. The usual
reason is a web server listening only for plain HTTP on 443, or a
firewall or load balancer in between that ends the connection. Our "plain
HTTP on the TLS port" row is this case. Note the port rule: with Flexible,
Cloudflare reaches the origin over HTTP for HTTPS requests on port 443,
but on other HTTPS ports, such as 8443, it uses Full mode and can return
525 even on a Flexible zone.

### 2. The origin rejects the host name in SNI

Cloudflare sends the requested host name in the handshake (SNI). An origin
that has no certificate or virtual host for that name can refuse the
handshake, as ours did with `tlsv1 unrecognized name`. Add the host name
to the web server's TLS configuration, or the origin certificate.

### 3. No TLS version, cipher suite or key exchange group in common

An old origin that supports only retired ciphers or TLS versions, or a
hardened one that allows only a few, may share nothing with Cloudflare.
Compare what each side supports. Cloudflare's page adds that a TLS 1.3
handshake fails if the origin supports none of the key exchange groups
Cloudflare offers.

### 4. The handshake timed out

An overloaded origin, or one rate-limiting Cloudflare's addresses, can
fail to finish the handshake in time. Cloudflare's Origin Analytics shows
whether handshake failures affect specific endpoints.

## Cloudflare 526: certificate rejected

In Full (strict), Cloudflare requires an origin certificate that:

- hasn't expired and isn't revoked;
- is signed by a certificate authority, not self-signed (a Cloudflare
  Origin CA certificate counts);
- has the requested host name in its Common Name or Subject Alternative
  Name;
- comes with a complete chain: the origin sends the leaf certificate and
  the intermediates, so Cloudflare can build a chain to a root.

The missing intermediate is the easy one to miss. Browsers can often work
around it by fetching or caching the intermediate, so the site may look
fine when you open the origin directly, while a strict check like ours
fails with `unable to get local issuer certificate`. Serve the full chain file (`fullchain.pem` with Let's
Encrypt), not just the certificate.

Cloudflare suggests switching to Full as a quick fix. That makes the 526
go away by no longer checking the certificate. Cloudflare's own docs say
Full mode doesn't validate the origin certificate, which can be expired,
self-signed or for another host name. Fix the certificate and switch back
to Full (strict). For a self-signed certificate you need to keep, Cloudflare
offers a Custom Origin Trust Store.

## Compare the modes

Checked 19 December 2026, against Cloudflare's encryption mode docs:

| Mode          | Cloudflare to origin           | Certificate checked             | Errors you can get       |
| ------------- | ------------------------------ | ------------------------------- | ------------------------ |
| Flexible      | HTTP, for requests on port 443 | No certificate needed           | 525 on other HTTPS ports |
| Full          | HTTPS                          | No: any certificate is accepted | 525                      |
| Full (strict) | HTTPS                          | Yes: validity, CA, host name    | 525 and 526              |

## On Gregale

On Gregale there's no origin web server for you to configure: Gregale
serves your app's custom domain itself, with its own certificate. Point
the domain's record straight at Gregale. On a domain whose DNS is on
Cloudflare, set the record to DNS only, because with Cloudflare's proxy on
(an orange-clouded record) Gregale can't get a certificate for it. See
[custom domains](/docs/custom-domains).

If the certificate is still pending, see
[custom domain stuck on pending](/articles/custom-domain-stuck-pending-dns-ssl).
Without Cloudflare in front, a browser shows certificate problems directly,
as [ERR_CERT_AUTHORITY_INVALID](/articles/err-cert-authority-invalid) or
[ERR_SSL_VERSION_OR_CIPHER_MISMATCH](/articles/err-ssl-version-or-cipher-mismatch).

Related: [Cloudflare error 521](/articles/cloudflare-error-521),
[Cloudflare error 522](/articles/cloudflare-error-522),
[ERR_SSL_PROTOCOL_ERROR](/articles/err-ssl-protocol-error) and
[x509: certificate signed by unknown authority](/articles/x509-certificate-signed-by-unknown-authority).

Sources: Cloudflare's [error 525](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-5xx-errors/error-525/)
and [error 526](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-5xx-errors/error-526/)
pages, its [Full](https://developers.cloudflare.com/ssl/origin-configuration/ssl-modes/full/)
and [Full (strict)](https://developers.cloudflare.com/ssl/origin-configuration/ssl-modes/full-strict/)
mode docs, checked 19 December 2026. Handshake and verification results
reproduced locally with OpenSSL 4.1.1.
