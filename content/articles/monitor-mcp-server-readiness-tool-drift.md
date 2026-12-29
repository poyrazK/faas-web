**An MCP server can answer `200` on its health check while every MCP client
fails to use it.** `initialize` can break, `tools/list` can come back empty,
or a tool's description can change after users approved it. Gregale checks
the MCP protocol itself: it connects to every new version as an MCP client
before it gets traffic, lets you pin the tool catalog in a lock file and
fail on any change, and can probe the live server every minute and alert
you when it stops answering. All of it lists the catalog without calling
your tools. MCP hosting is on Hobby ($10 a month) and above. This page
shows the commands, a production run, and how uptime monitors, OpenStatus,
Cronitor and MCP-Scan compare.

## What a health check misses

A `/healthz` route or an HTTP uptime check tells you the process is up. It
doesn't tell you whether:

- the server completes the MCP `initialize` handshake for the protocol
  version clients use;
- `tools/list` returns the tools you expect, and not an empty list or an
  HTML error page behind a `200`;
- a tool's name, description or input schema changed. Clients show tool
  descriptions to the model, so a changed description changes what the
  agent does. Security researchers call a change after approval a "rug
  pull".

## 1. Every deploy is checked before traffic

```sh
gregale mcp server deploy --path . --name my-mcp
```

The new version starts with no traffic. Gregale connects to it as an MCP
client, lists its catalog and records a SHA-256 digest of it, and promotes
it only if discovery works. If a check fails, the version that was already
serving keeps serving.

This gate checks that the catalog lists, not that it matches what you
reviewed: a version with a changed tool description still deploys. Steps 3
and 4 catch that.

## 2. Check any deployment yourself

```sh
gregale mcp readiness --app my-mcp --release DEPLOYMENT_ID
```

```text
configuration: passed
initialize: passed
catalog: passed
catalog_digest: passed
```

It initializes the server, pings it and lists its catalog, without calling
tools. To check what tools return, call them from a client; see
[testing MCP tools with call_tool](/articles/fastmcp-client-call-tool-test). `--json` adds the protocol version, the number of tools and the
catalog digest. For a server behind OAuth, pass a probe token with
`--token-env`.

## 3. Pin the catalog and catch drift

Save what clients see today:

```sh
gregale mcp server lock --app my-mcp            # writes gregale-mcp.lock.json
```

Then there are three ways to compare against it:

```sh
# exact match: fails on any change, descriptions included
gregale mcp readiness --app my-mcp --release DEPLOYMENT_ID --baseline gregale-mcp.lock.json

# classify each change between two lock files
gregale mcp server diff --before old.lock.json --after new.lock.json --check

# keep watching the live endpoint
gregale mcp server watch --app my-mcp --baseline gregale-mcp.lock.json
```

- `readiness --baseline` is the strict one. Any difference fails the
  `expected_catalog` check.
- `diff` names each change and its severity. A removed tool is `breaking`
  and makes `--check` exit 1. A changed description is `informational` and
  doesn't. Use `--strict-catalog` to require review when a caller gains
  visibility of a definition, and use the exact `--baseline` check when a
  description change must stop you.
- `watch` reports drift as soon as it starts, then keeps polling (every 30
  seconds by default). Add `--tools`, `--resources` or `--prompts` to also
  subscribe to the server's change notifications.

Commit the lock file next to your code. Then a reviewer sees catalog changes
in the pull request, and CI can run the same comparison.

## 4. Monitor the live server and get alerted

A readiness policy with `monitor` turned on makes Gregale probe the live
server on a schedule. Save it with `gregale mcp readiness policy set`:

```json
{
  "expected_revision": "",
  "enabled": true,
  "endpoint": "/mcp",
  "max_age_seconds": 300,
  "roles": [
    {
      "name": "default",
      "protocol_version": "2026-07-28",
      "catalog_format": 1,
      "catalog_sha256": "<catalog_sha256 from readiness --json>",
      "monitor": { "enabled": true, "interval_seconds": 60, "failure_threshold": 2 }
    }
  ],
  "reason": "Monitor the public MCP endpoint"
}
```

```sh
gregale mcp readiness policy set --app my-mcp --file policy.json
gregale alert preset enable mcp_readiness_unhealthy --app my-mcp \
  --webhook-url https://example.com/hook --webhook-secret-stdin
gregale mcp readiness incidents --app my-mcp
```

Probes run every 60 seconds or more (`interval_seconds`, up to 3600) and
open an incident after `failure_threshold` failures in a row. The
`mcp_readiness_unhealthy` preset sends it to a webhook; `--channel` sends
it to a Slack, PagerDuty or email channel instead. Monitoring never moves
traffic. `gregale mcp readiness --help` also lists maintenance windows,
reminders and PagerDuty settings. The `mcp_catalog_drift` preset alerts on
catalog drift.

## Verified on Gregale, December 9, 2026

The Node starter from `gregale mcp server init` (3 tools, 1 resource, 1
resource template, 1 prompt), deployed to production with CLI rc.398. The
app was deleted afterwards.

