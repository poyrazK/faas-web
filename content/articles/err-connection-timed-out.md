**ERR_CONNECTION_TIMED_OUT means your browser tried to connect to the site and
nothing answered.** Open the same address on your phone with Wi-Fi off. If it
loads there, the problem is your computer, VPN or router: restart the router,
turn the VPN off and clear the DNS cache. If it fails there too, the server is
down, its firewall is dropping the traffic, or its DNS points at the wrong
address, and only the site's owner can fix that.

Chrome shows it as "This site can't be reached" and "took too long to respond".
A timeout is silence, not a "no": a server that says no gives
[ERR_CONNECTION_REFUSED](/articles/err-connection-refused) at once.

| What you see                                     | Where the problem is            | Go to                                                    |
| ------------------------------------------------ | ------------------------------- | -------------------------------------------------------- |
| Every site times out                             | Your connection or router       | [Fix it on your side](#fix-it-on-your-computer-or-phone) |
| One site fails on Wi-Fi, but works on your phone | Your network, VPN or computer   | [Fix it on your side](#fix-it-on-your-computer-or-phone) |
| One site fails on every network                  | The server, its firewall or DNS | [If it's your site](#if-its-your-site)                   |
| The page starts, then hangs                      | Not this error                  | [Connects, then hangs](#it-connects-then-hangs)          |

## Fix it on your computer or phone

Reload the page after each step.

1. **Open two other sites.** If they fail too, restart the router: unplug it
   for 30 seconds.
2. **Turn off the VPN or proxy.** If the site is an internal one from work, do
   the opposite and turn the VPN on.
   - **Windows 11:** Settings > Network & internet > Proxy.
   - **macOS:** System Settings > Network > your network > Details > Proxies.
3. **Try another network,** such as your phone's hotspot. School, office and
   hotel Wi-Fi often block addresses or every port except 80 and 443.
4. **Clear the DNS cache.** Your computer may still remember a server the site
   has left.
   - **Windows:** `ipconfig /flushdns`
   - **macOS:** `sudo dscacheutil -flushcache`, then
     `sudo killall -HUP mDNSResponder`
   - **Linux with systemd-resolved:** `sudo resolvectl flush-caches`
   - **Phone:** turn airplane mode on and off.
5. **Look in the hosts file** for the site's name and remove an old line:
   `/etc/hosts` on macOS and Linux, `C:\Windows\System32\drivers\etc\hosts` on
   Windows.
6. **Pause the firewall or antivirus** for one test, then turn it back on. If
   that was it, add an exception for the site.

Clearing cookies or the browser cache rarely helps. The browser never reached
the server, so nothing stored from the site is involved yet.

## If it's your site

Run this from a machine outside your network. The number it prints says which
part failed:

```sh
curl -sS -o /dev/null --connect-timeout 5 https://example.com; echo $?
```

| Exit code | What happened                          | Next step                                                      |
| --------- | -------------------------------------- | -------------------------------------------------------------- |
| `0`       | It connected                           | The visitor's network is the problem                           |
| `6`       | DNS has no address for the name        | See [ERR_NAME_NOT_RESOLVED](/articles/err-name-not-resolved)   |
| `7`       | The connection failed, usually refused | See [ERR_CONNECTION_REFUSED](/articles/err-connection-refused) |
| `28`      | Nothing answered in time               | Go through the causes below                                    |

### 1. A firewall drops the traffic

This is the usual cause on a new server. A rule that _rejects_ a connection
sends an answer, so the browser fails at once. A rule that _drops_ it sends
nothing, so the browser waits. Cloud security groups drop.

Allow ports 80 and 443 in **both** places: the provider's security group or
cloud firewall, and the server's own.

```sh
sudo ufw status verbose
sudo ufw allow 80,443/tcp
```

To see which firewall is responsible, watch for the visitor's packets on the
server while you load the page:

```sh
sudo tcpdump -ni any 'tcp port 443 and tcp[tcpflags] & tcp-syn != 0'
```

- **Nothing appears:** the packets never arrive. Check the cloud firewall, then
  DNS.
- **`Flags [S]` lines appear with no `[S.]` reply:** the server gets them and
  its own firewall drops them.

### 2. DNS points at an old or wrong address

```sh
dig +short A example.com
dig +short AAAA example.com
```

Both must be addresses of your current server. The AAAA record is easy to
forget after a move. Browsers try IPv4 when IPv6 is silent, but many other
clients wait. Compare `curl -4` with `curl -6`.

### 3. The server is off or unreachable

Your provider's console shows whether it runs. Don't rely on `ping`: many
networks drop it on purpose, and a server can answer ping while port 443 is
blocked.

### 4. The program stopped accepting connections

When an app hangs, the operating system still queues new connections for it.
Once that queue is full, further ones get no answer, which looks the same as a
firewall. On Linux, `ss -ltn` shows it: `Recv-Q` at or above `Send-Q` on your
port means the queue is full. Restart the app, then find what blocked it.

### 5. A port that visitors can't reach

A site on a port such as `:8080` or `:3000` works at home and times out in
offices. Serve it on 443 through a reverse proxy.

## How long does Chrome wait?

Many guides say 30 seconds. In our test Chrome 159 on a Mac waited **75
seconds**, the same as `curl` and Node.js, because the operating system decides
when a connection attempt has failed. Linux gives up after about 127 seconds by
default, and an attempt to reach our own computer failed after 8. There's no
fixed number.

So raising `max_execution_time` or a proxy timeout on your server can't fix this
error. Those limits start after the connection is open.

## It connects, then hangs

A slow page isn't a connection timeout. In our test Chrome kept waiting for a
server that had accepted the connection and said nothing, with no error after
100 seconds. If a proxy or CDN stands in front, visitors get a
[504](/articles/504-gateway-timeout) or a
[Cloudflare 522](/articles/cloudflare-error-522) instead.

If small pages load and big ones hang, mostly over a VPN, packets may be too
large for the path. Find the largest size that gets a reply, then lower the
VPN's or router's MTU to that number plus 28:

- **Windows:** `ping -f -l 1400 example.com`
- **macOS:** `ping -D -s 1400 example.com`
- **Linux:** `ping -M do -s 1400 example.com`

## What we tested

On December 24, 2026, on a Mac:

| Test                                                   | Result                                       |
| ------------------------------------------------------ | -------------------------------------------- |
| Chrome 159, an address where nothing answers           | ERR_CONNECTION_TIMED_OUT after 75.1 seconds  |
| Chrome 159, an app that stopped accepting (queue full) | ERR_CONNECTION_TIMED_OUT after 7.8 seconds   |
| Chrome 159, a server that accepts and stays silent     | No error after 100 seconds                   |
| `curl` with no limit, same dead address                | Exit code 28 after 75 seconds                |
| Node.js 26 `net.connect`                               | `ETIMEDOUT` after 75 seconds                 |
| Node.js 26 `fetch`                                     | `UND_ERR_CONNECT_TIMEOUT` after 10.5 seconds |

We didn't test Windows or phones; those steps follow the documentation in the
sources.

## Similar errors

| Error                                                      | Meaning                                      |
| ---------------------------------------------------------- | -------------------------------------------- |
| [ERR_CONNECTION_REFUSED](/articles/err-connection-refused) | The machine answered and said no             |
| [ERR_CONNECTION_RESET](/articles/err-connection-reset)     | It connected, then the connection was cut    |
| [ERR_NAME_NOT_RESOLVED](/articles/err-name-not-resolved)   | The name has no address                      |
| [Cloudflare 522](/articles/cloudflare-error-522)           | The same timeout, between Cloudflare and you |
| [`connect ETIMEDOUT`](/articles/etimedout)                 | The same timeout in Node.js                  |

## Running the app on Gregale

On Gregale (we make it), the edge always answers on ports 80 and 443, so a
timeout on an app's domain almost always means the name points somewhere else.
Compare `dig +short` with the records `gregale domain doctor` expects. A slow
app gives a [503](/articles/503-service-unavailable#how-gregale-reports-it), not
a timeout.

In the other direction, calls from your app to blocked destinations, such as
private addresses or port 25, are dropped, so the app sees a timeout.
`gregale app APP_ID network blocked --since 7d` lists them.

Sources, checked on December 24, 2026: Chromium's
[network error list](https://github.com/chromium/chromium/blob/main/net/base/net_error_list.h),
the Linux manual pages for [tcp](https://man7.org/linux/man-pages/man7/tcp.7.html)
(127 seconds), [listen](https://man7.org/linux/man-pages/man2/listen.2.html) and
[ss](https://man7.org/linux/man-pages/man8/ss.8.html),
[curl's exit codes](https://curl.se/libcurl/c/libcurl-errors.html),
[RFC 2923](https://www.rfc-editor.org/rfc/rfc2923) on packets that are too large,
and Microsoft's
[network steps for Windows](https://support.microsoft.com/en-us/windows/fix-wi-fi-connection-issues-in-windows-9424a1f7-6a3b-65a6-4d78-7f07eee84d2c).
