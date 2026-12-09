**A `401` or `403` error on a remote Streamable HTTP MCP server points to three distinct layers depending on the response header or JSON error code: `WWW-Authenticate: Bearer realm="apps"` (platform API-key gate still enabled), OAuth `/.well-known/oauth-protected-resource` or `--resource` URL mismatches, or `403 tool_access_denied` from missing `tool_scopes` entries in `gregale-mcp.json`.**

## Symptom-to-fix diagnostic table

| What the client receives                                   | Exact cause                                                                                                      | Fix                                                                                                                                       |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `401` with `Bearer realm="apps"`                           | App was first deployed with generic `gregale deploy`, leaving Gregale's platform API-key gate turned on          | Open the app gateway (`gregale app my-mcp --no-require-authn`), verify `auth` in `gregale-mcp.json`, then run `gregale mcp server deploy` |
| `401` on OAuth handshake or discovery                      | `resource` URL mismatch (`--resource`), wrong `--issuer`, or stale JWKS endpoint in `gregale-mcp.json`           | Set `--resource` to your **exact final public URL** (e.g. `https://private-mcp.gregale.app/mcp`), not localhost                           |
| `403 tool_access_denied` (or missing tool in `tools/list`) | Tool registered in code (`server.js` / `server.py`) is **missing from `auth.tool_scopes`** in `gregale-mcp.json` | Add `"my_tool": []` (or required scope strings) to `tool_scopes` and redeploy                                                             |
| `403` naming missing scope                                 | Caller's JWT lacks a scope listed under `tool_scopes`, `resource_scopes`, or `prompt_scopes`                     | Mint a token carrying the required scope or update the scope array                                                                        |
| Deploy fails probe on OAuth server                         | `gregale mcp server deploy` tried to list `tools/list` without a caller token                                    | Pass `--token-env MCP_ACCESS_TOKEN` so Gregale sends a read/discovery token during pre-traffic check                                      |

## 1. Clearing `Bearer realm="apps"` vs external OAuth

Every normal web app on Gregale defaults to requiring a Gregale API key (`Bearer realm="apps"`). First-time deploys through `gregale mcp server deploy` configure streaming and open app-level auth (`--no-require-authn`) so `gregale-mcp.json` handles access instead. If the app already existed behind `gregale deploy`, clear the platform gate first:

```sh
gregale app my-mcp --no-require-authn
gregale mcp server deploy --path . --name my-mcp --token-env MCP_ACCESS_TOKEN
```

## 2. Aligning `--resource` & `/.well-known/oauth-protected-resource`

Remote MCP OAuth clients inspect the server's `WWW-Authenticate` challenge and fetch `/.well-known/oauth-protected-resource` metadata to validate audience (`aud`) and issuer claims. When initializing an OAuth-protected server:

```sh
gregale mcp server init --path ./private-mcp \
  --auth external-oauth \
  --issuer https://identity.example.com \
  --jwks-url https://identity.example.com/jwks \
  --resource https://private-mcp.gregale.app/mcp \
  --scopes mcp:tools
```

`--resource` **must** match the exact public URL clients call (`https://...` including `/mcp`, or your custom domain if attached). If you attach a custom domain later, update `resource` in `gregale-mcp.json` so JWT `aud` checks match.

## 3. Fixing `403 tool_access_denied` (`tool_scopes` allowlist)

In `gregale-mcp.json`, `auth.tool_scopes`, `resource_scopes`, and `prompt_scopes` act as **strict allowlists**, even when an endpoint uses open auth (`[]`). Registering a tool in code without adding it to `tool_scopes` hides it from `tools/list` and returns `403 tool_access_denied`:

```json
"tool_scopes": {
  "add": [],
  "greet": [],
  "lookup": ["mcp:read"],
  "stream_demo": []
}
```

Always inspect what a caller actually sees via `gregale mcp client tools --app my-mcp` after deploying.

## Limits

- Even after JWT scope verification succeeds at the MCP contract layer, your tool handlers must still enforce row/record ownership per caller (`sub`).

See [Host an MCP server](/docs/mcp-hosting) and [Host a TypeScript MCP server with OAuth](/articles/host-typescript-mcp-server-oauth-scale-to-zero).

## Sources

All error codes, header names, and CLI flags come directly from [Host an MCP server](/docs/mcp-hosting).
