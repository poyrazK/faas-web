**You can tell Gregale which addresses your app may talk to. Then a bad package in your app can't
send your customers' data anywhere.** It takes one command per address range. You don't change
your code, and you don't deploy.

We played the bad package ourselves on December 26, 2026. Our test app calls GitHub, as it
should. A pretend package in it also sends a made-up card key to a server of ours, as it shouldn't:

| Where the app connects        | Without a list     | With only GitHub on the list |
| ----------------------------- | ------------------ | ---------------------------- |
| `api.github.com`              | Worked             | Worked, in 53 milliseconds   |
| The server that collects keys | **It got the key** | Stopped. Nothing arrived     |
| `example.com`                 | Worked             | Stopped                      |

The list worked 6 seconds after the command, while the app kept running.

## Make the list

```bash
gregale app my-api egress-allowlist add 140.82.112.0/20
gregale app my-api egress-allowlist add 192.30.252.0/22
gregale app my-api egress-allowlist show
```

With the first entry the rule turns around: everything that isn't on the list is refused.
`remove` takes one entry away. `clear` deletes the list, and the app may talk to everybody again.

**You need address ranges, not names.** Many services publish theirs. GitHub's are at
`api.github.com/meta`. It lists more than the two ranges above, so add them all if your app calls
GitHub a lot.

This is the weak side of such a list. A service behind a big network changes its addresses, and
then you can't list it well. Let a small app of your own talk to that service, and leave that
one app without a list.

## Find out what your app needs

Look at what gets refused:

```bash
gregale app my-api network blocked
gregale app my-api network blocked --since 7d
```

```text
tcp 104.20.23.154:443  outside_allowlist  attempts=1
  why: The app has an egress allowlist and this address is not in it.
  run: gregale app my-api egress-allowlist add 104.20.23.154/32
```

It gives you the command for each address, but don't just copy them. **An address that you don't
know is the reason why you made the list.** First find out who it belongs to.

In your app a refused connection looks like a slow one. In our test it gave up after 10 seconds
with `UND_ERR_CONNECT_TIMEOUT`. Set a short time limit for calls to other services.

## What is closed without a list

Every app has some protection from the start:

- **Open:** public servers on ports 80 and 443, if your app looked up their name first.
- **Closed:** private networks, the address where clouds keep their machine passwords
  (`169.254.169.254`), and port 25 for mail. An entry in your list doesn't open these.

[What this stops, and how we tested it](/articles/ssrf-protection-egress-denylist-paas).

With a list, the listed ranges are open on other ports too: `5432` for a database that runs
elsewhere, or `587` for your mail provider. A few ports stay closed for everybody, such as 22 and 3389.

## How other platforms compare

| Platform    | Can you limit where an app connects to?                                                                                               |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| **Gregale** | Yes, per app, on Hobby and above (beta)                                                                                               |
| **Vercel**  | Its Egress Firewall is in private beta with a waitlist. It covers functions, daemons, some schedules and sandboxes. Builds come later |
| **Render**  | Its page on outbound traffic describes no such setting                                                                                |
| **Fly.io**  | Its page on outbound addresses describes no such setting                                                                              |

Checked on December 26, 2026:
[Vercel](https://vercel.com/docs/vercel-firewall/egress-firewall),
[Render](https://render.com/docs/outbound-ip-addresses),
[Fly.io](https://docs.fly.io/networking/egress-ips).

The pages of Render and Fly.io are about the opposite question: a partner wants to know your
address, so that they can let you in. On Gregale that is a
[fixed outgoing address](/articles/static-egress-ip-scale-to-zero).

## What it costs

Nothing extra. The feature is in beta, and each plan has a highest number of entries:

| Plan  | Entries per app |
| ----- | --------------: |
| Free  |            none |
| Hobby |               8 |
| Pro   |              16 |
| Scale |              64 |

## Related

- [What an app can't reach from the start](/articles/ssrf-protection-egress-denylist-paas)
- [Give a partner one fixed address](/articles/static-egress-ip-scale-to-zero)
- [Stop attacks before they reach your app](/articles/add-owasp-waf-to-api-without-code)
- [Docs: outbound connections](/docs/networking#outbound-connections) and [pricing](/pricing)
