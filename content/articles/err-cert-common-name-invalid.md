**NET::ERR_CERT_COMMON_NAME_INVALID means the site sent a certificate that was
made for a different name.** Click **Advanced** on the warning: Chrome shows
whose certificate it got. If it's your own site under another name, such as
`www.example.com`, add the missing name to the certificate. If it's a host or
company you don't know, the address points at the wrong server. As a visitor,
try the address with or without `www`, or another network.

The sentence to look for is "This server could not prove that it is
`example.com`; its security certificate is from `…`". If the page says the site
uses HSTS instead, that line is hidden and you can't continue; use the
[command below](#if-its-your-site) to see the name.

| The certificate is from                   | What happened                                  | Go to                                                       |
| ----------------------------------------- | ---------------------------------------------- | ----------------------------------------------------------- |
| The same site, with or without `www`      | One of the two names isn't on the certificate  | [Add the name](#1-www-or-the-bare-domain-is-missing)        |
| `*.example.com`                           | A wildcard doesn't cover this name             | [Wildcards](#2-the-wildcard-doesnt-reach-this-name)         |
| Your old host, or a platform's own domain | DNS points at the wrong server                 | [Fix DNS](#3-dns-points-at-another-server)                  |
| Another site on your own server           | The web server picked the wrong certificate    | [Fix the server](#4-the-server-picks-the-wrong-certificate) |
| `localhost` or a name you typed yourself  | The certificate lists names in the wrong place | [Local names](#5-localhost-and-ip-addresses)                |
| A Wi-Fi login page, router or antivirus   | Something between you and the site answered    | [If the site isn't yours](#if-the-site-isnt-yours)          |

## If the site isn't yours

1. **Add or remove `www`** in the address. Many sites have a certificate for
   only one of the two.
2. **On public Wi-Fi, sign in first.** Open `http://example.com`, without the
   `s`. If a login page appears, finish it and try again.
3. **Try your phone's mobile data.** If the site works there, your network or
   an antivirus with HTTPS scanning is answering in its place.
4. **Look in the hosts file** for the name: `/etc/hosts` on macOS and Linux,
   `C:\Windows\System32\drivers\etc\hosts` on Windows.
5. If it fails everywhere, only the owner can fix it. Send them the "certificate
   is from" line.

Don't enter a password or card number after skipping this warning. Your browser
can't tell who is on the other end.

**Three common tips don't apply here.** A wrong clock gives
[ERR_CERT_DATE_INVALID](/articles/err-cert-date-invalid). A self-signed
certificate gives
[ERR_CERT_AUTHORITY_INVALID](/articles/err-cert-authority-invalid), even when its
name is wrong too, because Chrome reports that problem first. And clearing the
cache doesn't change which certificate the server sends.

## If it's your site

See which names the certificate covers, and where the name points:

```sh
openssl s_client -connect example.com:443 -servername example.com </dev/null 2>/dev/null \
  | openssl x509 -noout -text | grep -A1 'Subject Alternative Name'
dig +short example.com
dig +short www.example.com
```

If your server's address is in the `dig` output, fix the certificate (1, 2 or
4). If it isn't, fix DNS (3).

### 1. www or the bare domain is missing

`example.com` and `www.example.com` are two names, and the certificate needs
both. With certbot, list every name again, including the ones it already has:

```sh
sudo certbot --nginx -d example.com -d www.example.com
```

A redirect from one name to the other doesn't replace this. The browser checks
the certificate before it can read the redirect.

### 2. The wildcard doesn't reach this name

`*.example.com` covers one level. We checked the same three cases with
our own certificate:

| Address               | Covered by `*.example.com` |
| --------------------- | -------------------------- |
| `app.example.com`     | yes                        |
| `example.com`         | no                         |
| `api.app.example.com` | no                         |

Add `example.com` as a second name. For the deeper level, add that exact name or
`*.app.example.com`.

### 3. DNS points at another server

After a move, one record often still points at the old host, which answers with
its own certificate. Check A, AAAA and CNAME records, for the bare domain and
`www`. A forgotten AAAA record breaks the site only for visitors with IPv6.

Test the new server before you change DNS, with its address in the middle:

```sh
curl -I --resolve example.com:443:203.0.113.10 https://example.com/
```

On a hosting platform or CDN, add the domain in its settings too. Until it's
added there, many platforms answer with a certificate for their own name.

### 4. The server picks the wrong certificate

One server can hold many certificates and picks one by the name the browser
asks for. If no site matches, nginx uses the **first** `server` block for that
port. In our test, an unknown name got the first site's certificate.

- Check that the site has its own block, with this exact `server_name`,
  `listen 443 ssl` and its own `ssl_certificate`.
- Reload after a change: `sudo nginx -t && sudo systemctl reload nginx`.
- In Apache, `sudo apachectl -S` lists which site answers which name.

To stop nginx from sending a stranger's certificate, add a default block that
sends none:

```nginx
server {
    listen 443 ssl default_server;
    ssl_reject_handshake on;
}
```

Unknown names then fail with `ERR_SSL_UNRECOGNIZED_NAME_ALERT` in Chrome, which
says clearly that the name isn't set up.

### 5. localhost and IP addresses

Despite the error's name, Chrome ignores the certificate's Common Name. Since
version 58 it reads only the **Subject Alternative Name** list. Old guides that
set just the Common Name produce a certificate that some tools accept and Chrome
refuses:

| Certificate, trusted by the client | Address             | `curl` 8.7 | Node.js 26 | Python 3.15 |
| ---------------------------------- | ------------------- | ---------- | ---------- | ----------- |
| Common Name `localhost`, no list   | `https://localhost` | accepts    | accepts    | refuses     |
| `DNS:localhost, IP:127.0.0.1`      | `https://localhost` | accepts    | accepts    | accepts     |
| `DNS:127.0.0.1`                    | `https://127.0.0.1` | refuses    | refuses    | not tested  |

The last row is an easy mistake: an address needs an `IP:` entry, not `DNS:`.
For local work, [mkcert](https://github.com/FiloSottile/mkcert) makes a
certificate your computer trusts, with the list filled in:

```sh
mkcert -install
mkcert localhost 127.0.0.1 ::1
```

With OpenSSL only, add the list yourself, then trust `cert.pem` in your system:

```sh
openssl req -x509 -newkey rsa:2048 -nodes -days 30 \
  -keyout key.pem -out cert.pem -subj "/CN=localhost" \
  -addext "subjectAltName=DNS:localhost,IP:127.0.0.1"
```

An answer you'll often find says to turn on "Allow invalid certificates for
resources loaded from localhost" in `chrome://flags`. That flag is gone: we
looked for it in Chrome 159.

## The same error in other programs

| Program | What it says                                                                 |
| ------- | ---------------------------------------------------------------------------- |
| Firefox | `SSL_ERROR_BAD_CERT_DOMAIN`                                                  |
| `curl`  | `(60) SSL: no alternative certificate subject name matches target host name` |
| Node.js | `ERR_TLS_CERT_ALTNAME_INVALID`, with the names it found                      |
| Python  | `Hostname mismatch, certificate is not valid for '…'`                        |

Node.js is the most helpful one. It prints both sides, such as "Host: site.test.
is not in the cert's altnames: DNS:www.site.test".

## What we tested

On December 24, 2026, in Chrome 159 on a Mac:

| Test                                                         | Result                       |
| ------------------------------------------------------------ | ---------------------------- |
| A name two levels below a wildcard (`wrong.host.badssl.com`) | ERR_CERT_COMMON_NAME_INVALID |
| A name sent to another company's server                      | ERR_CERT_COMMON_NAME_INVALID |
| A public site opened by its IP address                       | ERR_CERT_COMMON_NAME_INVALID |
| A self-signed certificate                                    | ERR_CERT_AUTHORITY_INVALID   |
| An untrusted certificate that also has the wrong name        | ERR_CERT_AUTHORITY_INVALID   |

The wildcard, nginx and program tests used our own certificates on the same
computer. We didn't test Firefox, Apache, certbot or a wrong clock; those parts
follow the sources.

## Running the app on Gregale

On Gregale (we make it), each custom domain gets its own certificate, issued on
the first HTTPS request after the domain verifies. Add `example.com` and
`www.example.com` as two domains. The edge never answers with somebody else's
certificate, so if your domain shows this error, the name still points at
another server. Compare `dig +short` with the records `gregale domain doctor`
expects. See [custom domains](/docs/custom-domains).

Sources, checked on December 24, 2026: Chrome on
[removing Common Name matching](https://developer.chrome.com/blog/chrome-58-deprecations),
Chromium's [order of certificate errors](https://github.com/chromium/chromium/blob/main/net/cert/cert_status_flags.cc),
[RFC 9525](https://www.rfc-editor.org/rfc/rfc9525) on names and wildcards, nginx on
[choosing a server](https://nginx.org/en/docs/http/configuring_https_servers.html)
and [`ssl_reject_handshake`](https://nginx.org/en/docs/http/ngx_http_ssl_module.html#ssl_reject_handshake),
[certbot's options](https://eff-certbot.readthedocs.io/en/stable/using.html) and
Mozilla's [error list](https://hg.mozilla.org/projects/nss/raw-file/tip/lib/ssl/SSLerrs.h).
