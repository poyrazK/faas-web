**Reserve a static outbound IP address for your app without running a Virtual Private Cloud (VPC) or an always-on NAT gateway.** When a bank, payment processor, enterprise database, or partner API requires an IP allowlist, Gregale lets you bind a static egress address per app and region so outbound connections arrive from one known IP even while compute scales to zero. The feature reaches accounts one by one, so it may not be on for yours yet.

## Why a shared outbound address isn't enough for an allowlist

On Gregale, an app without a pinned address leaves through shared egress: an
address that belongs to the machine it runs on, not to the app. We
restarted a small test app eight times in a row and it kept answering from
the same address every time, which can look reassuring. It isn't something to
put in a partner's allowlist: that same address also belongs to whatever else
runs on that machine, and it can move if the app is later placed on a
different one.

On hyperscalers such as AWS Lambda or Cloud Run, connections pull from
shared NAT pools that can change across cold starts and hosts, and getting a
stable address typically means private VPC subnets, route tables, and a NAT
gateway priced hourly plus per-gigabyte processed, even when your backend
sends only a few dozen webhook or banking requests a day.

Pinning is what makes the address yours: tied to your app, not shared with
anyone else, and one a partner can put in an allowlist with confidence.

## Assign a static egress IP on Gregale

Static egress is included in the Scale plan, for IPv4. Addresses are assigned to your
account by Gregale support; ask for one, then pin it from the CLI:

```bash
gregale app APP_ID static-egress-ip show
gregale app APP_ID static-egress-ip set 203.0.113.42
gregale app APP_ID static-egress-ip clear
```

`show` lists the addresses assigned to your account and which one, if any, an
app has pinned. On a plan or account without one yet, it says plainly that
none are available rather than failing silently.

We ran `show` on an account without an address, and that is what it said. We have not tested the
pinning itself, because our test account has no address assigned. The rules below come from the
[docs](/docs/static-egress-ip).

- **Outbound only:** The address applies to outbound connections made by the
  selected app in its region and does not change inbound routing.
- **One app per address:** each address can be pinned by one app at a time.
  Clear it on one app before pinning it on another.
- **No route splits:** `gregale route split` refuses an app with a pinned
  address.
- **No hard-coded configuration:** keep the address out of application code
  and read it from your own configuration, so a later change only touches the
  allowlist.

## What pinning ties you to

A pinned address is routed to one specific machine, and your app runs there.
If that machine is unavailable, the app cannot start until it comes back or
Gregale support moves the address, and then it restarts from there. Preview
and stage deployments always keep leaving through shared egress, so a
partner's allowlist never accidentally accepts test traffic.

## Safe rollout and removal workflow

Because external allowlists take time to propagate on partner systems, treat static egress changes as planned operations:

1. **Get the address first, then switch traffic:** Ask support for one, add it to your upstream database, SFTP host, or banking allowlist, and verify connectivity using a safe read-only endpoint before you pin it.
2. **Coordinate removals carefully:** Clearing or changing a pin takes effect on running instances within seconds and will immediately break allowlisted integrations if the partner still enforces the rule.
3. **Pair with egress controls:** Combine static egress IPs with [blocked outbound destinations](/docs/egress-denylist) and, where strict credential isolation is required, [zero-secret outbound API relay](/articles/zero-secret-outbound-api-relay).

## Tradeoffs vs DIY NAT gateways

Pinning a static egress address on Gregale removes VPC subnets, NAT gateway maintenance, and idle NAT infrastructure sprawl when your goal is partner IP allowlisting. If you need custom private peering across your own AWS or GCP VPCs rather than allowlisted public endpoints, a hyperscaler VPC remains the more direct fit.

See [Static egress IP](/docs/static-egress-ip), [Networking](/docs/networking), [Outbound integrations](/docs/outbound-integrations), [Call Stripe, OpenAI and third-party APIs without API keys in your app](/articles/zero-secret-outbound-api-relay), and [Gregale pricing](/pricing).
