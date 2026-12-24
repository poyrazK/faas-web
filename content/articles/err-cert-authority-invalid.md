**NET::ERR_CERT_AUTHORITY_INVALID means Chrome doesn't trust whoever signed
the site's certificate.** If you see it on one site, that site has to fix its
certificate, and you shouldn't sign in or pay there until it does. If you see
it on many sites, something on your computer or network is re-signing HTTPS:
usually antivirus, a work proxy, or a Wi-Fi network that wants you to sign in
first.

It appears under "Your connection is not private". Edge, Brave and Opera show
the same code. Firefox calls it `SEC_ERROR_UNKNOWN_ISSUER`, and Safari says
"This Connection Is Not Private".

## Which side is it on?

Open the same page on your phone with Wi-Fi off.

| What you see                                   | Where the cause is                  | Go to                                |
| ---------------------------------------------- | ----------------------------------- | ------------------------------------ |
| One site, on every device and network          | The site's certificate              | [For site owners](#if-its-your-site) |
| Many sites, on one computer                    | Antivirus, a proxy or an old system | [Steps 2 to 5](#fix-it-as-a-visitor) |
| Many sites, on one Wi-Fi network               | A sign-in page or a network filter  | [Step 1](#fix-it-as-a-visitor)       |
| Only `localhost` or an address on your network | A certificate you made yourself     | [Localhost](#fix-it-on-localhost)    |

## Fix it as a visitor

1. **Sign in to the Wi-Fi.** Hotel, airport and café networks often catch your
   first request. Open `http://example.com` (with `http`, not `https`) to bring
   up the sign-in page, then try the site again.
2. **Look at who signed the certificate.** On the warning page, click "Not
   secure" in the address bar and open the certificate details. If "Issued by"
   names an antivirus product or your employer, that software is in the middle.
3. **Pause HTTPS scanning in the antivirus.** It may be called "HTTPS
   scanning", "web shield" or "encrypted web scan". If the error goes away,
   update or reinstall the antivirus so that its own certificate is installed
   correctly, then turn scanning back on.
4. **On a work or school computer, ask IT.** The network's certificate is
   probably missing from your machine. Don't install certificates that a web
   page offers you.
5. **Update the system and the browser.** A phone or computer that no longer
   gets updates can be missing the roots that newer certificates chain to.
6. **Turn off the VPN and extensions,** or try an Incognito window.

Many guides start with "clear your cache" and "check your clock". Neither is a
likely cause. A wrong clock on a site with a good certificate gives a
different code,
[NET::ERR_CERT_DATE_INVALID](/articles/err-cert-date-invalid), and clearing the
cache doesn't change who signed the certificate.

### Is it safe to click "Proceed"?

Only for a server you run yourself, such as a router page or a test machine.
The warning means Chrome can't tell the real site from someone pretending to
be it. On a public site, don't type a password or card number past it.

## If it's your site

Ask the server what it sends:

```sh
openssl s_client -connect example.com:443 -servername example.com -showcerts </dev/null
```

Read `Verify return code` near the end and count the certificates:

| Verify return code                                | Meaning                                     | Fix                                                   |
| ------------------------------------------------- | ------------------------------------------- | ----------------------------------------------------- |
| 18 (self-signed certificate)                      | Nobody else signed it                       | [Cause 1](#1-a-self-signed-certificate)               |
| 21 (unable to verify the first certificate)       | The intermediate is missing                 | [Cause 2](#2-the-intermediate-certificate-is-missing) |
| 19 (self-signed certificate in certificate chain) | It ends in a root the machine doesn't trust | [Causes 3 and 4](#3-a-staging-or-test-certificate)    |
| 0 (ok)                                            | The chain is fine from here                 | [Cause 5](#5-something-in-front-answers-instead)      |

Code 0 with no certificate in the output means that the connection failed before
the server sent one, not that all is well.

### 1. A self-signed certificate

It comes from a default server install, a router, or a script. Public visitors
will always see the warning. Get a certificate from a public authority;
[Let's Encrypt](https://letsencrypt.org/getting-started/) issues them at no
charge:

```sh
sudo certbot --nginx -d example.com -d www.example.com
```

### 2. The intermediate certificate is missing

Your certificate is signed by an intermediate, and the server has to send
both. If it sends only yours, some browsers find the missing one by
themselves and others fail, so it "works on my machine". Point the server at
the full chain:

```nginx
ssl_certificate     /etc/letsencrypt/live/example.com/fullchain.pem;  # not cert.pem
ssl_certificate_key /etc/letsencrypt/live/example.com/privkey.pem;
```

On Apache 2.4.8 or later, `SSLCertificateFile` takes the same `fullchain.pem`.
Reload the server and count the certificates again: there should be at least
two.

### 3. A staging or test certificate

Let's Encrypt has a [staging environment](https://letsencrypt.org/docs/staging-environment/)
whose certificates browsers don't trust, on purpose. If the issuer name
contains `(STAGING)`, your client still points there. With certbot, remove
`--test-cert` and issue again with `--force-renewal`.

### 4. A private or company authority

An internal authority is trusted only on machines that have its root
installed. Install the root through your device management, or give the
public name a public certificate.

### 5. Something in front answers instead

If the certificate on the server is right but visitors get another one, a
proxy, CDN or old server is answering. Compare `dig +short example.com` with
your server's address. One common case: a
[Cloudflare Origin CA certificate](https://developers.cloudflare.com/ssl/origin-configuration/origin-ca/)
is trusted only by Cloudflare. If you pause Cloudflare or set the record to
"DNS only", visitors reach your server directly and see this error.

## Fix it on localhost

Public authorities don't issue certificates for `localhost`.
[mkcert](https://github.com/FiloSottile/mkcert) makes a small authority on
your machine, adds it to the system's trusted roots and signs certificates
with it:

```sh
mkcert -install
mkcert localhost 127.0.0.1 ::1
```

Point your dev server at the two files it writes. Keep `rootCA-key.pem`
private: whoever has it can sign a certificate for any site your machine will
believe.

## The same problem outside the browser

| Client  | What it prints                                                                                            |
| ------- | --------------------------------------------------------------------------------------------------------- |
| curl    | `(60) SSL certificate problem: self signed certificate`                                                   |
| Node.js | `DEPTH_ZERO_SELF_SIGNED_CERT` or `UNABLE_TO_VERIFY_LEAF_SIGNATURE`                                        |
| Python  | [`CERTIFICATE_VERIFY_FAILED`](/articles/certificate-verify-failed)                                        |
| Go      | [`x509: certificate signed by unknown authority`](/articles/x509-certificate-signed-by-unknown-authority) |

Fix the chain on the server rather than turning verification off in the
client: `curl -k` and `NODE_TLS_REJECT_UNAUTHORIZED=0` accept anyone's
certificate.

## What we tested

On December 24, 2026 we opened test certificates in Chrome 159 on a Mac, and
fetched them with curl 8.7.1, Node.js 26.5 and Python 3.15.

| Certificate                                          | Chrome                       | Node.js                         | Python                    |
| ---------------------------------------------------- | ---------------------------- | ------------------------------- | ------------------------- |
| Self-signed, on localhost                            | ERR_CERT_AUTHORITY_INVALID   | DEPTH_ZERO_SELF_SIGNED_CERT     | CERTIFICATE_VERIFY_FAILED |
| Self-signed and also expired                         | ERR_CERT_AUTHORITY_INVALID   | CERT_HAS_EXPIRED                | CERTIFICATE_VERIFY_FAILED |
| Missing intermediate (`incomplete-chain.badssl.com`) | **The page opened**          | UNABLE_TO_VERIFY_LEAF_SIGNATURE | CERTIFICATE_VERIFY_FAILED |
| Wrong host name (`wrong.host.badssl.com`)            | ERR_CERT_COMMON_NAME_INVALID | not reached                     | Hostname mismatch         |

- **A missing intermediate is invisible in your own browser.** Chrome and curl
  on the Mac opened the site; Node.js and Python refused it. Check with
  `openssl`, not by opening the page.
- **The authority error hides an expired certificate.** Chrome reported the
  untrusted signer and said nothing about the date. After you fix the signer,
  check the dates too.

We didn't test Windows, phones or antivirus products. Node.js couldn't reach
`wrong.host.badssl.com` from our network, so that cell is empty.

## Running the app on Gregale

Gregale (we make it) gets certificates from Let's Encrypt's production service
and sends the full chain. Names under `gregale.app` share a wildcard
certificate. A custom domain gets its own on the first HTTPS connection, once
its TXT record verifies and the name points at Gregale.

So this error on a Gregale domain means something else answered:

- a proxied Cloudflare record: Gregale needs it set to **DNS only**;
- DNS that still points at an old server: compare `dig +short` with what
  `gregale domain doctor` expects;
- software on the visitor's side that re-signs HTTPS.

If your zone has CAA records, they must allow `letsencrypt.org`. See
[custom domains](/docs/custom-domains).

Related: [NET::ERR_CERT_COMMON_NAME_INVALID](/articles/err-cert-common-name-invalid)
for a certificate made for another name,
[ERR_SSL_PROTOCOL_ERROR](/articles/err-ssl-protocol-error), and the
[HTTP status codes reference](/articles/http-status-codes#errors-that-arent-status-codes).

Sources, checked on December 24, 2026: Chromium's
[network error list](https://github.com/chromium/chromium/blob/main/net/base/net_error_list.h),
the [Chrome Root Program](https://googlechrome.github.io/chromerootprogram/),
Google's [connection error steps for Chrome](https://support.google.com/chrome/answer/6098869),
Let's Encrypt's [staging environment](https://letsencrypt.org/docs/staging-environment/)
and [chain of trust](https://letsencrypt.org/certificates/),
Cloudflare's [Origin CA page](https://developers.cloudflare.com/ssl/origin-configuration/origin-ca/),
[mkcert](https://github.com/FiloSottile/mkcert) and the
[OpenSSL s_client manual](https://docs.openssl.org/master/man1/openssl-s_client/).
