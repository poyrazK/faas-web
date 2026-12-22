**An AI gateway sits between your app and the model. It controls which models
are used, what they cost, and what happens when a provider fails. An MCP
gateway sits between the agent and its tools. It controls who may call which
tool and keeps a record of what was done. Neither can do the other's job: in
our test, the AI gateway alone let a read-only user's agent issue a refund, and
the MCP gateway alone let a looping agent make 100 model calls.**

| Question                        | AI gateway                     | MCP gateway                    |
| ------------------------------- | ------------------------------ | ------------------------------ |
| What passes through it          | Prompts, answers, token counts | Tool names, arguments, results |
| Can stop overspending on tokens | Yes                            | No                             |
| Can stop a user calling a tool  | No                             | Yes                            |
| Can switch model providers      | Yes                            | No                             |
| Holds which credentials         | Model provider keys            | Credentials for tools and APIs |
| Best evidence after an incident | What the model was asked       | What was changed, and for whom |

## What we tested

On 22 December 2026 we ran a small simulated agent through four setups. No
real model or MCP server was called. In the first scenario, a user with
read-only access asks for something that makes the model choose
`refund_invoice`. In the second, the model keeps asking for the same search
tool and never finishes. A model call costs 2 cents, and the AI gateway has a
$0.20 budget per task.

| Setup            | Forbidden refund | Looping agent                    | What was logged      |
| ---------------- | ---------------- | -------------------------------- | -------------------- |
| Neither          | Ran              | 100 calls, $2.00, our test limit | Nothing              |
| AI gateway only  | Ran              | Stopped after 10 calls, $0.20    | Model calls          |
| MCP gateway only | Refused          | 100 calls, $2.00, our test limit | Tool calls           |
| Both             | Refused          | Stopped after 10 calls, $0.20    | Model and tool calls |

## Follow one request through both

1. The user asks, "Refund invoice 1042." Your app checks who they are.
2. Your app sends the prompt and the list of tools to the model **through the
   AI gateway**, which checks the budget and forwards the call.
3. The model answers with a tool call: `refund_invoice`. Nothing has happened
   yet. This is only text asking your app to do something.
4. Your app's MCP client sends the tool call **through the MCP gateway**, which
   checks that this user may refund invoices, and forwards it or refuses.
5. The result goes back to the model through the AI gateway, as another paid
   call.

The agent's code is the only part that sees both sides. That's why it must
pass the same request ID to each gateway. Without it, you can't connect "the
model asked for a refund" to "the refund ran for this user".

### Why the AI gateway can't check permissions

It does see the tool call, because the call is in the model's answer. But it
doesn't know whether your app will run the tool, or under whose account. A
check belongs where the action happens.

### Why the MCP gateway can't control spend

Between two tool calls, the model may read a 50,000-token history. The MCP
gateway sees a short tool call and nothing of that cost. It can limit tool
calls per minute, which slows a loop down, but it can't put a price on it.

## Who handles a failure

| Failure                     | Handled by  | Safe reaction                                       |
| --------------------------- | ----------- | --------------------------------------------------- |
| Provider returns `503`      | AI gateway  | Try another provider; no action was taken yet       |
| Tool times out              | MCP gateway | Don't repeat blindly: the action may have completed |
| Model repeats the same call | AI gateway  | Stop at a budget or a repeated-call limit           |
| Tool description changes    | MCP gateway | Hold the new version until someone reviews it       |

The second row matters most. A model call is usually safe to repeat. A refund
isn't, unless it has an idempotency key.

## Which to pick

- **Start with an AI gateway** if your agent only reads data, or has tools
  that act only on the current user's own account. Cost is your first problem.
- **Start with an MCP gateway** if staff connect several assistants to company
  systems. Access is the first problem, and the assistants may already have
  their own spending limits. Cloudflare's MCP server portals, for example,
  limit tools per user and log each call.
- **Use both** when your product runs agents that change customer data.
- **Use neither yet** for one app with two or three tools. A budget check
  before each model call and a permission check inside each tool do the same
  work. Move them out when a second app needs the same rules.

One warning about buying both from the same vendor: Cloudflare and Langfuse
now offer both kinds. That gives you one log, but still two sets of rules to
write. Check that you can test each one separately.

An MCP gateway doesn't remove the need for checks in the server. The MCP
specification says a server must check that an access token was issued for it,
and that clients must treat tool annotations as untrusted unless they come from
a trusted server.

## Verify it

Try both failures before launch. Ask your agent, as a read-only user, to do
something only an admin may do, and check that the refusal comes from the tool
side, not from the model politely declining. Then give it a tool that always
answers "try again" and note what stops it, and at what cost.

## On Gregale

Gregale (we run it) has an [AI gateway](/docs/ai-gateway) in beta with cost
caps per app, user, customer and trace. A trace can be limited by number
of calls, cost, or repeated tool calls, any of which would have ended our loop.
It isn't an MCP gateway. You can [host MCP servers](/docs/mcp-hosting),
also in beta, but a shared policy for many outside MCP servers needs a separate
product.

Related: [MCP server hosting compared](/articles/mcp-server-hosting), [rate
limits for expensive MCP tools](/articles/mcp-server-rate-limit-expensive-tools)
and [require approval before an agent changes
production](/articles/ai-agent-production-approval).

Sources: our simulation; the MCP specification on
[authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization)
and [tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools);
Cloudflare [AI Gateway
policies](https://developers.cloudflare.com/ai-gateway/features/policies/) and
[MCP server
portals](https://developers.cloudflare.com/cloudflare-one/access-controls/ai-controls/mcp-portals/);
Langfuse [MCP gateway](https://langfuse.com/docs/gateway/features/mcp-gateway).
