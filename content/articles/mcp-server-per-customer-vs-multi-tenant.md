**Run one shared MCP server for all customers, and enforce the tenant in
the database rather than in each tool: map the caller's token to a tenant,
set it per transaction, and let PostgreSQL row-level security filter every
query. In our test, a shared server whose tool forgot the tenant filter
returned both customers' invoices to every token. With RLS on, each token
saw only its own rows. Give a customer their own server when they need
their own data store, region or release schedule.**

```sql
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON invoices
  USING (tenant_id = current_setting('app.tenant_id', true));
-- the MCP server connects as mcp_app, which does not own the table
```

```python
@mcp.tool
async def list_invoices(limit: int = 10) -> list[dict]:
    tenant = tenant_for_token(get_access_token())      # from your auth layer
    async with pool.connection() as conn, conn.transaction():
        await conn.execute("SELECT set_config('app.tenant_id', %s, true)", (tenant,))
        cur = await conn.execute("SELECT id, total_cents FROM invoices LIMIT %s", (limit,))
        return await cur.fetchall()  # pool opened with row_factory=dict_row
```

## What we saw

FastMCP 4.2.10 with psycopg 3.3.10 and PostgreSQL 16.15, on 20 December 2026. Two synthetic tenants: acme with 3 invoices and globex with 2. Three
tokens: two for acme agents and one for globex. The `list_invoices` tool
deliberately had no `WHERE tenant_id = …`.

| Setup                                             | acme tokens          | globex token                     |
| ------------------------------------------------- | -------------------- | -------------------------------- |
| Shared server, connects as the table owner        | 5 rows, both tenants | 5 rows, both tenants             |
| Shared server, app role, RLS, tenant set per call | 3 rows, acme only    | 2 rows, globex only              |
| Same, but the code forgets `set_config`           | 0 rows               | 0 rows                           |
| One server per tenant (acme's)                    | 3 rows               | "not authorized for this server" |

The first row is the common mistake: the table owner bypasses row-level
security by default, so enabling RLS changes nothing if the server logs in
as the owner. With a separate role the policy applied, and forgetting to
set the tenant returned nothing instead of everything. That is the failure
you want.

`set_config(..., true)` makes the setting local to the transaction, so it
can't leak to the next caller that reuses the pooled connection.

The shared server logged one line per call with the tenant attached:

```json
{
  "event": "tool_call",
  "tool": "list_invoices",
  "tenant": "acme",
  "call": "a9c49691",
  "rows": 3,
  "ms": 22.0
}
```

## Why tenants leak through MCP tools

### 1. The model chooses the arguments

A tool that takes `customer_id` as an argument trusts the model to pass the
right one. Derive the tenant from the token on the server, never from tool
input.

### 2. Tool scopes aren't row scopes

OAuth scopes decide which tools a caller can see. They don't decide which
rows a tool returns. That check belongs in the query, or below it.

### 3. Connection pools carry state

A session-level `SET app.tenant_id` stays on the connection and the next
request inherits it. Set it inside the transaction.

## Shared or per customer

Checked 20 December 2026, against the [MCP authorization
spec](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization)
and the [PostgreSQL row security
docs](https://www.postgresql.org/docs/16/ddl-rowsecurity.html):

| Criterion       | One shared server                  | One server per customer                    |
| --------------- | ---------------------------------- | ------------------------------------------ |
| Isolation       | RLS and token-to-tenant mapping    | Separate process, database and credentials |
| Releases        | One for everyone                   | Per customer, can lag behind               |
| Noisy neighbour | Per-tenant rate limits needed      | Contained                                  |
| Logs and audit  | One stream, filter by tenant       | One stream per customer                    |
| Cost            | One app                            | One app per customer                       |
| Wins when       | Many small customers on one schema | Few large customers with their own data    |

## On Gregale

MCP hosting is on Hobby, Pro and Scale. A shared server is one app, and
its tools are listed in `auth.tool_scopes`, an allowlist per tool; as
Gregale's [MCP hosting docs](/docs/mcp-hosting) put it, your tool code must
still check that the caller owns the records it asks for. For per-tenant
fairness on a shared server, an [edge rate limit](/docs/edge-rate-limits)
keyed by a JWT claim (`--throttle-jwt-claim`) gives each tenant its own
bucket; add `--throttle-missing-key-policy reject` so requests without the
claim get a 401 instead of sharing one bucket.

Per-customer servers each count as a deployed app: 5, 25 or 100 on Hobby,
Pro and Scale. You pay for app RAM plus 8 MB per instance only while it
runs, so a customer's server that nobody calls parks and costs nothing for
compute; the first call after that waits for it to wake.

Related: [MCP server hosting](/articles/mcp-server-hosting), [schema-per-tenant Postgres](/articles/postgres-schema-per-tenant), [per-tenant API rate limiting](/articles/per-tenant-api-rate-limiting-without-redis), [onboarding and offboarding SaaS customers](/articles/multi-tenant-saas-customer-onboarding-and-offboarding) and [logging MCP tool failures](/articles/mcp-tool-failure-logging).

Sources: the MCP spec and PostgreSQL docs linked above, checked 20
December 2026. Results reproduced locally with FastMCP 4.2.10, psycopg
3.3.10 and PostgreSQL 16.15.
