**`[SSL: CERTIFICATE_VERIFY_FAILED] certificate verify failed` means Python
could not build a trusted chain from the server's certificate to a root it
knows.** The words after the colon say why. `unable to get local issuer
certificate` means either Python has no CA bundle to check against, or the
server left out an intermediate certificate. Find out which before you change
anything:

```sh
python3 -c "import ssl; print(ssl.get_default_verify_paths())"
echo | openssl s_client -connect api.example.com:443 -servername api.example.com 2>/dev/null \
  | grep -E 'Verify return code|^ *[0-9] s:'
```

If the first command points at a file that doesn't exist, the machine is
missing its CA bundle. If `openssl` lists only certificate `0` and ends with
`21 (unable to verify the first certificate)`, the server's chain is
incomplete. Browsers often hide that by fetching the missing intermediate
themselves. Python doesn't.

| End of the message                                    | What it means                                                 | Fix                                                                  |
| ----------------------------------------------------- | ------------------------------------------------------------- | -------------------------------------------------------------------- |
| `unable to get local issuer certificate`              | No CA bundle, or the server sent no intermediate certificate  | Install CA certificates, or fix the server's chain                   |
| `self-signed certificate in certificate chain`        | The chain ends at a root your bundle doesn't trust            | Add that root (company proxy, private CA) to the bundle you use      |
| `self-signed certificate`                             | The server's own certificate is self-signed                   | Trust that one certificate explicitly, or give the server a real one |
| `certificate has expired`                             | The server's certificate, or one in its chain, is out of date | Renew it on the server; check the client's clock too                 |
| `Hostname mismatch, certificate is not valid for '…'` | The certificate doesn't name the host you connected to        | Use the name on the certificate, or reissue it with the right names  |

These are the exact endings Python 3.15 printed on 18 December 2026 when
connecting to the matching test hosts at badssl.com. `requests` wraps the
same error:

```text
requests.exceptions.SSLError: HTTPSConnectionPool(host='untrusted-root.badssl.com', port=443):
Max retries exceeded with url: / (Caused by SSLError(SSLCertVerificationError(1,
'[SSL: CERTIFICATE_VERIFY_FAILED] certificate verify failed: self-signed certificate in certificate chain (_ssl.c:1144)')))
```

Don't fix any of these with `verify=False` or an unverified SSL context. Code
like that tends to reach production, where it accepts any certificate.

## Common causes

### 1. The machine or image has no CA bundle

Python's `ssl` module uses the CA file OpenSSL was built to look for, so the
bundle comes from the operating system or the Python distribution. Python from
the python.org installer on macOS ships without one until you run
`Install Certificates.command` from its Applications folder. Container images
built `FROM scratch`, or trimmed by hand, have none at all. On Debian, Ubuntu
and Alpine install the package:

```dockerfile
# Debian or Ubuntu base
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates \
 && rm -rf /var/lib/apt/lists/*
# Alpine base
RUN apk add --no-cache ca-certificates
```

The official `python` images on Docker Hub already include the package in
their slim and Alpine variants.

### 2. The server doesn't send its intermediate certificate

A server must send its own certificate plus the intermediates up to a root.
When it sends only the first one, a browser may still load the page. Python
and curl fail with `unable to get local issuer certificate`. If you run the
server, serve the full chain file (`fullchain.pem` from Let's Encrypt, not
`cert.pem`). If you don't, report it to whoever does. Copying the
intermediate into your own bundle works until they renew.

### 3. A company proxy re-signs HTTPS

Network TLS inspection replaces each site's certificate with one signed by
the company's root, and Python reports `self-signed certificate in
certificate chain`. Add that root to the bundle your code uses instead of
turning verification off. Two ways:

```sh
# Point OpenSSL-based clients at a bundle that includes the company root
export SSL_CERT_FILE=/etc/ssl/certs/company-bundle.pem
# requests reads its own variable
export REQUESTS_CA_BUNDLE=/etc/ssl/certs/company-bundle.pem
```

Or use the operating system's trust store, where IT usually installs the root
already:

```python
import truststore
truststore.inject_into_ssl()   # call once, before making connections
```

With an empty `SSL_CERT_FILE`, `urllib` failed on 18 December 2026 until
`truststore.inject_into_ssl()` was added. Then the same request returned 200
using the macOS keychain.

### 4. `requests` uses its own bundle

`requests` verifies against `certifi`'s copy of the Mozilla roots, not the
system store, so a root you added to the operating system doesn't help it.
Set `REQUESTS_CA_BUNDLE` or pass `verify="/path/to/bundle.pem"`. Make sure the
file exists and holds PEM certificates. An empty or wrong file fails
differently, with `[X509: NO_CERTIFICATE_OR_CRL_FOUND]`.

### 5. The certificate really is wrong

`certificate has expired` and `Hostname mismatch` usually mean exactly that.
Check the dates and names with `openssl s_client` as above, or with
`openssl x509 -noout -dates -subject -ext subjectAltName` on the file. If the
dates look valid, check the client's clock. A machine set years in the past
or future rejects valid certificates.

## Where Python finds CA certificates

Checked 18 December 2026.

| Environment                                | CA bundle Python's `ssl` module uses                                        |
| ------------------------------------------ | --------------------------------------------------------------------------- |
| python.org installer on macOS              | None until `Install Certificates.command` installs `certifi`'s bundle       |
| Homebrew Python on macOS                   | Homebrew OpenSSL's `cert.pem` (`/opt/homebrew/etc/openssl@4/cert.pem` here) |
| Debian or Ubuntu, `python:3.x-slim` images | The system bundle from `ca-certificates`                                    |
| `python:3.x-alpine` images                 | The system bundle; the image installs `ca-certificates`                     |
| `FROM scratch` or a hand-trimmed image     | Nothing unless you copy a bundle in                                         |
| `requests`, in any of these                | `certifi`, unless `REQUESTS_CA_BUNDLE` or `verify=` says otherwise          |

## Running a Python app on Gregale

- **Test from where the app runs.** `gregale app exec` starts a fresh VM from
  the live deployment with its environment and secrets, so it uses the same
  CA bundle and variables as the app:

  ```sh
  gregale app exec my-api -- python -c "import urllib.request; print(urllib.request.urlopen('https://api.example.com/').status)"
  ```

- **Your own Dockerfile needs `ca-certificates`.** An image built from scratch
  or trimmed by hand fails the same way on Gregale as anywhere else. Install
  the package as shown above.
- **A blocked connection isn't a certificate error.** Gregale drops outbound
  connections it doesn't allow, such as private address ranges and port 25,
  so they time out. A `CERTIFICATE_VERIFY_FAILED` means the TLS handshake
  happened. `gregale app APP_ID network blocked --since 24h` lists the
  attempts Gregale blocked.

Related: [x509: certificate signed by unknown authority](/articles/x509-certificate-signed-by-unknown-authority)
for Go, [ERR_CERT_AUTHORITY_INVALID](/articles/err-cert-authority-invalid) in
browsers, and [ERR_CERT_DATE_INVALID](/articles/err-cert-date-invalid).

Sources: Python's [`ssl` module](https://docs.python.org/3/library/ssl.html)
and [macOS notes](https://docs.python.org/3/using/mac.html),
[Requests SSL verification](https://requests.readthedocs.io/en/latest/user/advanced/#ssl-cert-verification),
[truststore](https://truststore.readthedocs.io/), and the official
[`python` image Dockerfiles](https://github.com/docker-library/python), checked
18 December 2026. The messages and the `truststore` result were reproduced
with Python 3.15, OpenSSL 4.1 and requests 2.34 against
[badssl.com](https://badssl.com/) the same day.
