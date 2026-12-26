If MongoDB Atlas connects from your laptop but times out after you deploy Express, check **the IP your server connects from** and **whether it can reach the Atlas port**. Atlas checks the project's IP access list. Your laptop's approved IP does not authorize your deployed app. Keep Atlas where it is: Gregale can run the Express API while your data stays in Atlas.

[Download the Express starter](/examples/express-mongodb-atlas-static-ip.zip)

**Requirements:** Gregale [Scale](/pricing), a [static egress IPv4 assigned by support](/docs/static-egress-ip), and an Atlas project using its public endpoint with permission to manage its IP access list. The documented pin applies to production deploys, not staging or PR previews. This guide does not cover private endpoints or VPC peering.

| Check | Where to fix it |
| --- | --- |
| Your app has no fixed outbound IPv4 | Gregale static egress |
| Atlas receives the request from an unlisted source | Atlas project IP access list |
| The driver cannot reach the node's TCP port | Gregale outbound port policy |
| Atlas rejects the username or password | Atlas database user or the `MONGODB_URI` secret |

## 1. Deploy an Express app you can test safely

Install the [Gregale CLI](/docs/install), extract the starter and choose a new app slug. Keep the app's default bearer protection enabled.

```bash
APP=choose-a-unique-express-slug
gregale deploy --source=worktree --path . --name "$APP"
gregale app "$APP" static-egress-ip show
```

Pick only an IPv4 already assigned to your account. If no address is available, or the endpoint returns `no such API route`, stop and confirm availability with Gregale before going further. A successful HTTP deploy does not prove static egress is enabled.

## 2. Allowlist one address and enable the Atlas port

In Atlas, open **Network Access → IP Access List**. Add the assigned outbound IPv4 as a single `/32`; do not enter the IP of your laptop, app hostname or `0.0.0.0/0`. For an existing integration, add the new address before pinning it and keep the previous restricted entry until the new path works.

Enable the TCP port used by Atlas (typically `27017`), pin the assigned address, then restart the app so it can move to the pinned node. Confirm the port from your own Atlas connection details.

```bash
gregale app egress-ports add "$APP" 27017
gregale app "$APP" static-egress-ip set "$PINNED_IP"
gregale app restart "$APP"
```

A pin attaches the app to one compute node; if that node goes down, the app cannot start elsewhere until it returns or the address is moved. [See the static egress limitations](/docs/static-egress-ip#what-changes).

## 3. Set the database secret and verify a real ping

Copy the Atlas driver URI for a dedicated database user with only the app's required permissions. Keep the Atlas-provided `mongodb+srv://` hostname so the driver can discover the cluster's nodes. Use the Gregale secret store, not frontend configuration, source code or a build argument.

```bash
printf 'MONGODB_URI=%s\n' "$MONGODB_URI" | \
  gregale env set --app "$APP" --from-stdin --restart
unset MONGODB_URI
```

From an authorized client, call `https://$APP.gregale.app/db-check`. A **200** with `{"mongodb":"reachable"}` means the app sent a real MongoDB ping. A **503** with `not_configured` means the secret is missing; `unreachable` means the driver could not complete the ping. Check IP access, TCP port, DNS and database credentials separately; a timeout does not identify which one failed. An anonymous **401** is the app's HTTP access policy, not an Atlas error. The starter never includes the URI in its response.

For an isolated Atlas test project, compare a fresh connection with and without the single test `/32`. Restart between checks so you don't mistake a reused database connection for an allowlist pass. Don't remove entries from a live project's shared access list for a test. Remove the test entry and revoke the test user afterward.

## Verification status

The starter's driver connected to a disposable local MongoDB instance and returned 200. On Gregale, the Express container deployed, and an authenticated request without a database secret returned the expected redacted 503. Anonymous access was denied.

The production static egress endpoint returned 404 (`no such API route`) for the test account. A pinned IP and a real Atlas allowlist test are **not verified**. This draft should not be published until a fresh connection to disposable Atlas fails without the assigned `/32` and succeeds with only that entry.

Sources: [Atlas connection troubleshooting](https://www.mongodb.com/docs/atlas/troubleshoot-connection/), [Atlas IP access list](https://www.mongodb.com/docs/atlas/security/ip-access-list/), [Gregale outbound networking](/docs/networking#outbound-connections).
