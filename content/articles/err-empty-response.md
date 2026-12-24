**ERR_EMPTY_RESPONSE means the server took your connection and then closed it
without sending a single byte.** Chrome shows it as "This page isn't working.
example.com didn't send any data." If only one site does it, the problem is
nearly always on that site: its server crashed or was told to hang up. If many
sites do it, look at your VPN, antivirus or network. If it's your own app on
`localhost`, the process most likely died during the request, or you used
`http://` on an HTTPS port.

## Is it you or the site?

| What you see                                                  | Where the problem is                                         |
| ------------------------------------------------------------- | ------------------------------------------------------------ |
| One site fails, on your phone's mobile data as well           | The site. Only its owner can fix it                          |
| One site fails in your browser, but works in a private window | Your cookies for that site, or an extension                  |
| One site fails at home and works on mobile data               | Your network, VPN or router, or the site blocks your address |
| Many sites fail                                               | Your VPN, proxy, antivirus or router                         |
| `localhost` or your own server fails                          | [Your app](#if-its-your-site-or-app)                         |

## If you're visiting the site

Try these in order and stop when the page loads:

1. **Reload once.** If the server crashed on your request, it may already be back.
2. **Open the page in a private window.** If it works there, clear the cookies for
   that site, and turn extensions off one at a time.
3. **Turn off your VPN or proxy.**
4. **Pause the web protection in your antivirus** for a moment. Some products
   check HTTPS pages by sitting between you and the site. Turn it back on
   after the test.
5. **Try another network**, such as your phone's hotspot. If that works, restart
   the router.
6. **Still failing?** Tell the site's owner the address and the time.

Resetting the browser or your computer's network settings is the last resort, and
rarely helps when only one site fails.

## If it's your site or app

Start with one question: what does a program other than the browser see?

```sh
curl -v https://example.com/the-page
```

We built small servers that fail in different ways on 24 December 2026, and
noted what curl said about each:

| What the server did                                      | curl's message                                    | Exit code |
| -------------------------------------------------------- | ------------------------------------------------- | --------- |
| Read the request and closed the connection               | `Empty reply from server`                         | 52        |
| A Node.js process crashed in the handler                 | `Empty reply from server`                         | 52        |
| A Node.js server closed the socket after its own timeout | `Empty reply from server`                         | 52        |
| nginx with `return 444`                                  | `Empty reply from server`                         | 52        |
| `http://` sent to a Node.js HTTPS port                   | `Empty reply from server`                         | 52        |
| `http://` sent to a Python HTTPS port                    | `Recv failure: Connection reset by peer`          | 56        |
| Reset the connection                                     | `Recv failure: Connection reset by peer`          | 56        |
| Sent the headers and half the page, then closed          | `transfer closed with 96 bytes remaining to read` | 18        |
| Nothing running on the port                              | `Couldn't connect to server`                      | 7         |

Only exit code 52 is this error. For 56 see
[ERR_CONNECTION_RESET](/articles/err-connection-reset), and for 7 see
[ERR_CONNECTION_REFUSED](/articles/err-connection-refused). If curl gets a normal
page while the browser fails, compare cookies: curl sends none.

### 1. The app crashed during the request

This is the usual cause. Look for a restart at that moment: `docker ps`
(a recent start under STATUS), `kubectl get pods` (RESTARTS), or
`journalctl -u your-service`. Then read the last lines before it.

Two kinds of crash hide well:

- **An uncaught error in Node.js ends the whole process.** That includes an error
  in an `async` handler in Express 4, where you would expect a 500. In our test
  one request to such a handler got an empty reply, and every request after it
  was refused. Express 5 answers with a 500 instead; see
  [500 Internal Server Error](/articles/500-internal-server-error#not-every-crash-becomes-a-500).
- **The system killed it for using too much memory.** There's no error in the app's
  own log. Look for exit code 137, or for `Out of memory` in `dmesg`; see
  [exit code 137](/articles/exit-code-137-oomkilled).

### 2. HTTP and HTTPS are mixed up

`http://localhost:8443` on a port that speaks HTTPS gives an empty reply or a
reset with many servers. nginx is kinder and answers 400, "The plain HTTP request
was sent to HTTPS port". Use the right scheme in the address, and check the same
thing in your proxy: `proxy_pass http://…` to an app that listens with HTTPS
fails the same way.

### 3. The app only listens inside its container

You published a port with `docker run -p 3000:3000`, and `localhost:3000` still
gives an empty response or a reset. Docker accepts the connection on your
machine, then finds nobody to hand it to, because the app inside listens on
`127.0.0.1`. Make it listen on `0.0.0.0`:

```sh
uvicorn main:app --host 0.0.0.0 --port 3000
flask run --host 0.0.0.0 --port 3000
```

In Node.js, `server.listen(3000)` is right, and
`server.listen(3000, "127.0.0.1")` isn't. Check the port as well: the number
after the colon must be the one the app uses.

### 4. A timeout inside the server closes the connection

Some servers close a slow request without an answer. In Node.js,
`server.setTimeout(ms)` does it, and so does a worker that Gunicorn kills after its
`--timeout` (30 seconds by default). If the empty response always comes after the
same number of seconds, look for a setting with that number.

### 5. A rule tells the server to hang up

nginx closes the connection without a word when it meets `return 444`. Many
ready-made configurations use it against bots and for unknown hostnames. Search
for it, and check that your domain is in a `server_name`:

```sh
sudo nginx -T | grep -n -B5 'return 444'
```

A 444 in nginx's access log is the proof. Firewalls and bot filters can do the
same, often only for some countries or for programs such as curl.

### 6. The request is too large

Very large cookies make some servers hang up. The page then fails in one browser
profile and works in a private window. Most answer properly, though: with a 20 KB
cookie Node.js sent [431](/articles/request-header-or-cookie-too-large), and nginx
sent 400 for 40 KB.

## Stop visitors from seeing it

Put a reverse proxy in front of the app. When the app hangs up, the proxy still
answers. In our test nginx turned the same empty reply into a
[502 Bad Gateway](/articles/502-bad-gateway), which has a status your monitoring
can count. Behind Cloudflare it becomes a
[520](/articles/cloudflare-error-520). Let a process manager restart the app when it
crashes, and check your site from outside: a check that only counts status codes
may miss a reply that has none.

## The same failure in other programs

| Program                    | What it says                                                          |
| -------------------------- | --------------------------------------------------------------------- |
| Chrome, Edge, Brave, Opera | `ERR_EMPTY_RESPONSE` (error -324 in Chromium)                         |
| curl                       | `Empty reply from server`, exit code 52                               |
| Node.js                    | [`socket hang up`, `ECONNRESET`](/articles/econnreset-socket-hang-up) |
| Python                     | `Remote end closed connection without response`                       |

Firefox has an error with nearly the same name, `NS_ERROR_NET_EMPTY_RESPONSE`, that
means something else: the server answered with a 4xx status, such as 403 or 404,
and an empty page. There, look at the status in the Network tab. For a connection
that closed with nothing in it, Firefox says "The connection was reset".

Chrome only shows ERR_EMPTY_RESPONSE for a new connection. When it reuses an open
connection and that one closes, it quietly tries again on a new one.

## Running the app on Gregale

On Gregale (we make it) the browser talks to Gregale's edge, which answers even
when your app doesn't. If the app crashes, runs out of memory, or closes the
connection before it responds, the visitor gets a 502 or 503 with a code that
names the failure (see the
[503 guide](/articles/503-service-unavailable#how-gregale-reports-it) and the
[502 guide](/articles/502-bad-gateway)), not an empty response.
`gregale debug status APP` lists recent memory kills with their peak and the
plan's RAM.

So ERR_EMPTY_RESPONSE on a Gregale domain points at something between the
browser and Gregale, or at a name that doesn't point at Gregale at all:
compare `dig +short` with the records `gregale domain doctor` expects.

Related: [ERR_CONNECTION_CLOSED](/articles/err-connection-closed),
[ERR_CONNECTION_RESET](/articles/err-connection-reset), and
[other errors that aren't status codes](/articles/http-status-codes#errors-that-arent-status-codes).

Sources: Chromium's [network error list](https://github.com/chromium/chromium/blob/main/net/base/net_error_list.h),
[HTTP response parser](https://github.com/chromium/chromium/blob/main/net/http/http_stream_parser.cc)
and [retry rule](https://github.com/chromium/chromium/blob/main/net/http/http_network_transaction.cc),
Firefox's [response checks](https://github.com/mozilla-firefox/firefox/blob/main/uriloader/base/nsURILoader.cpp)
and nginx's [`return` directive](https://nginx.org/en/docs/http/ngx_http_rewrite_module.html#return),
checked on 24 December 2026. Our servers ran on a Mac with Node.js 26, Python
3.13 and nginx. We didn't rerun the Docker case.
