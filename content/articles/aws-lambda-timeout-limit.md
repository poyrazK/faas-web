**The maximum AWS Lambda timeout is 30 minutes (1,800 seconds) per invocation.
AWS doubled it from 15 minutes on November 19, 2026. The default is still 3
seconds.** The 30-minute limit covers on-demand functions called synchronously,
asynchronously and through event source mappings, in all commercial Regions. On
Lambda Managed Instances, asynchronous calls and event source mappings can run
for up to 90 minutes.

```bash
aws lambda update-function-configuration \
  --function-name my-function \
  --timeout 1800
```

Whatever calls the function can still give up sooner. API Gateway REST APIs
wait 29 seconds by default, HTTP APIs at most 30, and the Python SDK 60.

_Gregale publishes this page. AWS’s limits come from its own docs, checked on
December 25, 2026: [function timeout](https://docs.aws.amazon.com/lambda/latest/dg/configuration-timeout.html),
[Lambda quotas](https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html),
[timeouts of synchronous callers](https://docs.aws.amazon.com/lambda/latest/dg/lambda-services.html#lambda-services-caller-limits),
and the [30-minute](https://aws.amazon.com/blogs/compute/announcing-30-minute-timeout-for-on-demand-aws-lambda-event-functions/)
and [90-minute](https://aws.amazon.com/blogs/compute/announcing-90-minute-function-timeout-on-aws-lambda-managed-instances/)
announcements. Gregale’s limits come from its [plans page](/docs/plans)._

## Which timeout did you hit?

| What you see                                            | What stopped                               | Next step                                                               |
| ------------------------------------------------------- | ------------------------------------------ | ----------------------------------------------------------------------- |
| `Task timed out after 3.00 seconds` in CloudWatch       | The function still has the default timeout | [Raise it](#how-to-increase-the-lambda-timeout)                         |
| `Task timed out` at a value you set                     | The work took longer than you allowed      | [Find the slow part](#why-a-function-times-out-when-it-shouldnt) first  |
| 504 from API Gateway after 29 or 30 seconds             | API Gateway; the function keeps running    | [Answer first, work later](#why-it-still-times-out-at-29-or-30-seconds) |
| `ReadTimeoutError`, and the work ran two or three times | Your SDK client gave up and called again   | [Raise the client’s read timeout](#the-sdk-calls-a-slow-function-again) |
| `INIT_REPORT … Status: timeout`                         | Startup code took more than 10 seconds     | [Shorten or move the init work](#the-init-phase-has-its-own-limit)      |
| An SQS message is processed twice                       | The message became visible during the run  | [Raise the visibility timeout](#sqs-raise-the-visibility-timeout-first) |
| A value above 1,800 is rejected                         | Lambda’s validation                        | [Pick another service](#when-the-job-needs-more-than-30-minutes)        |

## AWS Lambda timeout limits by type

| What                              | Limit                                                                                                  |
| --------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Default function timeout          | 3 seconds                                                                                              |
| On-demand functions               | 1,800 seconds (30 minutes) for synchronous, asynchronous and event source mapping calls                |
| Lambda Managed Instances          | 30 minutes synchronous; 5,400 seconds (90 minutes) for asynchronous calls and event source mappings    |
| Durable functions                 | Up to a year for an execution started asynchronously; each invocation inside it keeps the limits above |
| Lambda Web Functions, per request | 30 seconds by default, 3 to 900 seconds                                                                |
| Lambda MicroVMs                   | Up to 8 hours per MicroVM                                                                              |
| Init phase, on demand             | 10 seconds                                                                                             |
| Init phase, other modes           | 15 minutes with provisioned concurrency, SnapStart or Managed Instances                                |

The 90 minutes on Managed Instances don’t apply to Amazon MQ and Amazon
DocumentDB event source mappings. If you set a Managed Instances function to 90
minutes and call it synchronously, that call still stops at 30.

### How the limit changed

| Since             | Longest invocation                                 |
| ----------------- | -------------------------------------------------- |
| 2014 (launch)     | 60 seconds                                         |
| 2015              | 5 minutes                                          |
| 2018              | 15 minutes                                         |
| September 2026    | 90 minutes on Managed Instances, asynchronous only |
| November 19, 2026 | 30 minutes on demand, and for synchronous calls    |

Many guides, forum answers and AI assistants still say 15 minutes. A function
created before the change keeps its configured timeout, so nothing raises it for
you. If your tooling refuses 1,800, update it: an old linter or provider version
may still check for 900.

## How to increase the Lambda timeout

In an AWS SAM or CloudFormation template:

```yaml
Resources:
  MyFunction:
    Type: AWS::Serverless::Function
    Properties:
      Timeout: 1800
```

In Terraform, set `timeout = 1800` on `aws_lambda_function`. In the CDK, pass
`timeout: Duration.minutes(30)`. In the console, open the function, choose
**Configuration → General configuration → Edit**, and set **Timeout**.

The new value applies to invocations that start after the update. For event
source mappings, AWS says to allow a few minutes. Read back what’s live with:

```bash
aws lambda get-function-configuration \
  --function-name my-function --query Timeout
```

**Don’t set every function to 1,800.** You pay for the time a function runs,
not for its timeout, so a high value costs nothing until something hangs. Then a
stuck call at 1 GB runs for 1,800 GB-seconds, about 3 cents at the us-east-1
x86 price of $0.0000166667 per GB-second, and a thousand of them cost $30. A
limit just above your slowest normal run stops that early.

### SQS: raise the visibility timeout first

If SQS triggers the function, set the queue’s visibility timeout to at least six
times the function’s timeout, and do it before you raise the function:

```bash
aws sqs set-queue-attributes --queue-url "$QUEUE_URL" \
  --attributes VisibilityTimeout=10800
```

Lambda checks the two values when you create the event source mapping, but not
when you change the function’s timeout later. If the function’s limit passes the
queue’s, a message can become visible again while the first run is still working
on it, and it gets processed twice. For a 30-minute function that means 3 hours;
SQS allows up to 12.

## Why it still times out at 29 or 30 seconds

Raising the function’s timeout doesn’t make the caller wait longer. AWS lists how
long each synchronous caller waits:

| Caller                           | How long it waits          |
| -------------------------------- | -------------------------- |
| Amazon Cognito user pool trigger | 5 seconds                  |
| API Gateway REST API             | 29 seconds by default      |
| API Gateway HTTP API             | 30 seconds, the maximum    |
| AWS Step Functions               | Until the function returns |
| Lambda function URL              | Until the function returns |

When the caller gives up, the function keeps running until it returns or reaches
its timeout, and AWS charges you for that time. So a user who reloads the page
after a 504 can start the same work again while the first run is still going.

You have three ways out:

1. **Answer first, work later.** Save the job, call the function
   asynchronously, and return `202` with an ID the client can poll. This works
   behind any gateway.
2. **Use a function URL**, which waits until the function returns.
3. **Raise the REST API limit.** On a Regional or private REST API you can set
   the integration timeout above 29 seconds, but AWS says that may lower your
   account’s throttle quota for the Region. Edge-optimized APIs stay at 29.

### The SDK calls a slow function again

The AWS SDK for Python waits 60 seconds for a response by default. Then it
raises a read timeout, and it retries. The first invocation doesn’t stop, so
one `invoke` call can run your function several times.

We checked this on December 25, 2026 with boto3 1.45.8 and a local server that
answers too late, which counted the requests:

| Client settings                                 | Invocations from one `invoke` call | Result             |
| ----------------------------------------------- | ---------------------------------: | ------------------ |
| Default retry mode                              |                                  3 | `ReadTimeoutError` |
| `legacy` retry mode, the default in older boto3 |                                  5 | `ReadTimeoutError` |
| `total_max_attempts` set to 1                   |                                  1 | `ReadTimeoutError` |
| `read_timeout` longer than the run              |                                  1 | Success            |

Set both when you wait for a long function:

```python
import boto3
from botocore.config import Config

client = boto3.client("lambda", config=Config(
    read_timeout=1830,
    retries={"total_max_attempts": 1},
    tcp_keepalive=True,
))
client.invoke(FunctionName="my-function", Payload=b"{}")
```

AWS also says to turn on TCP keep-alive, as above, because a firewall or NAT
gateway in between can drop a quiet connection. With the AWS CLI,
`--cli-read-timeout 0` waits with no limit. If you don’t need the answer, pass
`InvocationType="Event"` and don’t wait at all.

## Why a function times out when it shouldn’t

AWS names the usual causes: an S3 download that is larger or slower than usual, a
downstream service that responds slowly, and input that needs more computation
than your tests used. Before you raise the limit:

- **Put a timeout on every outside call**, shorter than the function’s own, so a
  slow dependency fails with a clear error. A function in a VPC with no route
  to the internet hangs on such calls until it times out.
- **Give the function more memory.** Lambda allocates CPU in proportion to
  memory, and at 1,769 MB a function has the equivalent of one vCPU. A CPU-bound
  function can finish sooner and cost about the same.
- **Test with the largest input you expect**, not a small sample.
- **Stop before the limit does.** Ask the context how long is left, save where
  you are, and hand over the rest:

```python
def handler(event, context):
    done = event.get("done", 0)
    for item in load_items(start=done):
        if context.get_remaining_time_in_millis() < 30_000:
            return requeue(event | {"done": done})
        process(item)
        done += 1
```

### What happens after a timeout

- **Synchronous call:** the caller gets an error, and retrying is its job.
- **Asynchronous call:** Lambda runs the function up to two more times, one
  minute and then two minutes later. After that, the event goes to your
  dead-letter queue or on-failure destination, if you set one.
- **SQS:** the message becomes visible again after its visibility timeout and is
  tried again, until the queue’s `maxReceiveCount`.

A function can therefore do half its work and start over. Make it safe to run
twice before you make it run longer.

### The Init phase has its own limit

Code outside your handler runs in the Init phase, and an on-demand function gets
10 seconds for it. If that isn’t enough, Lambda runs the init again with the
first invocation, inside the function’s own timeout. With a 3-second timeout,
the second try can time out too, and the log shows `INIT_REPORT` with
`Status: timeout`.

Load large models and open connections lazily, or use provisioned concurrency or
SnapStart, which allow 15 minutes.
[Lambda provisioned concurrency cost](/articles/lambda-provisioned-concurrency-cost)
works out the price.

## When the job needs more than 30 minutes

| Option                   | Longest run                      | Best when                                                    |
| ------------------------ | -------------------------------- | ------------------------------------------------------------ |
| Durable functions        | Up to a year, started async      | The work is a series of steps, or waits on people or systems |
| Step Functions           | Many invocations in a row        | You already model the work as a state machine                |
| SQS fan-out              | 30 minutes per slice             | The input splits into independent pieces                     |
| Lambda Managed Instances | 90 minutes, asynchronous         | One long, steady computation, and you can pay for instances  |
| Lambda MicroVMs          | 8 hours, suspended time included | A session or process that needs its own machine              |
| Fargate, ECS, AWS Batch  | No limit like Lambda’s           | Hours of work in one container                               |

[Lambda vs Fargate for batch jobs](/articles/lambda-vs-fargate-batch-jobs-cost)
compares the prices. The same limits on other platforms are in
[the Vercel timeout guide](/articles/vercel-function-timeout-limit) and
[the Cloud Run timeout guide](/articles/cloud-run-timeout-limit), where a request
can take 60 minutes and a job 7 days.

## Where Gregale fits

For one long request, Lambda with a function URL now allows more than Gregale
does. Gregale’s HTTP request timeouts are 30 seconds on Free, 1 minute on Hobby,
5 minutes on Pro and 15 minutes on Scale. Background work runs as a container to
completion, with these limits:

| Gregale plan   | Longest job task |
| -------------- | ---------------: |
| Free ($0)      |          no jobs |
| Hobby ($10/mo) |        5 minutes |
| Pro ($30/mo)   |       30 minutes |
| Scale ($99/mo) |           1 hour |

If you’re already on AWS and the work fits in 30 minutes, staying on Lambda is
the simpler choice.

Gregale fits better when the limit isn’t the real problem, and the wiring is.
You deploy a normal web server or a Docker image, not a handler, and it gets an
HTTPS address with no API Gateway to configure. It parks when no requests arrive
and wakes with the next one. [AWS Lambda alternatives for event-driven
work](/articles/aws-lambda-alternatives-event-driven) compares it with the other
options, and
[scaling to zero](/docs/scale-to-zero) explains the sleep and the wake.

## What we verified

We read the Lambda and API Gateway limits in AWS’s docs and announcements on
December 25, 2026. We ran the boto3 test on our own computer against a local
server, not against Lambda, and used short timeouts to keep it quick. We didn’t
run a 30-minute invocation for this page. Gregale’s limits come from its plans
page and its plan limits table.
