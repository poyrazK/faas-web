**`Expected response code 220 but got an empty response` means your mail
library connected to the SMTP server and read nothing where the server's
greeting should be.** An SMTP server starts every session by sending a line
that begins with `220`. When the read returns nothing, the connection was
closed straight away, the client and server disagree about TLS, or a
firewall sits between them. The message comes from Swift Mailer, the mailer
in Laravel 8 and older; Symfony Mailer, used by Laravel 9 and later, words
the same failure as `Expected response code "220" but got empty code.`

Test the greeting yourself from the machine that sends the mail, using the
same host and port as your app:

```sh
# Port 587 or 25: plain connection, then STARTTLS
openssl s_client -connect smtp.example.com:587 -starttls smtp -crlf -quiet

# Port 465: TLS from the first byte
openssl s_client -connect smtp.example.com:465 -crlf -quiet
```

A working server prints a line like `220 smtp.example.com ESMTP` within a
second or two. Type `QUIT` to leave without sending anything. No greeting,
an immediate disconnect or a long wait tells you which cause below applies.

## What causes an empty greeting

We ran four local SMTP fixtures and connected to each with PHP 8.6
(reading the greeting the way Swift Mailer does) and Python 3.15's `smtplib`,
with a 5-second timeout:

| Fixture                                                     | PHP read of the greeting                               | Python `smtplib`                                         |
| ----------------------------------------------------------- | ------------------------------------------------------ | -------------------------------------------------------- |
| Server accepts, then closes                                 | `false`, end of stream, at once                        | `SMTPServerDisconnected: Connection unexpectedly closed` |
| Port expects TLS first (like 465); client speaks plain SMTP | `false`, timed out after 5.0 s                         | `Connection unexpectedly closed: timed out` after 5.0 s  |
| Port expects plain SMTP; client starts TLS                  | Connection fails: `SSL routines::wrong version number` | `SSLError: [SSL: WRONG_VERSION_NUMBER]`                  |
| Server greets after 8 seconds                               | `false`, timed out after 5.0 s                         | `Connection unexpectedly closed: timed out`              |
| Working server                                              | `220 fixture ESMTP`                                    | `ehlo` returned `250`                                    |

For comparison, a port with nothing listening fails at connect with
`Connection refused`, and a port behind a firewall that drops packets fails
at connect with a timeout. The empty greeting is specific to "a TCP
connection opened, then no `220` arrived".

## Common causes

### 1. Plain SMTP on the implicit TLS port

Port 465 expects a TLS handshake before any SMTP is spoken. A client that
connects in plain text waits for a greeting while the server waits for a
TLS hello, and the read times out empty.

In Laravel 8 and older, the classic trigger is `MAIL_PORT=465` with
`MAIL_ENCRYPTION=tls`. In Swift Mailer, `tls` means connect in plain text
and upgrade with `STARTTLS`; implicit TLS is `ssl`. Current Laravel picks
the `smtps` scheme for port 465 when `MAIL_SCHEME` is empty, and Symfony
Mailer turns TLS on for port 465 by itself, so on Laravel 9 and later this
cause usually means a provider's implicit-TLS port other than 465 used with
`MAIL_SCHEME=smtp`.

Match the port and the mode:

| Port | Mode                                             | Laravel 9 and later                    | Laravel 8 and older   |
| ---- | ------------------------------------------------ | -------------------------------------- | --------------------- |
| 465  | TLS from the start (implicit TLS)                | `MAIL_SCHEME=smtps`, or leave it empty | `MAIL_ENCRYPTION=ssl` |
| 587  | Plain, then upgraded with `STARTTLS`             | `MAIL_SCHEME=smtp`, or leave it empty  | `MAIL_ENCRYPTION=tls` |
| 25   | Server-to-server relay; usually blocked for apps | Avoid                                  | Avoid                 |

Symfony Mailer also tries `STARTTLS` on other ports when the server offers
it. The opposite mismatch, TLS on a plain port, fails with
`wrong version number` instead of an empty response.

### 2. The provider closes the connection

Some providers accept the TCP connection and close it at once: when your
IP isn't allowed, when you've hit a connection limit, or when the account
isn't allowed to relay. The read returns end of stream immediately. Check
your provider's dashboard and its list of allowed sending IPs.

### 3. A firewall or the hosting platform intercepts the port

Many clouds block outbound mail ports to stop spam. A drop shows up as a
connect timeout; an intercepting proxy or antivirus that accepts the
connection and then says nothing shows up as an empty greeting. The table
below lists what each platform blocks.

### 4. The server is slow to greet

Some servers delay the greeting on purpose to catch spam bots, and an
overloaded relay can be slow. If the greeting arrives after your client's
timeout, you see the empty-response error. Laravel's `timeout` setting under
the `smtp` mailer controls this; leave it `null` for the library default or
raise it if your provider documents a slow greeting.

### 5. The wrong host

