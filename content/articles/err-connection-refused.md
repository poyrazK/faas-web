**ERR_CONNECTION_REFUSED means your browser reached a machine and it said no at
once: nothing is listening on that port, or a firewall turned the connection
away.** On `localhost`, start your server and check the port. For a website, check
the address, turn the VPN off, and try your phone with Wi-Fi off. If it is refused
there too, the site's server is down or misconfigured, and only its owner can fix
it.

Chrome shows it as "This site can't be reached" and "refused to connect". The speed
is the clue. A refusal comes back in milliseconds, while
[ERR_CONNECTION_TIMED_OUT](/articles/err-connection-timed-out) often takes over a
minute.

| What you see                                   | Where the problem is             | Go to                                             |
| ---------------------------------------------- | -------------------------------- | ------------------------------------------------- |
| `localhost` or `127.0.0.1` refused             | Your dev server, port or address | [Fix it on localhost](#fix-it-on-localhost)       |
| `localhost` works, your phone or VM is refused | The server listens too narrowly  | [Which address](#2-match-the-address)             |
| One website refused on one network             | Your VPN, proxy or that network  | [If you're visiting](#if-youre-visiting-the-site) |
| One website refused on every network           | The server                       | [If it's your site](#if-its-your-site)            |

## Fix it on localhost

### 1. Check that something listens on the port

Use your own port in place of 3000:

```sh
lsof -nP -iTCP:3000 -sTCP:LISTEN          # macOS, Linux
ss -ltnp | grep 3000                      # Linux
netstat -ano | findstr :3000              # Windows
```

If nothing comes back, the server isn't running. Look at the terminal where you
started it: it may have crashed, or it may have picked another port because 3000
was taken. If another user started it, add `sudo` to the first command, or it
stays hidden.

### 2. Match the address

A server listens on an address as well as a port. `localhost`, `127.0.0.1` and
your computer's network address are three different things. We started a small
server on each address and opened it in Chrome:

| Server listens on  | `localhost` | `127.0.0.1` | `[::1]` | From another device |
| ------------------ | ----------- | ----------- | ------- | ------------------- |
| `127.0.0.1`        | Works       | Works       | Refused | Refused             |
| `localhost` (Node) | Works       | Refused     | Works   | Refused             |
| `::1`              | Works       | Refused     | Works   | Refused             |
| `0.0.0.0`          | Works       | Works       | Refused | Works               |
| `::`               | Works       | Works       | Works   | Works               |

The second row surprises people. On our Mac, Node.js turned `localhost` into the
IPv6 address `::1`, so `http://127.0.0.1:3000` was refused while
`http://localhost:3000` worked. If one of the two fails, try the other.

To open the site from a phone, a virtual machine or a container, listen on every
address, then use your computer's network address in the browser:

```sh
npx vite --host
flask run --host=0.0.0.0
uvicorn main:app --host 0.0.0.0 --port 8000
python manage.py runserver 0.0.0.0:8000
```

Do this on networks you trust: everyone on the same Wi-Fi can open it.

### 3. Check http, https and the port

- **No port in the address** means 80 for `http` and 443 for `https`. A dev
  server is on neither, so `https://localhost` is refused.
- **`https://` with the right port of a plain HTTP server** isn't refused. It
  gives [ERR_SSL_PROTOCOL_ERROR](/articles/err-ssl-protocol-error). Use `http://`.

### 4. In Docker

- **Publish the port:** `docker run -p 8080:3000 image`, or `ports:` in Compose.
  Open the first number in the browser. `EXPOSE` alone publishes nothing.
- **Listen on `0.0.0.0` inside the container.** A server on `127.0.0.1` can only be
  reached from inside that container.
- **From one container to another,** use the service name, such as `http://api:3000`.
  Inside a container, `localhost` is the container itself. For the version of this
  error that code prints, see [ECONNREFUSED](/articles/econnrefused).

## If you're visiting the site

1. **Check the address.** A wrong port, or an old bookmark with one, is enough.
2. **Open it on your phone** with Wi-Fi off. If it is refused there too, wait or
   tell the owner. Nothing on your computer will fix it.
3. **Turn off the VPN** and any proxy.
   - **Windows 11:** Settings > Network & internet > Proxy.
   - **macOS:** System Settings > Network > your network > Details > Proxies.
4. **Pause the firewall or antivirus** for one test, then turn it back on.
5. **Clear the DNS cache.** Your computer may still go to a server the site left.
   - **Windows:** `ipconfig /flushdns`
   - **macOS:** `sudo dscacheutil -flushcache`, then
     `sudo killall -HUP mDNSResponder`
   - **Phone:** turn airplane mode on and off.

Clearing cookies or the cache rarely helps, although many guides start with it.
The browser never got as far as the site.

## If it's your site

Test from a machine outside your network:

```sh
curl -v https://example.com
```

The output names the IP address and port it tried. First check that the address is
your server's. If it isn't, the DNS record still points at an old machine.

### 1. The web server isn't running

```sh
sudo systemctl status nginx
sudo journalctl -u nginx --since "1 hour ago"
sudo nginx -t
```

A typo in the config stops nginx from starting, and `nginx -t` names the line. If
the site broke after a reboot, the service was never set to start by itself:
`sudo systemctl enable --now nginx`.

### 2. Nothing listens on 443, or only on IPv4

`http://` works and `https://` is refused: the server has no HTTPS listener. Run
`sudo ss -ltnp` and look for `:443`.

If your domain also has an AAAA record, the server must listen on IPv6. Browsers
move on to IPv4, but some other clients stop at the refusal. Compare `curl -4` with
`curl -6`. In nginx both lines are needed:

```nginx
listen 443 ssl;
listen [::]:443 ssl;
```

### 3. The app listens on 127.0.0.1

That is right when a proxy on the same machine is in front, and wrong when visitors
connect to the app directly. In the `ss` output, `127.0.0.1:3000` is private and
`0.0.0.0:3000` or `*:3000` is open to all. Keep the app private and let nginx or
Caddy take ports 80 and 443.

When the proxy runs and the app behind it doesn't, visitors get a
[502](/articles/502-bad-gateway), not this error.

### 4. A firewall rejects the port

A firewall can drop a connection, which causes a timeout, or **reject** it, which
looks like a refusal. Check `sudo ufw status verbose` or `sudo iptables -L -n` for
`REJECT`, then allow 80 and 443. Cloud security groups drop, so they rarely cause
this error.

If only you see the refusal, your address may be banned. fail2ban's default action
is a `REJECT` rule, so a banned address is refused while everyone else gets the
site. On the server, `sudo fail2ban-client status` lists the jails, and
`sudo fail2ban-client set JAIL unbanip YOUR_IP` removes the ban.

### 5. The app crashes and restarts

Between a crash and the restart, the port is closed. When we killed a server in the
middle of a request, Chrome tried again by itself, found nothing listening and
showed ERR_CONNECTION_REFUSED. If the error comes and goes, look at the restart
count and at memory: [exit code 137](/articles/exit-code-137-oomkilled) means the
system killed the app.

## What we tested

On December 24, 2026, on a Mac, with Chrome 159, Firefox 155 and Node.js 26:

- **A closed port** was refused in about 10 milliseconds.
- **The address table above:** 20 combinations. "From another device" was tested
  with the computer's own network address, not with a second device.
- **`http://0.0.0.0:PORT`** in the address bar worked in Chrome on the Mac.
- **A proxy that isn't running** gives ERR_PROXY_CONNECTION_FAILED, so a dead proxy
  setting isn't the cause of this error.
- **Ports that Chrome blocks,** such as 6000, give ERR_UNSAFE_PORT even when a
  server is listening there.
- **curl** exits with code 7, and Node.js reports `ECONNREFUSED`.

We didn't test Windows, Docker or a rejecting firewall. Those parts follow the
pages in the sources.

## Similar errors

| Error                                                          | Meaning                                    |
| -------------------------------------------------------------- | ------------------------------------------ |
| [ERR_CONNECTION_TIMED_OUT](/articles/err-connection-timed-out) | Nothing answered at all                    |
| [ERR_CONNECTION_RESET](/articles/err-connection-reset)         | It connected, then the connection was cut  |
| [ERR_NAME_NOT_RESOLVED](/articles/err-name-not-resolved)       | The name has no address                    |
| [ERR_EMPTY_RESPONSE](/articles/err-empty-response)             | It connected and got no answer             |
| [ECONNREFUSED](/articles/econnrefused)                         | The same refusal in Node.js and other code |

## Running the app on Gregale

On Gregale (we make it), the browser connects to the edge, which always listens on
ports 80 and 443. An app that is asleep isn't refused either: Gregale holds the
request while the app wakes, and a browser sees
[a short waking page](/docs/scale-to-zero-wake-page) if that takes more than 1.5
seconds. So a refusal on an app's domain almost always means the name points
somewhere else. Compare `dig +short` with the records `gregale domain doctor`
expects.

Your app must listen on `0.0.0.0` and on the port in `$PORT`. To check an image
before you deploy it, `gregale doctor --image IMAGE --boot` starts it on your
computer and names the mistake, such as a server on `127.0.0.1`; see
[booting an image locally](/docs/container-compatibility#boot-the-image-locally-before-deploying).
If a running app can't be reached, the visitor gets a
[503 with a code](/articles/503-service-unavailable#how-gregale-reports-it), not a
browser error.

Sources, checked on December 24, 2026: Chromium's
[network error list](https://github.com/chromium/chromium/blob/main/net/base/net_error_list.h)
and [blocked ports](https://github.com/chromium/chromium/blob/main/net/base/port_util.cc),
[Docker port publishing](https://docs.docker.com/engine/network/port-publishing/),
[Vite's `--host`](https://vite.dev/config/server-options.html),
[Flask's `--host`](https://flask.palletsprojects.com/en/stable/quickstart/),
[Django's `runserver`](https://docs.djangoproject.com/en/5.2/ref/django-admin/),
fail2ban's
[default iptables action](https://github.com/fail2ban/fail2ban/blob/master/config/action.d/iptables.conf),
the [iptables `REJECT` target](https://man7.org/linux/man-pages/man8/iptables-extensions.8.html),
the [ss manual page](https://man7.org/linux/man-pages/man8/ss.8.html) and
[curl's exit codes](https://curl.se/libcurl/c/libcurl-errors.html).
