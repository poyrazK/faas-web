**A 421 Misdirected Request means the request reached a server over a
connection that can't serve the hostname it asked for.** It usually comes
from HTTPS: the TLS handshake picked one site by its SNI name, or picked the
default site because no SNI was sent, and the request's `Host` header named a
different site with different TLS settings. The server refuses rather than
answer one site's request with another site's security settings. HTTP lets
a client retry a 421 on a new connection, so a browser that reused a
connection can recover on its own. A reverse proxy or script that doesn't
retry passes the 421 on, which is where it usually shows up.

To test a server, open a connection for one name and ask for another:

```bash
curl -sk --resolve a.example.com:443:203.0.113.10 \
  https://a.example.com/ -H "Host: b.example.com" -o /dev/null -w "%{http_code}\n"
```

RFC 9110 defines 421 for a request "directed at a server that is unable or
unwilling to produce an authoritative response for the target URI", and lets
the client retry over a different connection, whether or not the method is
idempotent. A proxy must not generate it.

## What we saw

We ran Apache 2.4.66 with two HTTPS sites, `a.test` (the first, default
site) and `b.test`, on one address, and sent requests with curl 8.7.1 on
19 December 2026:

| Connection opened for  | `Host` header | Certificates                                          | Result                   |
| ---------------------- | ------------- | ----------------------------------------------------- | ------------------------ |
| `b.test`               | `b.test`      | One per site                                          | 404 from site b (served) |
| `a.test`               | `b.test`      | One per site                                          | **421**                  |
| No SNI (an IP address) | `a.test`      | One per site                                          | 404 from site a (served) |
| No SNI (an IP address) | `b.test`      | One per site                                          | **421**                  |
| `a.test`               | `b.test`      | One certificate covering both, same settings          | 404 from site b (served) |
| `a.test`               | `b.test`      | Same certificate, site b asks for client certificates | **421**                  |
| `a.test`               | `b.test`      | One per site, `SSLVHostSNIPolicy authonly`            | 404 from site b (served) |

The 404s mean the request was served: the test sites had no index page.
Each 421 body read "The client needs a new connection for this request as
the requested host name does not match the Server Name Indication (SNI) in
use for this connection." Apache's error log named the mismatch:

```text
AH02032: Hostname a.test (default host as no SNI was provided) and hostname b.test provided via HTTP have no compatible SSL setup for policy 'secure'
```

## Common causes

### 1. A reverse proxy connects to an HTTPS backend without the right SNI

This is the most common 421 behind a proxy. nginx's
`proxy_ssl_server_name` is `off` by default, so `proxy_pass https://...`
sends no SNI. The backend falls back to its default site, sees a `Host`
header for another site, and answers 421. Turning SNI on isn't enough when
the proxy also forwards the client's `Host`: by default nginx sends the
upstream's name as SNI (`proxy_ssl_name $proxy_host`), which may still differ
from the `Host` header. Send the same name in both:

```nginx
location / {
    proxy_pass https://backend;
    proxy_set_header Host $host;
    proxy_ssl_server_name on;
    proxy_ssl_name $host;
}
```

### 2. Apache's SNI check got stricter

Apache 2.4.64 fixed CVE-2025-23048, where a client trusted by one HTTPS site
could reach another site with different client-certificate rules by resuming
a TLS 1.3 session. Apache 2.4.66 added `SSLVHostSNIPolicy` to control how
strictly it compares the site chosen by SNI with the site named by `Host`.
Checked 19 December 2026:

| `SSLVHostSNIPolicy` | Different site, same TLS settings | Different certificate, cipher or protocol settings | Different client-certificate settings         |
| ------------------- | --------------------------------- | -------------------------------------------------- | --------------------------------------------- |
| `strict`            | 421                               | 421                                                | 421                                           |
| `secure` (default)  | Allowed                           | 421                                                | 421                                           |
| `authonly`          | Allowed                           | Allowed                                            | 421                                           |
| `insecure`          | Allowed                           | Allowed                                            | Allowed, and may be exposed to CVE-2025-23048 |

Fix the SNI the client or proxy sends first. Relax the policy to `authonly`
only if the sites differ in certificates alone, never in client-certificate
rules.

### 3. HTTP/2 connection reuse across hostnames

HTTP/2 lets a browser reuse one connection for several hostnames when the
certificate covers them all, for example a wildcard or a certificate with
several names, and they resolve to the same address. If the server
configures those names differently, the reused connection reaches a site
that won't serve it, and the server answers 421 so the browser opens a new
connection. RFC 9113 names this case and notes TLS-terminating middleboxes
that route by SNI can cause it too. nginx has sent 421 here since 1.11.0,
which its changelog ties to client certificates.

### 4. A CDN or load balancer routes by SNI

A load balancer or CDN that picks a backend from the SNI name, and then
forwards a request whose `Host` names another site, can deliver it to the
wrong backend. The fix is the same as for a proxy: keep SNI and `Host` the
same for each request, or answer 421 so clients retry.

## On Gregale

Gregale ends TLS at its edge and gives each [custom domain](/docs/custom-domains)
its own certificate, issued on the first HTTPS connection once DNS points at
Gregale. With a wildcard domain (Pro and Scale), each subdomain gets its own
certificate on its first HTTPS connection. Point the name straight at
Gregale: if a CDN or proxy, such as an orange-clouded Cloudflare record,
answers for the domain, Gregale can't obtain a certificate for it. Check a
domain's DNS, certificate state and route without changing anything:

```sh
gregale domain doctor app.example.com
```

Gregale's API errors use Problem Details JSON with a stable `code`, and its
[error code reference](/docs/error-codes) lists `misdirected_request` for
HTTP 421.

Related: [ERR_HTTP2_PROTOCOL_ERROR](/articles/err-http2-protocol-error),
[ERR_CERT_COMMON_NAME_INVALID](/articles/err-cert-common-name-invalid),
[custom domain stuck on pending DNS or SSL](/articles/custom-domain-stuck-pending-dns-ssl) and
[HTTP status codes](/articles/http-status-codes).

Sources: [RFC 9110 §15.5.20](https://www.rfc-editor.org/rfc/rfc9110#section-15.5.20),
[RFC 9113 §9.1.1](https://www.rfc-editor.org/rfc/rfc9113#section-9.1.1),
Apache's [mod_ssl](https://httpd.apache.org/docs/2.4/mod/mod_ssl.html#sslvhostsnipolicy),
[2.4 security fixes](https://httpd.apache.org/security/vulnerabilities_24.html) and
[changelog](https://downloads.apache.org/httpd/CHANGES_2.4), and nginx's
[proxy module](https://nginx.org/en/docs/http/ngx_http_proxy_module.html) and
[changes](https://nginx.org/en/CHANGES), checked 19 December 2026. Responses
reproduced locally with Apache 2.4.66 and curl 8.7.1.
