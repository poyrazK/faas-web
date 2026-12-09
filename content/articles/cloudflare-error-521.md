**Cloudflare shows error 521, "web server is down", when your origin server
refused Cloudflare's connection.** Either nothing is listening on the port
Cloudflare connects to, because the web server is stopped or crashed, or a
firewall at the origin actively rejects Cloudflare's IP addresses. Start the
web server, check it listens on the port your SSL mode uses, and allow all of
Cloudflare's IP ranges.

A 521 is about the connection between Cloudflare and your server, so a
visitor can't fix it; only the site's owner or host can.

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
anything listens on ports 80 and 443.

### 2. The port doesn't match the SSL mode

Cloudflare connects on port 80 in **Flexible** mode and on port 443 in
**Full** and **Full (strict)**. An origin that only listens on 80, with
Cloudflare set to Full, refuses the connection. In Full modes the origin also
needs HTTPS on 443, with a Cloudflare Origin Certificate or another
certificate that meets the mode's rules.

### 3. A firewall or security tool blocking Cloudflare

Behind Cloudflare, every visitor's request reaches your server from one of
Cloudflare's IP addresses. A firewall that only allows certain addresses, or
a tool that bans by IP, such as fail2ban or a WordPress security plugin, can
end up refusing Cloudflare itself. Allow every range on
[Cloudflare's published IP list](https://developers.cloudflare.com/fundamentals/concepts/cloudflare-ip-addresses/)
in the server's firewall and in your cloud provider's security group, and make
sure they aren't rate limited.

## Find the cause

1. **Connect to the origin directly**, bypassing Cloudflare:

   ```sh
   curl -sv --resolve example.com:443:203.0.113.10 https://example.com/
   ```

   `Connection refused` from your own machine means the web server isn't
   listening or the firewall rejects everyone. A normal response means the
   origin works, and the block is specific to Cloudflare's addresses.

2. **Read the web server's error log** and the system log for a crash or a
   failed start.
3. **Check the firewall** (`ufw status`, `iptables -L`, the cloud security
   group) and any ban list for Cloudflare's ranges.

## Running the app on Gregale

On Gregale there's no web server of yours to keep running and no firewall to
open to Cloudflare: Gregale serves your app's custom domain itself. Point the
domain's record straight at Gregale; on a domain whose DNS is on Cloudflare,
set it to DNS only, because with Cloudflare's proxy on (an orange-clouded
record) Gregale can't get a certificate for it. See
[custom domains](/docs/custom-domains).

An app that scaled to zero isn't down: Gregale holds the request while the app
wakes and answers it then. When Gregale can't reach your app, it answers 503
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
checked on 8 December 2026.
