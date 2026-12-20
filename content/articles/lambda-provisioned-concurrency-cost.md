**Lambda provisioned concurrency pays for itself on price alone only when
each reserved environment is busy more than 60% of the time it's
provisioned. Below that, you're paying for latency. On our modelled
API, provisioned concurrency left on all day added $19 to $66 a month. The
same capacity scheduled for weekday working hours cost $5 less than none,
because it was only on while the traffic was there.**

## The rates

AWS Lambda, x86, US East (N. Virginia), from AWS's published price list on
20 December 2026:

| Charge                                 | Price                       |
| -------------------------------------- | --------------------------- |
| Provisioned concurrency, while enabled | $0.0000041667 per GB-second |
| Duration on provisioned environments   | $0.0000097222 per GB-second |
| Duration on demand (first tier)        | $0.0000166667 per GB-second |
| Requests                               | $0.20 per million           |

Provisioned concurrency is billed from the moment you enable it until you
disable it, [rounded up to five minutes](https://aws.amazon.com/lambda/pricing/),
whether requests arrive or not. Duration on those environments costs less:
$0.0000069445 less per GB-second. Dividing the first by the second gives the
break-even: 0.0000041667 ÷ 0.0000069445 = 60% utilization.

## The worked workload

These are calculations, not measurements. A 512 MB function, 100 ms per
request, weekday traffic from 3 requests a second at night to 150 at
midday, and weekends at 30% of that. That's 127.1 million requests a
month and a mean of 15 concurrent executions at the weekday peak. We
treated arrivals as random within each hour, so concurrency in an hour
follows a Poisson distribution around its mean. "Over the provisioned
amount" counts requests that ran while every provisioned environment was
busy. Those go to on-demand environments, which may cold-start.

| Setup                                      | Provisioned | Duration | Requests | Total   | Requests over the provisioned amount |
| ------------------------------------------ | ----------- | -------- | -------- | ------- | ------------------------------------ |
| None                                       | $0          | $105.92  | $25.42   | $131.34 | All on demand                        |
| 10 all day                                 | $54.79      | $70.04   | $25.42   | $150.25 | 18.7%                                |
| 15 all day                                 | $82.18      | $63.67   | $25.42   | $171.28 | 4.3%                                 |
| 20 all day                                 | $109.58     | $61.99   | $25.42   | $196.99 | 0.5%                                 |
| 15 on weekdays 08:00–20:00, none otherwise | $29.35      | $71.66   | $25.42   | $126.44 | 22.4%                                |
| 15 on weekdays 08:00–20:00, 2 otherwise    | $36.39      | $66.51   | $25.42   | $128.32 | 10.7%                                |

Each provisioned 512 MB environment costs $5.48 a month left on all day.
Covering the peak with 20 cut the share of requests that could hit a cold
start to 0.5%, for $65.65 a month more than no provisioned concurrency.

## Why the schedule wins here

### Utilization, not traffic, decides the price

At 15 concurrent environments around midday, the provisioned capacity is
mostly busy, above the 60% break-even, so it costs less than on-demand
duration. At 3 a.m. the same 15 environments serve 0.3 concurrent
requests and almost all of the money is idle reservation.

### Sensitivity: a flatter or spikier day

If traffic were flat at the daily average all day, 24/7 provisioning at the
mean would stay well above the 60% break-even and beat on-demand. If the peak were a
10-minute spike instead of a midday plateau, provisioned capacity sized for
it would idle most of the hour and lose. Run the arithmetic on your own
hourly concurrency, not your daily request count.

### What we didn't measure

We didn't time Lambda cold starts for this page. Lambda reports each
environment's initialization as `Init Duration` in its logs. Count how many
of your requests carry one, and how long it is, before you buy capacity to
remove them. Provisioned environments run their initialization ahead of
time, so they log it when they're created, not on a request.

## Choosing the amount

| Situation                                | Provisioned concurrency                        |
| ---------------------------------------- | ---------------------------------------------- |
| Predictable working-hours peak           | Scheduled through Application Auto Scaling     |
| Steady traffic all day                   | Around your mean concurrency, all day          |
| Rare spikes with a strict latency target | Enough for the spike, and accept the idle cost |
| No latency target on the first request   | None                                           |

[Application Auto Scaling](https://docs.aws.amazon.com/lambda/latest/dg/provisioned-concurrency.html)
can set provisioned concurrency on a schedule or track utilization; AWS's
example targets 70%. Past the provisioned amount, the function keeps
scaling on unreserved concurrency.

## On Gregale

Gregale (we run it) doesn't sell reserved warm capacity. A parked app is
restored from a snapshot on the first request and billed per GB-RAM-hour
while it runs. In our [idle-hour test](/articles/scale-to-zero-without-cold-starts)
the first HTTPS request after an hour idle got its first byte in 371.1 ms,
and the next in 89.1 ms. If that first request matters, keep a minimum of
one instance with `gregale app scale my-api --min 1` and pay for that
instance's RAM all day instead.

Related: [AWS Lambda timeout limit](/articles/aws-lambda-timeout-limit),
[cold start times by language](/articles/cold-start-times-by-language)
and [staging shutdown schedule vs automatic sleep](/articles/staging-shutdown-schedule-vs-auto-sleep).

Sources: AWS's Lambda price list for US East, the [Lambda pricing
page](https://aws.amazon.com/lambda/pricing/) and the [provisioned
concurrency guide](https://docs.aws.amazon.com/lambda/latest/dg/provisioned-concurrency.html),
checked 20 December 2026.
