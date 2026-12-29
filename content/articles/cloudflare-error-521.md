**Cloudflare shows error 521, "web server is down", when your origin server
refused Cloudflare's connection.** Either nothing is listening on the port
Cloudflare connects to, because the web server is stopped or crashed, or a
firewall at the origin actively rejects Cloudflare's IP addresses. Start the
web server, check it listens on the port your SSL mode uses, and allow all of
Cloudflare's IP ranges.

## If you're visiting the site

Cloudflare isn't blocking you, and nothing on your computer is wrong. The site's
own server turned Cloudflare away. A 521 isn't permanent: it goes away when the
owner starts the server or fixes its firewall. Try again later, and if you
report it, include the time and the Ray ID from the bottom of the page.

## Find the cause in two commands

Run both with your server's real IP address and your own domain.

**1. From your computer, go around Cloudflare:**

```sh
curl -sv --connect-timeout 10 --resolve example.com:443:203.0.113.10 \
  -o /dev/null https://example.com/
```

**2. On the server, see what is listening:**

```sh
sudo ss -ltnp | grep -E ':(80|443) '
```

| What you see                                | What it means                                                      | Go to                                                                   |
| ------------------------------------------- | ------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| `curl: (7)`, and `ss` prints nothing        | The web server isn't running                                       | [Start it](#1-the-web-server-isnt-running)                              |
| `curl: (7)`, and `ss` shows only port 80    | Nothing answers HTTPS, but your SSL mode needs it                  | [Match the port to the SSL mode](#2-the-port-doesnt-match-the-ssl-mode) |
| `curl: (7)`, and `ss` shows `127.0.0.1:443` | The server only accepts connections from itself                    | [Listen on every address](#3-the-server-listens-only-on-localhost)      |
| `curl` gets a page or any HTTP status       | The server works, and something rejects Cloudflare's addresses     | [Allow Cloudflare](#4-a-firewall-or-security-tool-blocking-cloudflare)  |
| `curl: (28)` after 10 seconds               | Your traffic is dropped, not refused. Cloudflare usually shows 522 | [Error 522](/articles/cloudflare-error-522)                             |

Test with `http://` and port 80 too if your SSL mode is Flexible.

## 521 vs 522 vs 523

| Code    | What Cloudflare got                 | Usual cause                                                               |
| ------- | ----------------------------------- | ------------------------------------------------------------------------- |
| **521** | A refused connection                | Web server stopped, or a firewall rejecting Cloudflare's IPs              |
| **522** | No answer to the connection attempt | A firewall silently dropping packets, an overloaded server, the wrong IP  |
| **523** | No route to the origin's address    | A network device with no route to the origin, or a wrong origin IP in DNS |

In firewall terms: a rule that **rejects** Cloudflare's traffic gives a 521,
while a rule that **drops** it gives a [522](/articles/cloudflare-error-522).

## Common causes

### 1. The web server isn't running

nginx, Apache or the app server stopped, crashed or failed to start after a
deploy or a reboot. On the server:

```sh
sudo systemctl status nginx
sudo ss -ltnp | grep -E ':(80|443) '
```

The first shows whether it's running and why it stopped; the second whether
anything listens on ports 80 and 443. Then start it and make sure it starts
again after a reboot:

```sh
sudo nginx -t                           # a typo in the config keeps nginx from starting
sudo systemctl enable --now nginx       # or apache2, httpd, caddy
sudo journalctl -u nginx -n 50          # if it stops again
```

If the log ends with the process being killed, the server ran out of memory.
Check with `sudo dmesg -T | grep -i 'killed process'`. A full disk also stops web
servers from starting: `df -h`.

### 2. The port doesn't match the SSL mode

Cloudflare connects on port 80 in **Flexible** mode and on port 443 in
**Full** and **Full (strict)**. An origin that only listens on 80, with
Cloudflare set to Full, refuses the connection. In Full modes the origin also
needs HTTPS on 443, with a Cloudflare Origin Certificate or another
certificate that meets the mode's rules.

Add HTTPS at the origin rather than switching to Flexible, which leaves the part
between Cloudflare and your server unencrypted. Create an Origin Certificate in
the dashboard under **SSL/TLS > Origin Server**, save both files on the server,
and add a `server` block:

```nginx
server {
    listen 443 ssl;
    listen [::]:443 ssl;
    server_name example.com www.example.com;
    ssl_certificate     /etc/ssl/cloudflare/example.com.pem;
    ssl_certificate_key /etc/ssl/cloudflare/example.com.key;
    location / { proxy_pass http://127.0.0.1:3000; }
}
```

If the port answers but the certificate is wrong, the error changes to
[525 or 526](/articles/cloudflare-error-525-526).

Also check the port in the address. Cloudflare passes on a few other ports, such
as 8080 and 8443, and connects to the same port on your server, unless an Origin
Rule changes it. A rule that points at a port where nothing listens gives a 521
as well.

### 3. The server listens only on localhost

An app started on `127.0.0.1` works when you test it on the server and refuses
everyone else. Put nginx or Caddy in front of it, or make it listen on
`0.0.0.0`. In Docker, publish the port: `-p 443:443` accepts outside connections,
and `-p 127.0.0.1:443:443` doesn't.

If the domain has an AAAA record as well as an A record, test that address too.
A server that listens only on IPv4 refuses connections to its IPv6 address.

### 4. A firewall or security tool blocking Cloudflare

Behind Cloudflare, every visitor's request reaches your server from one of
Cloudflare's IP addresses. A firewall that only allows certain addresses, or
a tool that bans by IP, such as fail2ban or a WordPress security plugin, can
end up refusing Cloudflare itself. Allow every range on
[Cloudflare's published IP list](https://developers.cloudflare.com/fundamentals/concepts/cloudflare-ip-addresses/)
in the server's firewall and in your cloud provider's security group, and make
sure they aren't rate limited. On Ubuntu with `ufw`:

```sh
for ip in $(curl -s https://www.cloudflare.com/ips-v4; echo; curl -s https://www.cloudflare.com/ips-v6); do
  sudo ufw allow proto tcp from "$ip" to any port 80,443
done
```

Look for a ban that already happened:

```sh
sudo fail2ban-client status                       # the list of jails
sudo fail2ban-client status nginx-limit-req       # the banned addresses in one jail
sudo iptables -L -n | grep -iE 'reject|drop'
```

Then stop it from coming back. Tell nginx to use the visitor's address, so tools
that read its log see visitors instead of Cloudflare. Repeat the first line for
each of Cloudflare's ranges:

```nginx
set_real_ip_from 173.245.48.0/20;
real_ip_header CF-Connecting-IP;
```

Add the same ranges to `ignoreip` in fail2ban's `jail.local`, and do bans in
Cloudflare instead, where the visitor's own address is known.

### 5. WordPress plugins and shared hosting

A security plugin can ban Cloudflare's addresses from inside WordPress or through
`.htaccess`. If you can't open the dashboard, switch the plugin off on the
server with `wp plugin deactivate PLUGIN_NAME`, or rename its folder in
`wp-content/plugins`. If the site comes back, turn it on again and set it to read
the visitor's address from the `CF-Connecting-IP` header.

On shared hosting you can't see the firewall. Send the host the error, the time
with its time zone and the address of the page, and ask whether they block or
rate limit Cloudflare's IP ranges.

## When you can't fix it right away

**Pause Cloudflare on Site**, under Advanced Actions on the domain's Overview
page, sends visitors straight to your server. It only helps when the server works
and Cloudflare alone is refused. It also shows your server's address and turns off
Cloudflare's certificate, so the server needs a certificate that browsers accept.

If the 521 comes and goes, something restarts the web server or bans Cloudflare
under load. Compare the times of the errors with the web server's log, the ban
list and your deploys. A deploy that stops the old version before the new one
listens gives a short 521 every time.

## Running the app on Gregale

On Gregale there's no web server of yours to keep running and no firewall to
open to Cloudflare: Gregale serves your app's custom domain itself. Point the
domain's record straight at Gregale; on a domain whose DNS is on Cloudflare,
set it to DNS only, because with Cloudflare's proxy on (an orange-clouded
record) Gregale can't get a certificate for it. See
[custom domains](/docs/custom-domains).

Deploys don't cause a gap either: Gregale starts the new version and moves traffic
to it once it answers. An app that scaled to zero isn't down: Gregale holds the
request while the app wakes and answers it then. When Gregale can't reach your app, it answers 503
with a stable code such as `app_unavailable` in the body and the
`X-Faas-Error-Code` header, and a request ID. See the
[503 guide](/articles/503-service-unavailable#how-gregale-reports-it) for each
code.

Without Cloudflare in front, a browser shows the same refusal as
[ERR_CONNECTION_REFUSED](/articles/err-connection-refused).

For every status code and when to send it, see the
[HTTP status codes reference](/articles/http-status-codes).

Sources: Cloudflare's [error 521](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-5xx-errors/error-521/),
[error 522](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-5xx-errors/error-522/)
and [error 523](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-5xx-errors/error-523/)
pages, its [5xx error reference](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-5xx-errors/)
and [IP address list](https://developers.cloudflare.com/fundamentals/concepts/cloudflare-ip-addresses/),
and its guides to [network ports](https://developers.cloudflare.com/fundamentals/reference/network-ports/),
[Origin Certificates](https://developers.cloudflare.com/ssl/origin-configuration/origin-ca/),
[visitor IP addresses](https://developers.cloudflare.com/support/troubleshooting/restoring-visitor-ips/restoring-original-visitor-ips/)
and [pausing Cloudflare](https://developers.cloudflare.com/fundamentals/manage-domains/pause-cloudflare/),
checked on 25 December 2026.
