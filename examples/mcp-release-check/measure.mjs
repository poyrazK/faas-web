import { execFileSync, spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { once } from 'node:events';
import { setTimeout as wait } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { original, probe } from './probe.mjs';

const cli = process.env.GREGALE_CLI || 'gregale';
const flags = ['--non-interactive', '--json'];
console.log('Gregale CLI', JSON.parse(execFileSync(cli, [...flags, 'version'])).version);
const baseline = JSON.parse(readFileSync('baseline.json', 'utf8'));
const app = baseline.app;
assert.match(app, /^mcp-check-[a-f0-9]{10}$/);
assert.equal(baseline.promoted, true, 'Stop. A healthy baseline must already be serving.');
const url = 'https://' + app + '.gregale.app/mcp';
assert.equal(baseline.endpoint, url);
const history = () =>
  JSON.parse(execFileSync(cli, [...flags, 'release', 'list', '--app', app], { encoding: 'utf8' }))
    .items;
const before = history();
const serving = before.find((row) => row.id === baseline.deployment_id);
assert.equal(serving?.traffic_percent, 100, 'Expected the tested baseline at 100%');
assert.ok(before.every((row) => row.app_id === serving.app_id && row.revision <= serving.revision));
const checked = readFileSync('candidate/app.js', 'utf8');
assert.ok(checked.includes('sample catalog unavailable') && checked.includes('Candidate, '));
const rows = [];
const sample = async (phase) => {
  const started = new Date().toISOString();
  const row = { phase, started, ...(await probe(url)) };
  rows.push(row);
  console.log(JSON.stringify(row));
  return row;
};
assert.ok(original(await sample('before')), 'Baseline failed. No deployment attempted.');
const start = Date.now();
const child = spawn(
  cli,
  [
    ...flags,
    'mcp',
    'server',
    'deploy',
    '--path',
    'candidate',
    '--name',
    app,
    '--size',
    'small',
    '--expected-app-id',
    serving.app_id,
    '--expected-serving-deployment',
    serving.id,
  ],
  { stdio: ['ignore', 'pipe', 'inherit'] }
);
let output = '';
child.stdout.setEncoding('utf8').on('data', (data) => {
  output += data;
});
const closed = once(child, 'close');
let finished;
closed.then(
  () => {
    finished = Date.now();
  },
  () => {
    finished = Date.now();
  }
);
while (!finished) {
  await sample('during');
  if (!finished) await Promise.race([closed, wait(2000)]);
}
const [exitCode] = await closed;
writeFileSync('candidate-receipt.json', output);
for (let i = 0; i < 3; i++) {
  await wait(2000);
  await sample('after');
}
const evidence = { durationMs: finished - start, exitCode, samples: rows };
writeFileSync('observations.json', JSON.stringify(evidence, null, 2) + '\n');
const result = JSON.parse(output);
assert.equal(result.app, app);
assert.equal(result.promoted, false);
assert.equal(result.verification?.ok, false, 'Confirm a discovery failure in the receipt');
assert.notEqual(exitCode, 0);
const after = history();
const retained = after.find((row) => row.id === serving.id);
const candidate = after.find((row) => row.id === result.deployment_id);
assert.equal(retained?.traffic_percent, 100);
assert.equal(candidate?.app_id, serving.app_id);
assert.equal(candidate?.traffic_percent, 0);
assert.ok(candidate.revision > retained.revision);
assert.ok(
  rows.every(original),
  'Some requests failed or returned different results. Inspect observations.json.'
);
console.log(
  'All sampled pairs matched the baseline. Check the failed discovery step in candidate-receipt.json.'
);
