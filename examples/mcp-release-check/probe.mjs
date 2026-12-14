import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const protocol = '2026-07-28';
const meta = {
  'io.modelcontextprotocol/protocolVersion': protocol,
  'io.modelcontextprotocol/clientInfo': { name: 'release-check', version: '1' },
  'io.modelcontextprotocol/clientCapabilities': {},
};

async function rpc(url, method, params) {
  const id = randomUUID();
  const response = await fetch(url, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      'MCP-Protocol-Version': protocol,
      'MCP-Method': method,
      ...(params.name ? { 'MCP-Name': params.name } : {}),
    },
    body: JSON.stringify({ jsonrpc: '2.0', id, method, params: { ...params, _meta: meta } }),
  });
  const data = await response.text();
  if (!response.ok) throw new Error('HTTP ' + response.status);
  const messages = response.headers.get('content-type')?.includes('text/event-stream')
    ? data
        .split(/\r?\n/)
        .filter((line) => line.startsWith('data:'))
        .map((line) => JSON.parse(line.slice(5)))
    : [JSON.parse(data)];
  const reply = messages.find((m) => m.id === id && m.jsonrpc === '2.0');
  if (!reply) throw new Error('missing JSON-RPC reply');
  if (reply.error) throw new Error('RPC ' + reply.error.code);
  if (reply.result?.isError) throw new Error('tool error');
  return reply.result;
}

// Keep the call independent so we can distinguish failed discovery from an unavailable app.
export async function probe(url) {
  const request = async (method, params, select) => {
    const start = performance.now();
    try {
      const value = select(await rpc(url, method, params));
      assert.ok(value);
      return { value, ms: Math.round(performance.now() - start) };
    } catch (error) {
      return { error: error.message, ms: Math.round(performance.now() - start) };
    }
  };
  const [list, greet] = await Promise.all([
    request('tools/list', {}, (r) =>
      r.tools
        .map((t) => t.name)
        .sort()
        .join(',')
    ),
    request(
      'tools/call',
      { name: 'greet', arguments: { name: 'sample' } },
      (r) => r.content[0].text
    ),
  ]);
  return { list, greet };
}

export function original(row) {
  return row.list.value === 'add,greet,stream_demo' && row.greet.value === 'Hello, sample!';
}
