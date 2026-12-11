**An MCP server is a program that gives AI applications such as Claude,
ChatGPT, Cursor and VS Code tools to call and data to read, through the Model
Context Protocol (MCP).** The AI application connects to the server, asks
what it offers, and lets the model use it: create a GitHub issue, query a
database, read a file. Because the protocol is the same everywhere, one
server works with every application that supports MCP. MCP's own docs
compare it to a USB-C port for AI applications.

This page follows the current specification, revision `2026-07-28`, which
made the protocol stateless. Much of what is written about MCP describes the
older, handshake-based versions; the changes are listed
[below](#what-changed-in-the-2026-07-28-specification).

## What an MCP server offers

A server can offer three kinds of things, and most offer at least tools:

| Feature       | What it is                                           | Example                                     |
| ------------- | ---------------------------------------------------- | ------------------------------------------- |
| **Tools**     | Functions the model can call                         | `create_issue`, `run_query`, `get_forecast` |
| **Resources** | Data the user or the model can read, each with a URI | a file, a database row, a document          |
| **Prompts**   | Ready-made messages and workflows the user can pick  | "review this pull request"                  |

Each tool describes its inputs with a JSON Schema, so the model knows what to
send without integration code written for that one tool. The specification
treats tools as arbitrary code execution: the application must ask the user
before it runs one, and a tool's own description of itself is untrusted
unless the server is.

The client side can offer something back. With **elicitation**, a server
asks the user for missing details, such as a confirmation or a choice, in the
middle of a request.

## How MCP works

MCP has three roles, borrowed from the way the Language Server Protocol
connects editors to programming languages:

- **Host:** the AI application the user works in, such as Claude Desktop,
  ChatGPT or Cursor.
- **Client:** the connector inside the host that talks to one server.
- **Server:** the program that offers tools, resources and prompts.

Messages are [JSON-RPC 2.0](https://www.jsonrpc.org/). A host lists a
server's tools, shows them to the model, and calls one when the model asks
for it:

```json
{
  "jsonrpc": "2.0",
  "id": 7,
  "method": "tools/call",
  "params": {
    "name": "get_forecast",
    "arguments": { "city": "Istanbul" }
  }
}
```

The server runs the tool and returns the result, as text or structured data,
which the host passes back to the model.

## Local and remote MCP servers

A server reaches its clients over one of two standard transports:

- **stdio (local).** The host starts the server as a process on the user's
  machine and exchanges messages over standard input and output. This suits
  servers that work with local files, a local Git repository or a desktop
  application, and needs no network or login.
- **Streamable HTTP (remote).** The server runs as a web service. Each
  message is an HTTP POST to one endpoint, such as
  `https://example.com/mcp`, and the reply comes back as JSON or as a stream
  of events for that request. Remote servers serve many users and cloud
  agents, so anything private sits behind OAuth, which the specification's
  authorization section defines.

The older HTTP+SSE transport has been deprecated since revision
`2025-03-26`. New servers use Streamable HTTP.

## Examples of MCP servers

- **GitHub's MCP server** is GitHub's official server for repositories,
  issues and pull requests. It runs as a remote server at
  `https://api.githubcopilot.com/mcp/` or locally.
- **Blender MCP** ([ahujasid/mcp-for-blender](https://github.com/ahujasid/mcp-for-blender))
  is a community plugin that lets a model build and change scenes in
  Blender. It is not affiliated with the Blender Foundation.
- **Reference servers** maintained by the MCP steering group show the
  protocol's features: Everything, Fetch, Filesystem, Git, Memory, Sequential
  Thinking and Time, in
  [modelcontextprotocol/servers](https://github.com/modelcontextprotocol/servers).
- **The MCP Registry** at
  [registry.modelcontextprotocol.io](https://registry.modelcontextprotocol.io/)
  lists published servers.

## What changed in the 2026-07-28 specification

The `2026-07-28` revision is the largest change since MCP launched:

- **No handshake.** The `initialize` exchange is gone. Every request carries
  its protocol version and the client's capabilities in `_meta`, and the
  server accepts or rejects each request on its own. Servers must implement
  `server/discover` so a client can learn what they support.
- **No protocol sessions.** The `Mcp-Session-Id` header is removed. A server
  that needs state across calls hands out its own identifiers and receives
  them back as ordinary tool arguments.
- **Multi round-trip requests.** Instead of the server sending requests of
  its own, it answers "input required", and the client retries the original
  request with the answers.
- **Deprecated:** roots, sampling and logging, and the HTTP+SSE transport.
- **Extensions:** long-running tasks moved out of the core into an
  extension, alongside MCP Apps (interactive UI inside a conversation) and
  Skills over MCP.

Without sessions, any copy of a server can answer any request, which makes a
remote server easier to run behind a load balancer. The specification also
defines how these servers and clients work with older, handshake-based ones.

## Who maintains MCP

Anthropic released MCP as an open protocol in November 2024. In December
2025, Anthropic donated it to the Agentic AI Foundation, a directed fund
under the Linux Foundation co-founded by Anthropic, Block and OpenAI. MCP's
maintainers still set its technical direction through Specification
Enhancement Proposals (SEPs). Official SDKs exist for TypeScript, Python, Go,
Java, Kotlin, C#, Ruby, Rust, Swift and PHP.

## Build and run your own MCP server

Start with an official SDK and run the server locally over stdio while you
build it. When other people or cloud agents need it, run it remotely over
Streamable HTTP: it then needs a URL with TLS, a way to check access tokens,
and a request timeout long enough for your slowest tool.

On Gregale, `gregale mcp server init` creates a working server in Node, Go or
Python, and `gregale mcp server deploy` puts it at
`https://<name>.gregale.app/mcp`. An idle server is parked and the next call
wakes it. MCP hosting is in beta. [MCP server hosting compared](/articles/mcp-server-hosting)
covers what a remote server needs from a host and compares eight platforms,
and [what it costs to host an MCP server](/articles/mcp-server-hosting-cost)
works out the monthly bill at three levels of use.

Sources: the [MCP specification, revision 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28),
its [changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog),
and the MCP announcement of the
[Agentic AI Foundation](https://blog.modelcontextprotocol.io/posts/2025-12-09-mcp-joins-agentic-ai-foundation/),
checked on 7 December 2026.
