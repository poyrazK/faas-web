**A fixed outbound IP costs about $20 to $125 a month for a production and
a staging environment, depending on the host, and the lowest-priced options
aren't dedicated. Vercel's Static IPs are $100 a month per project on Pro,
from a pool shared with other customers. Railway includes static outbound
IPs on its Pro plan without a separate fee, but says they may be shared.
Render sells a dedicated set of three IPv4 addresses for $100 a month on a
Pro workspace. Ask the API you're calling whether a shared address is
acceptable before you pay for a dedicated one.**

## What each host sells

Checked 20 December 2026, against [Vercel Static
IPs](https://vercel.com/docs/connectivity/static-ips), [Vercel
pricing](https://vercel.com/pricing), [Railway static outbound
IPs](https://docs.railway.com/reference/static-outbound-ips), [Railway
pricing](https://railway.com/pricing), [Render outbound IP
addresses](https://render.com/docs/outbound-ip-addresses), [Render
dedicated IPs](https://render.com/docs/dedicated-ips) and [Render
pricing](https://render.com/pricing):

| Host    | What you get                                                      | Minimum plan                | Fee for the IPs                                                          | Shared with other customers?                  |
| ------- | ----------------------------------------------------------------- | --------------------------- | ------------------------------------------------------------------------ | --------------------------------------------- |
| Vercel  | 3–6 static IPs per region, one per availability zone              | Pro, $20 per developer seat | $100 per project per month, plus Private Data Transfer from $0.15 per GB | Yes, a small group in the region              |
| Railway | Static outbound IPv4 per service, balanced over several addresses | Pro, $20 minimum usage      | None listed                                                              | Possibly; Railway doesn't guarantee dedicated |
| Render  | Shared outbound CIDR ranges per region                            | Any                         | None                                                                     | Yes, every service in the region              |
| Render  | A dedicated set of 3 IPv4 addresses in one region                 | Pro workspace, $25 a month  | $100 per IP set per month                                                | No                                            |

## Two environments, priced

These are calculations from the prices above, not invoices. Production and
staging both call one allowlisted API, 20 GB a month through the fixed
addresses, one developer seat. Compute is excluded except where a plan
minimum covers it.

| Host                                 | Arithmetic                                                            | Per month |
| ------------------------------------ | --------------------------------------------------------------------- | --------- |
| Vercel                               | $20 seat + $100 Static IPs + 20 GB × $0.15                            | $123      |
| Railway                              | $20 minimum usage; IPs no fee; 20 GB × $0.05 egress inside the credit | $20       |
| Render, one IP set for the workspace | $25 Pro + $100 IP set; 20 GB inside 25 GB included                    | $125      |
| Render, a set per environment        | $25 Pro + 2 × $100                                                    | $225      |

Vercel's Static IPs apply to every environment in the project, previews
included, and can't be limited to one. That makes one fee cover staging,
and it also means every preview branch can reach the allowlisted API.

### Sensitivity: 500 GB a month

At 500 GB through the fixed addresses, Vercel adds $75 of Private Data
Transfer ($195 total). Railway adds $25 of egress, and Render bills 475 GB
past its included 25 GB at $0.15, $71.25 ($196.25 total). The traffic
line, not the IP fee, then decides the order.

## What the price doesn't tell you

### Shared addresses need authentication behind them

On Vercel's shared pool and Render's shared ranges, other customers' traffic
can arrive from your addresses. An allowlist then narrows who can try, not
who gets in. Keep the API's own credentials.

### Addresses change with the region

Railway's addresses are tied to the region, and moving the service changes
them. Railway notes the feature can stop App Sleep from putting an idle
service to sleep. Vercel's builds use dynamic addresses unless you turn on
"Use for builds", and Routing Middleware never uses the static IPs.

### A proxy isn't a full replacement

An outbound HTTP proxy service gives a fixed address to clients that honor
`HTTPS_PROXY`. Database drivers, SMTP and other raw TCP clients usually
don't, so they need SOCKS support in the driver or a tunnel. Check every
protocol your app sends to the allowlisted host.

We didn't deploy to these hosts for this page. After you enable an
address, check it from inside the app on a fresh deploy and again after a
redeploy, before you hand it to a partner. A route that returns what an
echo service sees is enough:

```ts
// app/api/egress-ip/route.ts: remove it once the partner has the address
export async function GET() {
  const ip = await fetch('https://checkip.amazonaws.com').then((r) => r.text());
  return Response.json({ egress_ip: ip.trim() });
}
```

Compare the answer with the addresses the host lists. On Vercel and
Railway, expect it to vary among the listed addresses from one call to the
next.

## On Gregale

On Gregale (we run it), a [static egress IP](/docs/static-egress-ip) is
included in the Scale plan, $99 a month: each app pins one IPv4 address
that support assigns to your account. Only the production deployment
leaves from it. Previews and stage deployments use shared egress, so give
staging its own app and address if the partner needs both. The address is
routed to one compute node. If that node is unavailable, the app can't
start until it returns or support moves the address. Scale includes 2,000
GiB of app egress a month. See [static egress IP for scale-to-zero
apps](/articles/static-egress-ip-scale-to-zero).

Related: [Vercel alternatives](/articles/vercel-alternatives),
[scale-to-zero pricing compared](/articles/which-hosting-platforms-scale-to-zero#three-monthly-bills-worked-out)
and [AWS App Runner pricing with quiet hours](/articles/aws-app-runner-alternatives#if-you-stay-pause-the-quiet-hours).

Sources: the pages linked above, checked 20 December 2026.
