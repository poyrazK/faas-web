import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { original, probe } from './probe.mjs';

const cli = process.env.GREGALE_CLI || 'gregale';
const version = JSON.parse(execFileSync(cli, ['--non-interactive', '--json', 'version'])).version;
console.log('Gregale CLI', version);
if (existsSync('candidate')) throw new Error('Use a new folder. candidate already exists.');
execFileSync(cli, ['--non-interactive', '--json', 'mcp', 'server', 'init', '--path', 'candidate'], {
  stdio: 'inherit',
});
execFileSync('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], {
  cwd: 'candidate',
  stdio: 'inherit',
});
execFileSync('npm', ['test'], { cwd: 'candidate', stdio: 'inherit' });
const path = 'candidate/app.js';
const source = readFileSync(path, 'utf8');
assert.ok(
  source === readFileSync('stable/app.js', 'utf8'),
  'Generate both starters with the same Gregale CLI.'
);
assert.ok(
  readFileSync('stable/package-lock.json').equals(readFileSync('candidate/package-lock.json')),
  'Dependencies differ.'
);
const anchor = '    const observation = observeProtocolRequest(req, res, log);';
const greeting = 'Hello, ${name}!';
for (const match of [anchor, greeting]) {
  assert.equal(
    source.split(match).length,
    2,
    'Starter changed. Review app.js before adapting this example.'
  );
}
const injection = [
  "    if (req.body?.method === 'tools/list') {",
  "      return jsonRpcError(res, req.body.id, -32603, 'sample catalog unavailable');",
  '    }',
].join('\n');
writeFileSync(
  path,
  source.replace(anchor, injection + '\n' + anchor).replace(greeting, 'Candidate, ${name}!')
);

async function check(module, folder, broken) {
  const config = JSON.parse(readFileSync(folder + '/gregale-mcp.json', 'utf8'));
  const { app, handler } = module.createApp(config, { log: () => {} });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const base = 'http://127.0.0.1:' + server.address().port;
    const health = await fetch(base + '/healthz');
    await health.text();
    const sample = await probe(base + '/mcp');
    console.log(JSON.stringify({ folder, health: health.status, ...sample }));
    assert.equal(health.status, 200);
    if (broken) {
      assert.equal(sample.list.error, 'RPC -32603');
      assert.equal(sample.greet.value, 'Candidate, sample!');
    } else {
      assert.ok(original(sample));
    }
  } finally {
    server.close();
    await handler.close();
  }
}
await check(await import('./stable/app.js'), 'stable', false);
await check(await import('./candidate/app.js'), 'candidate', true);
