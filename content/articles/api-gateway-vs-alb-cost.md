**On AWS, API Gateway HTTP APIs cost less than an Application Load Balancer
below about 24 million requests a month, and the ALB costs less above it.
An ALB has a floor of about $24 a month (its hourly charge plus two public
IPv4 addresses) and then grows with the busiest of four capacity
dimensions. An HTTP API has no floor and charges $1 per million requests.
REST APIs cost 3.5 times as much per request and make sense only for
features HTTP APIs lack.**

| us-east-1, per month, Dec 2026                           | Requests | ALB (incl. 2 IPv4) | HTTP API  | REST API  |
| -------------------------------------------------------- | -------- | ------------------ | --------- | --------- |
| 2 requests/s, 4 KB each                                  | 5.3 M    | $23.96             | $5.26     | $18.40    |
| 50 requests/s, 8 KB                                      | 131 M    | $32.13             | $131.40   | $459.90   |
| 500 requests/s, 8 KB                                     | 1,314 M  | $107.82            | $1,212.60 | $3,780.42 |
| 50 requests/s, 300 KB responses                          | 131 M    | $339.09            | $131.40   | $459.90   |
| 400 requests/s, 300 new connections/s, 3-minute sessions | 1,051 M  | $128.85            | $976.08   | $3,154.96 |

## What we modeled

On 21 December 2026 we built a calculator from AWS's us-east-1 list
prices: ALB at $0.0225 an hour plus $0.008 per LCU-hour, public IPv4 at
$0.005 an hour per address, HTTP APIs at $1.00 per million requests for the
first 300 million and $0.90 after, and REST APIs from $3.50 per million.
Data transfer out to the internet is billed the same way behind either and
isn't in the table. Neither are the free tiers for new accounts.

## How each bill grows

### ALB: the busiest of four dimensions

An LCU covers 25 new connections a second, 3,000 active connections a
minute, 1 GB of processed bytes an hour (0.4 GB for Lambda targets), or
1,000 rule evaluations a second past the first 10 rules. [AWS bills only the
highest of the
four](https://aws.amazon.com/elasticloadbalancing/pricing/), averaged over
the hour. For small JSON responses that is usually connections, and an LCU
goes a long way: 500 requests a second of 8 KB responses used 14.4 LCUs.

Large responses change that. At 300 KB per response, processed bytes
reached 54 GB an hour, 54 LCUs, and the ALB cost 2.6 times the HTTP API for
the same requests.

### HTTP API: per request, metered in 512 KB pieces

HTTP APIs [meter requests in 512 KB
increments](https://aws.amazon.com/api-gateway/pricing/), so a 300 KB
response still counts once and a 600 KB one counts twice. There is no
hourly charge, which is why the HTTP API wins at 2 requests a second by
$18.70 a month.

### REST API: buy it for the features

REST APIs add API keys with usage plans, per-client throttling, request
validation, caching and WAF integration. At $3.50 per million for the first
333 million, choosing them for price alone never makes sense; choose them
when you would otherwise build those features yourself.

## The break-even

| Requests per month | ALB    | HTTP API |
| ------------------ | ------ | -------- |
| 13 million (5/s)   | $24.19 | $13.14   |
| 24.5 million       | $24.51 | $24.51   |
| 26 million (10/s)  | $24.57 | $26.28   |
| 52 million (20/s)  | $25.41 | $52.56   |

Below the line, pay per request. Above it, a fixed load balancer wins
quickly, unless responses are large enough that processed bytes drive the
LCU count. Run the calculation with your own response sizes before
switching.

## Things the price table hides

- HTTP API integrations time out at 30 seconds; an ALB's idle timeout
  defaults to 60 seconds and can be raised.
- The ALB needs targets in a VPC and security groups; an HTTP API can call
  Lambda or a public URL directly.
- Putting CloudFront in front of either moves the egress charge and can
  remove repeat requests from both bills.

## Verify it

```bash
# ALB: last week's consumed LCUs, hour by hour
aws cloudwatch get-metric-statistics --namespace AWS/ApplicationELB \
  --metric-name ConsumedLCUs --dimensions Name=LoadBalancer,Value=app/my-alb/123 \
  --statistics Sum --period 3600 \
  --start-time 2026-12-14T00:00:00Z --end-time 2026-12-21T00:00:00Z
```

Multiply the average by 730 and $0.008, add $16.43 and the IPv4 charge,
and compare it with your request count in millions.

## On Gregale

On Gregale (we run it), the front door isn't billed separately: every app
gets a URL, TLS and edge rules for redirects, rate limits and JSON Schema
request validation on every plan, with JWT and IP rules from Hobby. App egress is included up to the plan's monthly
allowance (100 GiB on Hobby, 500 GiB on Pro) and stops there unless you turn
on overage at $0.03 per GiB.

Related: [API gateway or load balancer under a slow dependency](/articles/api-gateway-vs-load-balancer),
[502 Bad Gateway](/articles/502-bad-gateway) and
[Lambda or Fargate for batch jobs](/articles/lambda-vs-fargate-batch-jobs-cost).

Sources: Elastic Load Balancing pricing; Amazon API Gateway pricing,
quotas and HTTP and REST API comparison; Amazon VPC public IPv4 pricing,
checked 21 December 2026; the cost model described above.
