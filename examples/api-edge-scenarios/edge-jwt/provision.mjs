import { spawnSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const api = 'https://api.gregale.dev';
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export async function provision(
  path,
  { token, request = fetch, cli, slug = 'dot-edge-jwt-' + randomBytes(6).toString('hex'), onReserved = () => {} }
) {
  if (!token?.trim()) throw new Error('Set GREGALE_TOKEN; a CLI login alone does not supply it to this script.');
  if (!path || !/^dot-edge-jwt-[0-9a-f]{12}$/.test(slug)) throw new Error('Expected a staged app directory and a fresh fixture slug.');
  if (!cli) throw new Error('Gregale CLI runner is required.');

  const send = (route, options = {}) =>
    request(api + route, {
      ...options,
      redirect: 'error',
      signal: AbortSignal.timeout(25000),
      headers: { Authorization: 'Bearer ' + token, ...options.headers },
    });
  const response = await send('/v1/apps', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': randomUUID() },
    body: JSON.stringify({ slug, type: 'app', visibility: 'public' }),
  });
  if (response.status !== 201) throw new Error(`Create returned HTTP ${response.status}. No deploy or access change was submitted.`);
  const created = await response.json();
  if (created.slug !== slug || !uuid.test(created.id ?? '')) {
    throw new Error('Create response did not identify the exact new app. No deploy or access change was submitted.');
  }
  const id = created.id;
  onReserved({ slug, id });

  async function assertApp() {
    const r = await send('/v1/apps/' + slug);
    if (r.status !== 200) throw new Error(`Cannot confirm the new app ID (HTTP ${r.status}). Stopping.`);
    const found = await r.json();
    if (found.slug !== slug || found.id !== id) throw new Error('App identity no longer matches the create response. Stopping.');
  }

  await assertApp();
  await cli('app', 'update', slug, '--public-auth', 'open', '--no-require-authn');
  await assertApp();
  await cli('deploy', '--name', slug, '--path', resolve(path), '--source=worktree', '--yes', '--wait');
  await assertApp();
  return { slug, id, origin: 'https://' + slug + '.gregale.dev' };
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    const result = await provision(process.argv[2], {
      token: process.env.GREGALE_TOKEN,
      onReserved: ({ slug, id }) => console.error('Reserved disposable app:', slug, id),
      cli: (...argv) => {
        const run = spawnSync('gregale', ['--non-interactive', ...argv], { stdio: ['ignore', 2, 2], timeout: 240000, env: { ...process.env, GREGALE_API_URL: api } });
        if (run.error || run.status !== 0) throw new Error(`Gregale ${argv[0]} did not finish successfully.`);
      },
    });
    console.log(JSON.stringify(result));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
