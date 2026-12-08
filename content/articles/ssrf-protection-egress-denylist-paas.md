**Every app on every Gregale plan enforces a network-level egress denylist that blocks SSRF targets, cloud metadata endpoints, RFC1918 subnets, mail spam ports, and remote admin ports by default.** Even if an AI coding agent fetches a user-supplied webhook URL or a compromised dependency tries to probe local infrastructure, the platform refuses the connection before packets leave.

## Why SSRF and outbound abuse happen on standard hosts

Applications that fetch external URLs—link unfurlers, webhook dispatchers, PDF renderers, or MCP tools—routinely fall victim to Server-Side Request Forgery (SSRF) if a caller passes `http://169.254.169.254/latest/meta-data/`, `http://10.0.0.1/`, or an IPv6 NAT64 translation trick. Securing that in application code is brittle across redirects and DNS rebinding, and few PaaS platforms block malicious mining pools, raw SMTP port `25`, or internal metadata ranges uniformly across all plans.

## Blocked IP ranges, ports, and container registries

Gregale enforces outbound rules on **every app on every plan**, and even an explicit app egress allowlist entry or `gregale app egress-ports add` cannot open them:

- **Private & link-local IPv4:** Blocks `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16` (RFC1918), `100.64.0.0/10` (CGNAT), and `169.254.0.0/16` (link-local, including cloud metadata `169.254.169.254`).
- **Loopback, ULA, and NAT64 IPv6:** Blocks `::/128`, `::1/128`, `fc00::/7`, `fe80::/10`, `ff00::/8`, Teredo (`2001::/32`), 6to4 (`2002::/16`), and NAT64 prefixes (`64:ff9b::/96` and `64:ff9b:1::/48`) that attackers use to smuggle IPv4 SSRF payloads.
- **Dangerous outbound TCP ports:** Always closes remote administration (`22`, `23`, `3389`, `5900`), plaintext/relay SMTP (`25`, `2525`—while keeping submission ports `465` and `587` open only to explicitly allowlisted mail providers), external DNS (`53`, `853`—forcing lookups through Gregale's resolver), Windows RPC/SMB (`135`, `137`, `138`, `139`, `445`), mining pools (`3333`, `4444`, `5555`, `7777`, `14433`, `14444`, `45700`), and IRC (`6660`–`6669`, `6697`).
- **Safe container image pulls:** Deployment pulls also refuse container registries resolving to loopback (`127.0.0.0/8`), unspecified (`0.0.0.0/8`), benchmarking (`198.18.0.0/15`), `192.0.0.0/24`, or reserved (`240.0.0.0/4`) ranges.

An app can widen what it reaches, but never past these rules:

```bash
gregale app egress-allowlist add my-api 203.0.113.10/32   # Hobby and up: pin the app to the ranges it calls
gregale app egress-ports add my-api 8443                  # Pro and Scale: one more outbound port
gregale app egress-ports add my-api 25                    # refused: port 25 is always closed
```

## Layered isolation with microVMs and zero-secret relays

The egress denylist works together with per-app [Firecracker microVM isolation](/articles/microvm-isolation)—each workload runs in its own guest kernel and network namespace—and Gregale's optional [zero-secret outbound API relay](/articles/zero-secret-outbound-api-relay) so third-party tokens stay outside application memory completely.

## How other platforms compare

| Platform                      | Blocking outbound connections to private ranges and the metadata address                                                                                                                                                                                                    |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Gregale**                   | RFC1918, CGNAT, link-local (including `169.254.169.254`) and NAT64 ranges, and ports such as `25`, are blocked for every app on every plan; an allowlist entry can't open them                                                                                              |
| **Google Cloud Run**          | With Direct VPC egress set to `all-traffic`, all outbound traffic goes through your VPC network, where egress firewall rules can target the service                                                                                                                         |
| **Azure App Service**         | With virtual network integration (Basic tier and up) and all traffic routing on, outbound traffic enters your virtual network, where an NSG on the integration subnet can block it                                                                                          |
| **Heroku**                    | Outbound port 25 is blocked on Common Runtime dynos; Dev Center does not document a filter by destination, and the Private Space outbound-ruleset API was deprecated in 2024                                                                                                |
| **Render**                    | Outbound port 25 is blocked for all services, and 465 and 587 on Free web services; Render does not document an outbound filter by destination                                                                                                                              |
| **Railway**                   | SMTP is off below the Pro plan and outbound IPv6 is off by default; Railway does not document an outbound filter by destination                                                                                                                                             |
| **Fly.io**                    | Machines API network policy rules are written as ports and protocols; once an egress rule exists, other egress is denied, and traffic through the Fly Proxy is not filtered                                                                                                 |
| **Vercel**                    | Egress Firewall (private beta) puts Functions and sandboxes behind a perimeter of allowed domains or CIDR ranges and always blocks RFC 1918 and RFC 6598 ranges unless the perimeter routes through Secure Compute; functions without one keep unrestricted outbound access |
| **DigitalOcean App Platform** | Its limits page says SMTP ports can't be opened on App Platform containers; it does not document an outbound filter by destination                                                                                                                                          |

Checked against each vendor's public documentation on December 4, 2026:
[Cloud Run Direct VPC egress](https://docs.cloud.google.com/run/docs/configuring/vpc-direct-vpc),
[Azure App Service virtual network integration](https://learn.microsoft.com/en-us/azure/app-service/overview-vnet-integration),
[Heroku port 25 block](https://devcenter.heroku.com/changelog-items/2198),
[Heroku outbound ruleset deprecation](https://devcenter.heroku.com/changelog-items/2870),
[Render free tier limits](https://render.com/docs/free),
[Railway outbound networking](https://docs.railway.com/networking/outbound-networking),
[Fly.io network policies](https://docs.fly.io/machines/guides-examples/network-policies),
[Vercel Egress Firewall](https://vercel.com/docs/vercel-firewall/egress-firewall),
[DigitalOcean App Platform limits](https://docs.digitalocean.com/products/app-platform/details/limits/).
Gregale: [Blocked outbound destinations](/docs/egress-denylist).

## Tradeoffs for internal and legacy workloads

Because SMTP ports `25` and `2525` and SSH port `22` are permanently closed outbound, applications must send transactional email over an HTTPS API or allowlisted `465`/`587` submission relays, and should use HTTPS APIs or managed S3 rather than SFTP on port `22`. Platform egress rules are fixed boundaries that complement, rather than replace, application URL validation.

See [Blocked outbound destinations](/docs/egress-denylist), [Security](/docs/security), [Networking](/docs/networking), [A microVM for every app](/articles/microvm-isolation), and [Call Stripe, OpenAI and third-party APIs without API keys in your app](/articles/zero-secret-outbound-api-relay). To go further and let an app reach only the hosts you name, [restrict its outbound traffic with an egress allowlist](/articles/restrict-outbound-traffic-egress-allowlist).
