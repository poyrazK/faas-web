# Sign in to Gregale from an agent or script

> How an agent, script or CI job gets a credential for a Gregale account, uses it and gives it up.

This page is about access to Gregale itself. To protect the apps you host, read
[Authentication](https://gregale.dev/docs/auth.md).

With each method below, a person grants the access. They approve a browser sign-in,
create a key or connect a repository.

## Pick a method

| You are                                     | Use                                                                         | Credential                                       |
| ------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------ |
| A coding agent on someone's computer        | [CLI sign-in](#cli-sign-in)                                                 | A key for that device, good for 30 days          |
| An agent in an MCP client                   | [MCP server with OAuth](#mcp-server-with-oauth)                             | A connection the person can revoke               |
| An agent or script with nobody at a browser | [Agent key](#agent-key)                                                     | A key with limited permissions, good for 90 days |
| A GitHub Actions workflow                   | [GitHub Actions without a stored key](#github-actions-without-a-stored-key) | A deploy token good for five minutes             |

## CLI sign-in

Ask the person to run one of these:

```sh
gregale login            # opens a browser on this computer
gregale login --device   # prints a code to enter in a browser elsewhere
```

New users run `gregale signup` first and verify their email. The CLI keeps its key in
the operating system's keychain, and later `gregale` commands use it.

Check the result with `gregale --non-interactive --json whoami`. Exit code `2` means
nobody is signed in.

## MCP server with OAuth

The server is `https://api.gregale.dev/mcp`, in preview. Most MCP clients do these
steps for you once the person adds that URL:

1. Call the server without a token. It answers `401`, and the `WWW-Authenticate`
   header names the
   [protected resource document](https://api.gregale.dev/.well-known/oauth-protected-resource/mcp).
2. Read the
   [authorization server document](https://api.gregale.dev/.well-known/oauth-authorization-server/mcp)
   for the endpoints.
3. Register your client at the `registration_endpoint`, or use a client ID metadata
   document. Clients are public, so there is no client secret.
4. Use the authorization code flow with PKCE (`S256`). The person signs in and chooses
   what you may do and which apps you may use.
5. Exchange the code at the `token_endpoint`, and refresh the token when it expires.

The scopes are `gregale:read` and `gregale:write`. A connection ends after a week
without use, or 30 days after the person connected. They then approve it again.

## Agent key

The person creates the key and puts it in your environment as `GREGALE_TOKEN`:

```sh
gregale key create coding-agent --agent
```

An agent key can read apps and deploy by default. To make it wait for a person before
deletes and production changes, add `--approvals delete,production`. For permissions
and keys limited to one app, read
[Give a coding agent its own API key](https://gregale.dev/docs/agent-api-key.md).

`GREGALE_TOKEN` takes priority over a saved sign-in. The hosted MCP server also accepts
an agent key. `gregale mcp connect --headless` creates one and points the client at
`GREGALE_AGENT_KEY`.

## GitHub Actions without a stored key

A workflow in a connected repository can trade its GitHub identity token for a deploy
token that lasts five minutes. The job needs `permissions: id-token: write`.
`gregale github setup` writes the workflow. Read
[Deploy from source](https://gregale.dev/docs/deploy-from-source.md) for the setup and
[OIDC token exchange](https://gregale.dev/docs/auth.md#oidc-token-exchange) for the
request.

## Call the HTTP API

Send a key as a bearer token:

```sh
curl https://api.gregale.dev/v1/apps \
  -H "Authorization: Bearer $GREGALE_TOKEN"
```

The [API reference](https://gregale.dev/docs/api) and
[OpenAPI file](https://gregale.dev/openapi.json) list every operation. Errors are JSON
with a stable `code`.

| Response | Meaning                                       | What to do                                     |
| -------- | --------------------------------------------- | ---------------------------------------------- |
| `401`    | The credential is missing, expired or revoked | Ask the person to sign in or create a new key  |
| `403`    | The credential works but lacks permission     | Name the missing permission and ask the person |

Don't look for another credential after a `403`. The person chose those limits.

## Handle keys safely

- Never ask for a key or password in the chat, and never print one.
- Keep keys out of source files, command arguments and URLs.
- Use the narrowest permissions that do the job. A key created without `--agent` or
  `--scopes` has full access.

## Give up access

- CLI: `gregale logout` revokes the key that sign-in created.
- Key: the person runs `gregale key list`, then `gregale key delete KEY_ID`.
- MCP connection: the person runs `gregale mcp connection list`, then
  `gregale mcp connection revoke` with its ID.

## Read more

- [Set up Gregale in a coding agent](https://gregale.dev/agents.md)
- [Create, scope and rotate API keys](https://gregale.dev/docs/api-keys.md)
- [Choose which agent requests need approval](https://gregale.dev/docs/agent-approval-settings.md)
