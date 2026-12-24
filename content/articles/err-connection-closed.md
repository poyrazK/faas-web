**ERR_CONNECTION_CLOSED means Chrome connected, and then the other side hung
up before the page arrived.** Reload once. If it comes back, open the site on
your phone with Wi-Fi off. If it loads there, the cause is on your computer or
network: usually a VPN, a proxy, or antivirus that scans HTTPS. If it fails
there too, the site's server is closing the connection, and only its owner can
fix it.

Chrome shows it under "This site can't be reached", and the developer tools
call it `net::ERR_CONNECTION_CLOSED`. It is error -100 in
[Chromium's list](https://github.com/chromium/chromium/blob/main/net/base/net_error_list.h):
"A connection was closed (corresponding to a TCP FIN)". Edge, Brave and Opera
use the same code because they are built on Chromium.

## Which side is it on?

| What you see                                    | Where the cause is                        | Go to                                     |
| ----------------------------------------------- | ----------------------------------------- | ----------------------------------------- |
| One site fails, on every device and network     | The site's server                         | [For site owners](#if-its-your-site)      |
| One site fails, on one network only             | That network's filter, proxy or router    | [Steps 3 and 6](#fix-it-on-your-computer) |
| Many sites fail on one computer                 | VPN, proxy, antivirus or a browser add-on | [Steps 2 to 5](#fix-it-on-your-computer)  |
| It works in an Incognito window                 | An extension                              | [Step 2](#fix-it-on-your-computer)        |
| It works in Chrome on mobile data, not on Wi-Fi | The Wi-Fi router or its DNS and filters   | [Steps 6 and 7](#fix-it-on-your-computer) |

## Fix it on your computer

Go in order and reload the page after each step. The first four take a minute
and delete nothing.

1. **Reload, then restart Chrome.** A single dropped connection often doesn't
   repeat. Close every Chrome window, not only the tab.
2. **Try an Incognito window** (Ctrl+Shift+N, or Cmd+Shift+N on a Mac).
   Extensions are off there by default. If the page loads, turn extensions off
   one at a time at `chrome://extensions`, starting with VPNs, ad blockers and
   anything that filters pages.
3. **Turn off the VPN and the proxy.**
   - Windows: Settings > Network & internet > Proxy, and turn off any proxy
     you didn't set up yourself.
   - Mac: System Settings > Network > your connection > Details > Proxies.
4. **Pause HTTPS scanning in your antivirus.** Look for "HTTPS scanning",
   "web shield" or "encrypted connections". Turn off only that feature, test,
   and turn it back on. If it was the cause, update the antivirus or add the
   site as an exception.
5. **Update Chrome** at `chrome://settings/help`.
6. **Try another network.** Mobile data is the quickest test. If the site only
   fails on a work, school or hotel network, that network is blocking it. Ask
   whoever runs it.
7. **Restart the router,** then reset the network settings:
   - Windows, in Command Prompt as administrator, then restart the computer:

     ```
     netsh winsock reset
     netsh int ip reset
     ipconfig /flushdns
     ```

   - Mac, in Terminal:

     ```sh
     sudo dscacheutil -flushcache; sudo killall -HUP mDNSResponder
     ```

**On a phone:** switch between Wi-Fi and mobile data, turn off any VPN or
"private DNS" app, and update Chrome. On Android, also check Settings >
Network & internet > Private DNS and set it to Automatic.

Clearing the cache is on many lists for this error. It rarely helps here: the
connection ends before any page, cached or not, could be used.

## If it's your site

First find the moment the connection closes. That tells you which layer to
look at:

```sh
curl -v https://example.com/
openssl s_client -connect example.com:443 -servername example.com
```

- **It closes before `SSL connection using`** (or `openssl` prints
  `CONNECTED` and then an unexpected EOF): the TLS handshake was cut. See
  causes 1 and 2.
- **It closes after the request went out:** the handshake was fine and an
  HTTP/2 connection was dropped. See causes 3 and 4.

### 1. The server has no site or certificate for the name

Some servers and load balancers close the connection when the browser asks for
a name they don't serve. It happens after DNS moves to a new host before the
host knows the domain, or when `www` was never added. Run the `openssl`
command with the exact name visitors use, and add the missing name to the
server or load balancer.

### 2. Something in front of the server cuts the handshake

A firewall, DDoS filter or old load balancer can accept the TCP connection and
drop the TLS hello. Ask the server directly, skipping whatever is in front:
`curl --resolve example.com:443:<server-ip> https://example.com/`. If that
works, look at the layer you skipped.

### 3. The process holding the connection stopped

An app, proxy or container that crashes, is killed for memory or is restarted
during a deploy closes every connection it holds. On HTTP/2, Chrome reports
that as ERR_CONNECTION_CLOSED. Look for a restart at the time of the error
(`docker ps`, `kubectl get pods`, `journalctl -u nginx`), and let servers
finish open requests before they exit.

### 4. A limit that closes instead of answering

Request-size, connection-count and idle limits sometimes close the connection
without a response. Check the proxy's error log for the client's address at
that minute. Where you can choose, return a status such as 413 or 429, which a
visitor and your own logs can read.

## What we tested

Several guides say a slow page behind nginx causes this error. We tried it. On
December 24, 2026 we made a local server end the connection at different
moments and opened it in Chrome 159 on a Mac, with curl 8.7.1 next to it:

| What the server did                                   | Chrome 159                      | curl                                  |
| ----------------------------------------------------- | ------------------------------- | ------------------------------------- |
| Closed during the TLS handshake (FIN)                 | **ERR_CONNECTION_CLOSED**       | (35) SSL_ERROR_SYSCALL                |
| Closed an HTTP/2 connection after the request         | **ERR_CONNECTION_CLOSED**       | (16) Error in the HTTP2 framing layer |
| A proxy accepted the tunnel, then closed it           | **ERR_CONNECTION_CLOSED**       | not run                               |
| Reset during the TLS handshake (RST)                  | ERR_CONNECTION_RESET            | (35) Connection reset by peer         |
| Closed an HTTP/1.1 connection after the request       | ERR_EMPTY_RESPONSE              | (52) Empty reply from server          |
| nginx with `return 444`, HTTP/1.1                     | ERR_EMPTY_RESPONSE              | (52) Empty reply from server          |
| nginx with `return 444`, HTTP/2                       | ERR_HTTP2_PROTOCOL_ERROR        | (92) stream not closed cleanly        |
| nginx with `ssl_reject_handshake on`                  | ERR_SSL_UNRECOGNIZED_NAME_ALERT | (35) unrecognized name                |
| nginx reached `proxy_read_timeout`                    | HTTP 504 page                   | HTTP 504                              |
| nginx, and the app behind it closed without answering | HTTP 502 page                   | HTTP 502                              |
| Nothing listened on the port                          | ERR_CONNECTION_REFUSED          | (7) Failed to connect                 |

Two things follow. A slow app behind nginx gives a
[504](/articles/504-gateway-timeout), so raising `proxy_read_timeout` won't
fix this error. And "Empty reply from server" in curl points at
[ERR_EMPTY_RESPONSE](/articles/err-empty-response), a different failure.

We also let a server close an idle keep-alive connection as Chrome reused it.
Chrome opened a new connection by itself and the page loaded. We didn't test
antivirus products, corporate proxies or Windows.

## Similar errors

| Error                                                          | What happened                                       |
| -------------------------------------------------------------- | --------------------------------------------------- |
| ERR_CONNECTION_CLOSED                                          | The other side ended the connection normally, early |
| [ERR_CONNECTION_RESET](/articles/err-connection-reset)         | The connection was cut with a TCP reset             |
| [ERR_CONNECTION_REFUSED](/articles/err-connection-refused)     | Nothing accepted the connection                     |
| [ERR_CONNECTION_TIMED_OUT](/articles/err-connection-timed-out) | No answer at all                                    |
| [ERR_EMPTY_RESPONSE](/articles/err-empty-response)             | Connected, asked, and got zero bytes back           |
| [ERR_SSL_PROTOCOL_ERROR](/articles/err-ssl-protocol-error)     | The answer wasn't valid TLS                         |

## Running the app on Gregale

Gregale (we make it) doesn't close the connection to report a problem with
your app. If the app fails before it answers, the visitor gets a 502 or 503
with a code you can look up; see the
[503 guide](/articles/503-service-unavailable#how-gregale-reports-it). A
custom domain without a certificate yet ends the handshake with an alert,
which Chrome shows as
[ERR_SSL_PROTOCOL_ERROR](/articles/err-ssl-protocol-error).

So on a Gregale domain this error usually means the visitor never reached
Gregale. Run `gregale domain doctor` and compare the address it expects with
`dig +short your-domain`. If they match, go through the visitor's steps above.

Related: the
[HTTP status codes reference](/articles/http-status-codes#errors-that-arent-status-codes)
lists the other browser errors.

Sources, checked on December 24, 2026: Chromium's
[network error list](https://github.com/chromium/chromium/blob/main/net/base/net_error_list.h),
Google's [connection error steps for Chrome](https://support.google.com/chrome/answer/6098869),
Microsoft's [Windows network reset commands](https://support.microsoft.com/en-us/windows/fix-wi-fi-connection-issues-in-windows-9424a1f7-6a3b-65a6-4d78-7f07eee84d2c),
the nginx [rewrite](https://nginx.org/en/docs/http/ngx_http_rewrite_module.html)
and [proxy](https://nginx.org/en/docs/http/ngx_http_proxy_module.html) modules,
and the [OpenSSL s_client manual](https://docs.openssl.org/master/man1/openssl-s_client/).