`MAIL_HOST` pointing at a web host, a load balancer or `127.0.0.1` inside a
container can accept a TCP connection on the port without speaking SMTP.
Laravel's default `.env` uses `MAIL_HOST=127.0.0.1` and `MAIL_PORT=2525`
for a local mail catcher; production needs your provider's values.

## Which platforms block mail ports

Checked 19 December 2026:

| Platform              | Port 25                                                                       | Ports 465 and 587                                       |
| --------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------- |
| AWS EC2               | Blocked to public IPv4 and IPv6 addresses by default; you can request removal | Not covered by the port 25 rule                         |
| Google Compute Engine | Blocked to external addresses                                                 | Allowed                                                 |
| Azure VMs             | Blocked, except for Enterprise Agreement and MCA-E subscriptions              | 587 not blocked                                         |
| DigitalOcean Droplets | Blocked                                                                       | Blocked                                                 |
| Render                | Blocked for all services                                                      | Blocked on free web services                            |
| Railway               | SMTP only on the Pro plan and above                                           | SMTP only on the Pro plan and above                     |
| Gregale               | Closed on every plan (as is 2525)                                             | Open only to destinations on the app's egress allowlist |

The usual fallback, and the one Railway and Gregale document, is a
transactional email service's HTTPS API. It avoids the port question
entirely.

## Sending mail from Gregale

Port 25 and port 2525 are [closed on every plan](/docs/egress-denylist),
including to allowlisted destinations, so Laravel's default
`MAIL_PORT=2525` won't work on Gregale. Ports 465 and 587 reach only the
destinations on your app's egress allowlist. You have two options:

- **Use your provider's HTTP API.** It works on every plan and needs no
  allowlist. Laravel ships mailers for Postmark, Resend and Amazon SES that
  use their APIs.
- **Allowlist the provider's SMTP addresses** (Hobby plan and up, 8, 16 or
  64 entries by plan), then use port 465 or 587:

  ```sh
  gregale app egress-allowlist add 203.0.113.10/32
  ```

  An allowlist changes all outbound traffic, not just mail: once it exists,
  every destination that isn't on it is refused, hostnames included. List
  every service the app calls. Mail providers that change their sending IPs
  make this harder to keep right than the HTTP API.

When mail doesn't arrive, check whether Gregale refused the connection:

```sh
gregale app my-api network blocked --since 7d
```

```text
tcp 198.51.100.25:25  mail_port  attempts=3  last=2026-11-29T11:59:00Z
  why: Port 25 (SMTP) is closed on every plan.
  fix: Send mail through your provider's submission port 465 or 587 and allowlist the provider, or use its HTTP API.
  run: gregale app APP_ID egress-allowlist add <provider-cidr>
```

`gregale app my-api network doctor` warns when anything was blocked in the
last 24 hours. See [networking](/docs/networking#see-what-was-blocked).

Related: [ETIMEDOUT](/articles/etimedout),
[ECONNREFUSED](/articles/econnrefused),
[restrict outbound traffic with an egress allowlist](/articles/restrict-outbound-traffic-egress-allowlist)
and [host a Laravel app with a queue worker and database](/articles/host-laravel-app-queue-worker-database).

Sources: Swift Mailer's [`AbstractSmtpTransport`](https://github.com/swiftmailer/swiftmailer/blob/master/lib/classes/Swift/Transport/AbstractSmtpTransport.php),
Swift Mailer's [`EsmtpTransport`](https://github.com/swiftmailer/swiftmailer/blob/master/lib/classes/Swift/Transport/EsmtpTransport.php),
Symfony Mailer's [`SmtpTransport`](https://github.com/symfony/symfony/blob/8.3/src/Symfony/Component/Mailer/Transport/Smtp/SmtpTransport.php)
and [`EsmtpTransport`](https://github.com/symfony/symfony/blob/8.3/src/Symfony/Component/Mailer/Transport/Smtp/EsmtpTransport.php),
Laravel's [`config/mail.php`](https://github.com/laravel/laravel/blob/13.x/config/mail.php)
and [`MailManager`](https://github.com/laravel/framework/blob/13.x/src/Illuminate/Mail/MailManager.php),
the [AWS EC2 port 25 restriction](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-resource-limits.html),
Google Cloud's [sending mail from a VM](https://cloud.google.com/compute/docs/tutorials/sending-mail),
Azure's [outbound SMTP troubleshooting](https://learn.microsoft.com/en-us/azure/virtual-network/troubleshoot-outbound-smtp-connectivity),
DigitalOcean's [SMTP FAQ](https://docs.digitalocean.com/support/why-is-smtp-blocked/),
Render's [free instance limits](https://render.com/docs/free) and Railway's
[outbound networking](https://docs.railway.com/reference/outbound-networking),
checked 19 December 2026. Fixture results reproduced locally with PHP 8.6.0,
Python 3.15.0 and OpenSSL 4.1.1.
