**ERR_CONNECTION_RESET means your browser connected, and then something cut the
connection off without a goodbye.** Open the same address on your phone with
Wi-Fi off. If it loads there, the cause is on your computer or network: turn the
VPN off, pause the antivirus's web scanning, then restart the router. If it fails
there too, the server or a firewall in front of it is cutting visitors off, and
only the site's owner can fix that.

Chrome shows it as "This site can't be reached" and "The connection was reset".
It is an active refusal in the middle of a conversation. Silence gives
[ERR_CONNECTION_TIMED_OUT](/articles/err-connection-timed-out) instead.

| What you see                              | Where the problem is                 | Go to                                                    |
| ----------------------------------------- | ------------------------------------ | -------------------------------------------------------- |
| Every site resets                         | Your computer, VPN or router         | [Fix it on your side](#fix-it-on-your-computer-or-phone) |
| One site resets on one network only       | A filter on that network             | [A filter blocks the site](#one-network-resets-one-site) |
| One site resets everywhere                | The server or its firewall           | [If it's your site](#if-its-your-site)                   |
| Pages load, but uploads fail              | A size limit on the server           | [Large uploads](#2-the-app-stops-reading-an-upload)      |
| It happens after a quiet minute, or often | A timeout between browser and server | [Idle connections](#3-something-closes-idle-connections) |

## Fix it on your computer or phone

Reload the page after each step.

1. **Turn off the VPN or proxy.** This is the quickest test. If the page loads,
   switch to another VPN server or update the VPN app.
   - **Windows 11:** Settings > Network & internet > Proxy.
   - **macOS:** System Settings > Network > your network > Details > Proxies.
2. **Pause the antivirus's web protection** for one test, then turn it back on.
   The setting is often called HTTPS scanning or web shield. If that was it, add
   an exception for the site instead of leaving it off.
3. **Restart the router:** unplug it for 30 seconds.
4. **Try a private window.** If it works there, an extension is the cause. Turn
   them off one at a time.
5. **Reset the network settings** if every site resets.
   - **Windows:** open a terminal as administrator, run
     `netsh winsock reset` and `netsh int ip reset`, then restart the computer.
   - **Android:** turn airplane mode on and off first. If that fails, set
     Private DNS to Automatic in the network settings, then use Reset network
     settings. That step also deletes saved Wi-Fi passwords.
   - **iPhone:** Settings > General > Transfer or Reset iPhone > Reset > Reset
     Network Settings. It deletes saved Wi-Fi passwords too.

**In Firefox** the same steps apply. Firefox says "The connection was reset", and
it says so in one more case: when a server closes the connection without
answering. Chrome gives that case its own name,
[ERR_EMPTY_RESPONSE](/articles/err-empty-response).

## One network resets one site

If the site works on mobile data but not on your office, school or home network,
a filter is the likely cause. When a browser opens an HTTPS site, it sends the
site's name in readable form. Some filters look for names on a list and send a
false reset to both sides. The site itself is healthy.

This is common. Cloudflare reports that about
[20% of new connections to its network](https://blog.cloudflare.com/tcp-resets-timeouts/)
end in a reset or a timeout within the first ten packets. Not all of those are
filters: scanners and people who close a tab are in that number too.

Ask whoever runs the network to allow the site. If you own the site, tell your
visitor the same: nothing on your server will change it.

## If it's your site

Run this from a machine outside your network:

```sh
curl -sS -o /dev/null https://example.com; echo $?
```

| Exit code | What happened                      | Next step                                                      |
| --------- | ---------------------------------- | -------------------------------------------------------------- |
| `0`       | It works                           | The visitor's network is the problem                           |
| `35`      | Cut off while setting up HTTPS     | A filter, a firewall, or the TLS settings                      |
| `56`      | Cut off after the request was sent | Go through the causes below                                    |
| `52`      | Closed normally, with no answer    | See [ERR_EMPTY_RESPONSE](/articles/err-empty-response)         |
| `7`       | Never connected                    | See [ERR_CONNECTION_REFUSED](/articles/err-connection-refused) |

**Start at the edge, not at the app.** A visitor's connection ends at the first
machine that answers: the CDN, load balancer or nginx. When we made an app reset
its connection to nginx, the visitor saw
[502 Bad Gateway](/articles/502-bad-gateway), not a reset. So with a proxy in
front, a reset in the browser comes from the proxy or from something before it.

### 1. A firewall or bot filter blocks visitors

Web application firewalls, DDoS protection and intrusion prevention devices can
answer with a reset instead of an error page. Look for the visitor's IP address in
their logs. A typical sign: the site works for a while, resets for some minutes,
then works again.

### 2. The app stops reading an upload

If a server closes a connection while the visitor's data is still arriving, Linux
sends a reset, not a normal close. The visitor may never see the "too large"
message you sent before it.

- Raise the limit at every hop: `client_max_body_size` in nginx, then the limit in
  your framework.
- In the app, read or drain the rest of the request before you close.
- Check the size in the browser before the upload starts.

nginx handles this well by itself. In our test it refused a 20 MB file, and Chrome
got a clean [413](/articles/413-request-entity-too-large). An app that reset the
connection during the same upload gave ERR_CONNECTION_RESET.

### 3. Something closes idle connections

Load balancers forget a connection that is quiet for too long, and answer the next
packet with a reset. An AWS Network Load Balancer
[does this](https://docs.aws.amazon.com/elasticloadbalancing/latest/network/network-load-balancers.html)
after its idle timeout. WebSockets, long polling and slow reports are hit most.

- Send a small message at least every 30 seconds on long connections.
- Set each server's keep-alive time a little **longer** than the timeout of the
  proxy in front of it, so the proxy always closes first.

### 4. Packets are too large for the path

Small pages load and large ones stall or reset, mostly over a VPN. Find the largest
size that still gets a reply, then set the VPN's MTU to that number plus 28:

- **Windows:** `ping -f -l 1400 example.com`
- **macOS:** `ping -D -s 1400 example.com`
- **Linux:** `ping -M do -s 1400 example.com`

### What about a crash?

A crash usually shows a different error. We killed a server after it had read the
request. The operating system closed the connection normally, Chrome tried again,
and by then nothing was listening, so it showed
[ERR_CONNECTION_REFUSED](/articles/err-connection-refused). If a process manager
had restarted the app at once, the second try might have worked and nobody would
have noticed. Check the restart count anyway: `systemctl status your-app`, or
[exit code 137](/articles/exit-code-137-oomkilled) if memory ran out.

## Find out who sends the reset

Run this on the server while a visitor reproduces the error. Use your own address
in place of `203.0.113.7`:

```sh
sudo tcpdump -vni any 'host 203.0.113.7 and tcp[tcpflags] & (tcp-syn|tcp-rst) != 0'
```

- **The server's address sends `Flags [R]`:** your app, proxy or local firewall
  does it.
- **Resets arrive from the visitor's address, and the visitor also gets one:**
  something between you made both.
- **Compare the `ttl` values.** Packets from one machine normally arrive with the
  same `ttl`. A reset with a very different one was probably sent by another
  device on the way.

## Chrome may send a form twice

Browsers keep a connection open and use it again. If the server resets a reused
connection, Chrome doesn't show an error. It opens a new connection and sends the
request again.

In our test it did this for GET **and for POST**: the server received the same
POST two times and the page saw one normal answer. So a reset can turn into a
double order. Give each payment or order an
[idempotency key](/articles/api-idempotency-key) and ignore the
second one.

## What we tested

On December 24, 2026, on a Mac, with Chrome 159, Firefox 155 and curl 8.7:

| What the server did                   | Chrome                     | curl exit code |
| ------------------------------------- | -------------------------- | -------------- |
| Reset after the request               | ERR_CONNECTION_RESET       | 56             |
| Reset during the HTTPS setup          | ERR_CONNECTION_RESET       | 35             |
| Reset in the middle of the page       | Half a page, no error page | 56             |
| Closed normally with no answer        | ERR_EMPTY_RESPONSE         | 52             |
| nginx `return 444`                    | ERR_EMPTY_RESPONSE         | Not run        |
| App killed after reading the request  | ERR_CONNECTION_REFUSED     | 52             |
| App behind nginx reset its connection | 502 page                   | Not run        |

When a page breaks off in the middle, look in Chrome's console: the reset is
listed there and nowhere else. We didn't test Windows, phones or a Linux server.
The Linux behavior in cause 2 comes from the
[kernel's source](https://github.com/torvalds/linux/blob/master/net/ipv4/tcp.c).

## Similar errors

| Error                                                             | Meaning                                        |
| ----------------------------------------------------------------- | ---------------------------------------------- |
| [ERR_CONNECTION_REFUSED](/articles/err-connection-refused)        | It never opened: a machine said no at once     |
| [ERR_CONNECTION_TIMED_OUT](/articles/err-connection-timed-out)    | It never opened: nothing answered              |
| [ERR_CONNECTION_CLOSED](/articles/err-connection-closed)          | The server hung up during the HTTPS setup      |
| [ERR_EMPTY_RESPONSE](/articles/err-empty-response)                | The server hung up normally, without answering |
| [ECONNRESET, socket hang up](/articles/econnreset-socket-hang-up) | The same event in Node.js                      |

## Running the app on Gregale

On Gregale (we make it), the browser's connection ends at Gregale's edge, not at
your app, so an app that crashes doesn't reset the visitor. If the app fails
before it answers, the visitor gets a 502 or 503 with
[a code that says why](/articles/503-service-unavailable#how-gregale-reports-it).
If it fails in the middle of an answer, Gregale cuts the answer off so it can't
pass for a complete one, and over HTTP/2 the browser shows
[ERR_HTTP2_PROTOCOL_ERROR](/articles/err-http2-protocol-error).

So a reset on a Gregale domain usually comes from the visitor's side: a VPN, an
antivirus or a filter. Check with `gregale domain doctor` that the name points at
Gregale at all.

Sources, checked on December 24, 2026: Chromium's
[network error list](https://github.com/chromium/chromium/blob/main/net/base/net_error_list.h),
Cloudflare on [resets and timeouts](https://blog.cloudflare.com/tcp-resets-timeouts/)
and [connection tampering](https://blog.cloudflare.com/connection-tampering/)
(site names, `ttl`), [RFC 1122](https://www.rfc-editor.org/rfc/rfc1122) section
4.2.2.13 (reset when data is unread), the
[tcpdump filter manual](https://www.tcpdump.org/manpages/pcap-filter.7.html),
[curl's exit codes](https://curl.se/libcurl/c/libcurl-errors.html) and Microsoft's
[netsh winsock](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/netsh-winsock)
page.
