**ERR_SSL_VERSION_OR_CIPHER_MISMATCH means the browser and the server found no
encryption settings that both accept, so no secure connection was made.** The
fault is almost always on the server: it has no certificate for the name yet, it
offers only TLS 1.0 or 1.1, or its certificate or cipher list is one that Chrome
doesn't support. As a visitor, update the browser and turn off HTTPS scanning in
your antivirus. If it still fails, only the site's owner can fix it.

Chrome's page says "This site can't provide a secure connection" and "uses an
unsupported protocol". Under Details it adds: "The client and server don't support
a common SSL protocol version or cipher suite."

| Your situation                            | Most likely cause                      | Go to                                                            |
| ----------------------------------------- | -------------------------------------- | ---------------------------------------------------------------- |
| A new domain, or one behind Cloudflare    | The CDN has no certificate for it yet  | [CDN certificate](#1-the-cdn-has-no-certificate-for-the-name)    |
| A deep name such as `a.b.example.com`     | The certificate covers one level only  | [CDN certificate](#1-the-cdn-has-no-certificate-for-the-name)    |
| Your own Node.js or nginx server          | No certificate loaded, or a wrong type | [No certificate](#2-the-server-has-no-certificate-to-send)       |
| Works in curl or Firefox, fails in Chrome | Certificate type or cipher list        | [Certificate type](#4-chrome-doesnt-accept-the-certificate-type) |
| An old router, printer or NAS             | It speaks only TLS 1.0 or 1.1          | [Old devices](#can-you-ignore-the-error)                         |

## If you're visiting the site

1. **Open it on your phone** with Wi-Fi off. If it fails there too, stop here:
   the server needs fixing. Tell the owner the exact error name.
2. **Update the browser and the operating system.** Very old ones can't use TLS
   1.2 or 1.3.
3. **Turn off HTTPS scanning** in your antivirus for one test. It opens the
   secure connection in the browser's place, with its own settings. Turn it back
   on afterwards.
4. **Turn off the VPN or company proxy** for one test, for the same reason.
5. **On Windows, clear the SSL state:** press Win+R, run `inetcpl.cpl`, open
   Content and click Clear SSL state.

Clearing cookies doesn't help. The connection failed before the site could read
any.

## Can you ignore the error?

No. Certificate warnings have a "Proceed" link because an encrypted connection
exists behind them. Here there is none, so Chrome offers no way past it and has no
setting for it.

**For an old router, printer or server console on your own network,** try these in
order:

1. Open it with `http://` instead of `https://`.
2. Update its firmware.
3. Use Firefox for that one device. Open `about:config`, set
   `security.tls.version.min` to `1`, load the page, then set it back to `3`.
   Firefox 155 connected to our TLS 1.0 and TLS 1.1 test servers this way.

Never leave that setting on for normal browsing. TLS 1.0 and 1.1 were
[retired in 2021](https://www.rfc-editor.org/rfc/rfc8996.html) because they are
no longer safe.

## If it's your site: see what the server offers

```sh
openssl s_client -connect example.com:443 -servername example.com -tls1_2 </dev/null
openssl s_client -connect example.com:443 -servername example.com -tls1_3 </dev/null
```

Look for the alert number in the output:

- **`alert number 70` (protocol version) on both:** the server has neither TLS 1.2
  nor 1.3. Go to [cause 3](#3-the-server-offers-only-tls-10-or-11).
- **`alert number 40` (handshake failure) on both:** the server has no certificate
  it can use for that name. Go to [cause 1](#1-the-cdn-has-no-certificate-for-the-name)
  if a CDN answers, or [cause 2](#2-the-server-has-no-certificate-to-send).
- **At least one connects, but Chrome fails:** the certificate type or the cipher
  list. Go to [cause 4](#4-chrome-doesnt-accept-the-certificate-type) and
  [cause 5](#5-the-cipher-list-is-too-narrow).

**Don't trust a test with curl alone.** On our Mac, the built-in curl loaded six
servers that Chrome refused, including the one with only TLS 1.0. For a public
site, the [SSL Labs test](https://www.ssllabs.com/ssltest/) shows every version
and cipher.

### 1. The CDN has no certificate for the name

With Cloudflare in front, visitors get Cloudflare's certificate, not your server's.
[Cloudflare lists four causes](https://developers.cloudflare.com/ssl/troubleshooting/version-cipher-mismatch/)
of this error:

- **The certificate isn't active yet.** On a new domain it takes 15 minutes to 24
  hours. Check SSL/TLS > Edge Certificates: the status must be Active.
- **The DNS record isn't proxied.** The certificate is only shown for proxied
  names. Turn the proxy on, or put a certificate on your own server.
- **A custom certificate expired.** Upload a new one.
- **The name is too deep.** The free certificate covers `example.com` and
  `docs.example.com`, but not `dev.docs.example.com`. Rename it to
  `dev-docs.example.com`, or order an advanced certificate.

If you can't wait for the certificate, pause Cloudflare until it is active. Your
own server needs a valid certificate for that.

### 2. The server has no certificate to send

A server can listen on port 443 with no certificate at all. This Node.js code
starts without a warning and gives every visitor this error:

```js
https.createServer({}, app).listen(443); // no key, no cert
```

The usual reason is a variable or file that is empty on the server but not on your
laptop. The same happens when `SNICallback` finds no certificate for a name. Log
the reason, because Node.js doesn't print it by default:

```js
server.on('tlsClientError', (err) => console.error(err.code, err.message));
```

`ERR_SSL_NO_SUITABLE_SIGNATURE_ALGORITHM` there means no certificate, or one of a
type the browser can't use.

### 3. The server offers only TLS 1.0 or 1.1

An old config or an old system does this. Turn on 1.2 and 1.3:

```nginx
# nginx, in the server block
ssl_protocols TLSv1.2 TLSv1.3;
```

```apache
# Apache
SSLProtocol -all +TLSv1.2 +TLSv1.3
```

Reload the server and test again. If TLS 1.3 still fails, the OpenSSL version on
the machine is too old for it. TLS 1.2 is enough for every current browser.

### 4. Chrome doesn't accept the certificate type

This cause is missing from most guides, and it is confusing: the certificate is
valid, other programs accept it, and Chrome says "unsupported protocol". Check the
key type:

```sh
openssl s_client -connect example.com:443 -servername example.com </dev/null \
  | openssl x509 -noout -text | grep -A2 'Public Key Algorithm'
```

| Key type    | Chrome 159 | Firefox 155 |
| ----------- | ---------- | ----------- |
| RSA 2048    | Works      | Works       |
| ECDSA P-256 | Works      | Works       |
| ECDSA P-384 | Works      | Works       |
| ECDSA P-521 | Fails      | Works       |
| Ed25519     | Fails      | Fails       |

If yours is P-521 or Ed25519, make a new key of type P-256 and request the
certificate again. This happens mostly with certificates you make yourself:

```sh
openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes \
  -keyout key.pem -out cert.pem -days 30 -subj /CN=localhost \
  -addext 'subjectAltName=DNS:localhost,IP:127.0.0.1'
```

### 5. The cipher list is too narrow

A list copied from a hardening guide can leave nothing that Chrome supports. With
TLS 1.2 only, Chrome refused servers limited to these:

- `ECDHE-RSA-AES256-SHA384`, which looks modern but uses an old mode
- `DHE-RSA-AES256-GCM-SHA384`, because Chrome has no DHE ciphers
- any `ECDHE-ECDSA-…` list on a server whose certificate is RSA

The simplest fix is to delete the `ssl_ciphers` or `SSLCipherSuite` line and use
the default. If you need a list, take one from
[Mozilla's generator](https://ssl-config.mozilla.org/). Turning on TLS 1.3 also
helps, because its ciphers are separate.

## What we tested

On December 24, 2026, on a Mac, we opened 21 small test servers in Chrome 159:

- **This error:** TLS 1.0 only, TLS 1.1 only, the three cipher lists above, a
  P-521 and an Ed25519 certificate, and Node.js 26 with no certificate.
- **No error:** TLS 1.2 only, TLS 1.3 only, RSA, P-256 and P-384 certificates, and
  older TLS 1.2 ciphers such as `AES128-SHA`.
- **A different error:** nginx with `ssl_reject_handshake on` gives
  ERR_SSL_UNRECOGNIZED_NAME_ALERT.
- **Two sites on one nginx 1.31:** a block with only TLS 1.0 broke its own site
  and not the other one.

We didn't test Cloudflare, Apache or Windows here. Those parts follow the pages in
the sources.

## Similar errors

| Error                                                                  | Meaning                                               |
| ---------------------------------------------------------------------- | ----------------------------------------------------- |
| [ERR_SSL_PROTOCOL_ERROR](/articles/err-ssl-protocol-error)             | The answer wasn't valid TLS, often plain HTTP         |
| [ERR_CERT_COMMON_NAME_INVALID](/articles/err-cert-common-name-invalid) | Encrypted, but the certificate is for another name    |
| [ERR_CERT_AUTHORITY_INVALID](/articles/err-cert-authority-invalid)     | Encrypted, but nobody trusted signed the certificate  |
| [Cloudflare 525 and 526](/articles/cloudflare-error-525-526)           | The same problem between Cloudflare and your server   |
| SSL_ERROR_NO_CYPHER_OVERLAP                                            | Firefox's name for this error                         |
| SSL_ERROR_PROTOCOL_VERSION_ALERT                                       | Firefox, when the server is limited to TLS 1.0 or 1.1 |

## Running the app on Gregale

On Gregale (we make it), you don't set any of this. The edge accepts TLS 1.2 and
1.3 and gets a certificate for your domain by itself. If a custom domain has no
certificate yet, Chrome shows
[ERR_SSL_PROTOCOL_ERROR](/articles/err-ssl-protocol-error), not this error.

So this error on a domain you pointed at Gregale almost always means a CDN answers
for the name, usually a proxied (orange cloud) Cloudflare record with no
certificate for that hostname. Set the record to **DNS only**, and Gregale issues
its own certificate on the first HTTPS connection. See
[custom domains](/docs/custom-domains) and
[a domain stuck on pending](/articles/custom-domain-stuck-pending-dns-ssl).

Sources, checked on December 24, 2026: Chromium's
[network error list](https://github.com/chromium/chromium/blob/main/net/base/net_error_list.h),
[Cloudflare's guide to this error](https://developers.cloudflare.com/ssl/troubleshooting/version-cipher-mismatch/),
[RFC 8996](https://www.rfc-editor.org/rfc/rfc8996.html) (TLS 1.0 and 1.1), the
[nginx](https://nginx.org/en/docs/http/ngx_http_ssl_module.html) and
[Apache](https://httpd.apache.org/docs/2.4/mod/mod_ssl.html) TLS settings, the
[Node.js HTTPS docs](https://nodejs.org/api/https.html) and the
[OpenSSL s_client manual](https://docs.openssl.org/master/man1/openssl-s_client/).
