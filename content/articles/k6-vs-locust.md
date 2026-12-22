**Both can catch a slow release, but not with the setup most people start with. We
froze a server for three seconds during a test. With 10 looping users, k6 and
Locust both passed it, with a 95th percentile of about 22 ms. With a fixed arrival
rate, k6 failed the build. Choose k6 for fixed rates and pass or fail rules, and
Locust if your scenarios need Python.**

| 30-second test, server frozen for 3 s   | Requests | 95th percentile | Caught it? |
| --------------------------------------- | -------- | --------------- | ---------- |
| k6, 100 arrivals a second               | 2,860    | 364 ms          | **Yes**    |
| k6, 10 users in a loop                  | 2,649    | 22 ms           | No         |
| Locust, 10 users, 10 requests/s each    | 2,680    | 23 ms           | No         |
| Same, plus a check on requests a second | 2,680    | 23 ms           | **Yes**    |
| Locust, 400 users, one request per 4 s  | 3,300    | 1,100 ms        | **Yes**    |

## What we tested

On 22 December 2026 we ran k6 1.5.0 and Locust 2.48.0 on one laptop against a small
local server that answers in about 20 ms. Once in each run it stopped answering for
three seconds. The goal was always 100 requests a second, and our
limits were 200 ms for the 95th percentile and 1% errors.

k6 2.4 is out by now. The settings we used are still in its documentation, but we
didn't run that version. This says nothing about how much load each tool can create.

## Why the simple setup misses it

### Looping users wait, too

Ten users each send a request, wait for the answer, pause for 80 ms and send the
next. When the server freezes, all ten wait. So the freeze shows up as ten slow requests among more
than 2,600, far below the 5% that would move the 95th percentile.

Real visitors don't stop arriving because your server is slow. At 100 a second, 300
people arrive in those three seconds, and all of them wait.

### Send at a fixed rate in k6

```js
import http from 'k6/http';

export const options = {
  scenarios: {
    steady: {
      executor: 'constant-arrival-rate',
      rate: 100,
      timeUnit: '1s',
      duration: '30s',
      preAllocatedVUs: 20,
      maxVUs: 400,
    },
  },
  thresholds: {
    http_req_duration: ['p(95)<200'],
    http_req_failed: ['rate<0.01'],
    dropped_iterations: ['count==0'],
  },
};

export default function () {
  http.get('http://localhost:8080/items/1');
}
```

k6 starts new requests on time, whatever happens to the earlier ones. If no user is
free at that moment, it counts the request as a `dropped_iteration`. We had 141 of
them, because k6 needed time to add users beyond the first 20. Check that number
too, or a frozen server looks better than it is. When
a threshold fails, k6 ends with exit code 99 and your CI job fails.

### Get close to it in Locust

Locust has no fixed arrival rate. Use many users that each send rarely:

```python
from locust import FastHttpUser, constant_throughput, events, task

class Visitor(FastHttpUser):
    wait_time = constant_throughput(0.25)   # one request every 4 s

    @task
    def item(self):
        self.client.get("/items/1")

@events.quitting.add_listener
def check(environment, **_):
    total = environment.stats.total
    if (
        total.fail_ratio > 0.01
        or total.get_response_time_percentile(0.95) > 200
        or total.total_rps < 95
    ):
        environment.process_exit_code = 1
```

```bash
locust -f load.py --headless -u 400 -r 100 -t 30s -H http://localhost:8080
```

With 400 users that is 100 requests a second. In the freeze, about 300 of them are
affected and not ten.

You need the check at the end. By default Locust fails a run only if requests fail,
so slow answers pass. The line about requests a second also catches the freeze with
only ten users: we got 90.7 instead of 100.

## Where they differ

| Question                         | k6                           | Locust                              |
| -------------------------------- | ---------------------------- | ----------------------------------- |
| Test language                    | JavaScript or TypeScript     | Python, with any package            |
| Fixed arrival rate               | Yes                          | No, approximate it with many users  |
| Pass or fail in CI               | Thresholds in the script     | You write a few lines               |
| Stop early when it goes wrong    | `abortOnFail`                | You write it                        |
| Live web page to change the load | A dashboard to watch         | Included, with a control for users  |
| Several machines                 | Kubernetes operator or cloud | Included, one main and many workers |
| Your own protocol                | An extension in Go           | A Python class                      |

## Which to pick

- **k6:** HTTP APIs, a fixed rate, and a test that must fail a build.
- **Locust:** your team writes Python, or the test needs your own Python code to
  sign requests, build data or speak another protocol.
- **Either:** a web page with login and a cart. Both can do it well.
- **Neither:** you only want to know if one endpoint got slower. `autocannon` or
  `hey` answers that in one line.

## Verify it

Test your test. Add a route to a test build that sleeps for three seconds once, or
pause the server's process in the middle of a run:

```bash
kill -STOP "$SERVER_PID"; sleep 3; kill -CONT "$SERVER_PID"
```

The run must fail. If it passes, it would miss the same thing in a real release. Then
run it three times without the pause. All three must pass, or your limits are too
tight.

Run the tool on another machine than the server, and don't test a shared or
production system without asking its owner.

## On Gregale

Gregale (we run it) has a load test in its own command line, `gregale test --load`,
in beta. It can use a fixed arrival rate and limits for the 95th and 99th percentile,
so for simple HTTP checks before a release you may need neither tool. For larger
scenarios use k6 or Locust against a preview of your app. Keep in mind that an idle
app has to wake up: warm it first, or count the first request separately.

Related: [load test an app with `gregale test`](/docs/scenario-tests-load),
[WebSocket load tests with k6](/articles/websocket-load-test-k6) and [Cloud Run
concurrency](/articles/cloud-run-concurrency-setting).

Sources: our test; k6 on [open and closed
models](https://grafana.com/docs/k6/latest/using-k6/scenarios/concepts/open-vs-closed/),
[dropped
iterations](https://grafana.com/docs/k6/latest/using-k6/scenarios/concepts/dropped-iterations/)
and [thresholds](https://grafana.com/docs/k6/latest/using-k6/thresholds/); Locust on
[wait times](https://docs.locust.io/en/stable/writing-a-locustfile.html), [running
without the web page](https://docs.locust.io/en/stable/running-without-web-ui.html)
and [several
machines](https://docs.locust.io/en/stable/running-distributed.html). Checked 22
December 2026.