| Test                                                                    | Result                                                                                                                                                                                                  |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mcp server deploy`                                                     | Promoted; discovery took 582 ms                                                                                                                                                                         |
| `mcp readiness` on the live deployment                                  | `configuration`, `initialize`, `catalog` and `catalog_digest` passed in 1.8 s                                                                                                                           |
| `mcp server lock`                                                       | Lock file with 3 tools, 1 resource, 1 template and 1 prompt                                                                                                                                             |
| Changed the `greet` description and deployed again                      | Promoted: the deploy gate doesn't compare against the lock                                                                                                                                              |
| `readiness --baseline` with the old lock                                | `expected_catalog: failed Role-visible catalog differs from the expected baseline`                                                                                                                      |
| `mcp server diff` old lock vs new                                       | `description_changed` on `greet`, `informational`; `--check` exit 0                                                                                                                                     |
| `mcp server diff` with a tool removed                                   | `tool_removed`, `breaking`; `--check` exit 1                                                                                                                                                            |
| `mcp server watch` with the old lock                                    | `MCP catalog drift (initial)` naming the `greet` description, then kept watching                                                                                                                        |
| Readiness policy: probe every 60 s, alert after 2 failures              | Saved                                                                                                                                                                                                   |
| Broke the public endpoint with an edge rule that returned 403 on `/mcp` | Incident opened about 2 minutes later: `consecutive_failures: 2`, `reason: protocol_failure`, `alert.fired`, and a webhook delivery was attempted (our test URL answered 405, so a retry was scheduled) |
| Removed that edge rule                                                  | The next probes passed and `alert.resolved` came 80 seconds later; the incident closed on its own                                                                                                       |

Not tested in this run: an OAuth server with a probe token, PagerDuty and
email channels, maintenance windows, and the `mcp_catalog_drift` preset.

## How other options compare

Checked December 9, 2026.

|                                                           | What it checks                                                                                                        | Catches a changed tool description                          | Where it runs                                           |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------- |
| Gregale                                                   | `initialize`, `ping` and the full catalog before each deploy and on a schedule; exact catalog digest                  | Yes, with `readiness --baseline` or the catalog drift alert | Built into the host                                     |
| HTTP uptime monitors (UptimeRobot, Pingdom, Better Stack) | An HTTP status code, sometimes a keyword                                                                              | No                                                          | External service                                        |
| OpenStatus                                                | A JSON-RPC `ping` monitor and a `tools/list` monitor, from up to 27 regions, with body assertions such as a tool name | Not covered in its guide                                    | External service                                        |
| Cronitor                                                  | A `tools/list` POST every few minutes; asserts `200` and that the body contains `tools`                               | Not covered in its guide                                    | External service                                        |
| MCP-Scan (now `snyk-agent-scan`)                          | Tool pinning: hashes tool descriptions and flags changes                                                              | Yes, on the machine where you run it                        | Your machine, against the servers in your client config |

An external monitor works for an MCP server on any host. The difference on
Gregale is that the same digest gates the deploy, so a version whose
catalog doesn't list never takes traffic. MCP-Scan protects the person
using a server; the Gregale checks protect the people running one.

## When a tool call is cut off

A slow tool fails with `503 request_budget_exceeded`. That is the app's time limit for one request,
not a broken server. Set it by hand, up to the plan's maximum: 60 seconds on Hobby, 300 on Pro and
900 on Scale.

```sh
gregale app update my-mcp --request-timeout 900
```

The first `gregale mcp server deploy` already sets 60 seconds on Hobby and 300 on Pro and Scale. A
tool that streams progress is less likely to hit a limit in the client too, so send progress
notifications, and don't buffer the whole answer in middleware.

If a deploy stops because `tools/list` failed,
[the old version keeps serving](/articles/mcp-server-hosting#what-happens-if-a-new-release-cannot-list-its-tools).
Run the same check against your own machine, then read the app's log. A server behind OAuth needs
`--token-env MCP_ACCESS_TOKEN` on the deploy, because the check has no token of its own.

```sh
gregale mcp server doctor --url http://127.0.0.1:8080/mcp --legacy
gregale logs my-mcp --follow
```

## Limits

- **Nothing calls your tools.** Readiness and monitoring list the catalog
  only, so a tool whose handler is broken still passes. Test handlers in
  CI, or with `gregale mcp server test` fixtures.
- **`diff` treats a description change as informational.** Use the exact
  `--baseline` check when any description change must fail.
- **The digest covers definitions, not code.** A change in what a handler
  does without a change in its definition isn't drift.
- **Servers behind OAuth need a probe token** for readiness and monitoring.
- **Probes run at most once a minute.** The policy is a JSON file you save
  with `readiness policy set` (or `PUT /v1/apps/APP/mcp-readiness-policy`),
  and changing the catalog means updating its `catalog_sha256`.

For deploys, logs and rollbacks over MCP, see
[hosting platforms with an MCP server](/articles/hosting-mcp-server-deploy-logs-rollback).
For where to host one and what it costs, see
[MCP server hosting compared](/articles/mcp-server-hosting) and
[how much it costs to host an MCP server](/articles/mcp-server-hosting-cost).

## Sources

Gregale facts come from the production run above, `gregale mcp` help in CLI
rc.398, and the [MCP hosting docs](/docs/mcp-hosting#readiness-checks-and-alerts).
Other options, checked December 9, 2026:
[OpenStatus: how to monitor an MCP server](https://www.openstatus.dev/docs/guides/how-to-monitor-mcp-server),
[Cronitor: monitor MCP servers](https://cronitor.io/guides/monitor-mcp-servers),
[Introducing MCP-Scan](https://invariantlabs.ai/blog/introducing-mcp-scan),
[mcp-scan on PyPI](https://pypi.org/project/mcp-scan/).
