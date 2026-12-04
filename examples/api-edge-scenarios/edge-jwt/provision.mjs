import { spawnSync } from 'node:child_process';
import { createPublicKey, randomBytes, randomUUID } from 'node:crypto';
import { closeSync, constants, fstatSync, lstatSync, mkdtempSync, openSync, readFileSync, readdirSync, readSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const api = 'https://api.gregale.dev';
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

const publicFiles = ['Dockerfile', 'jwks.json', 'server.mjs'];
const jwkFields = ['alg', 'e', 'kid', 'kty', 'n', 'use'];

function publicFixture(path) {
  const dir = resolve(path);
  if (!lstatSync(dir).isDirectory() || readdirSync(dir).sort().join('\0') !== publicFiles.join('\0')) {
    throw new Error('Use the staged app directory containing exactly Dockerfile, jwks.json and server.mjs. No other files are accepted.');
  }
  const files = new Map();
  for (const file of publicFiles) {
    const candidate = join(dir, file);
    if (!lstatSync(candidate).isFile()) throw new Error('Fixture entries must be regular files, not links or directories.');
    const fd = openSync(candidate, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0));
    try {
      if (!fstatSync(fd).isFile() || fstatSync(fd).size > 65536) throw new Error('Invalid fixture file.');
      const data = Buffer.alloc(65537);
      let length = 0;
      while (length < data.length) {
        const read = readSync(fd, data, length, data.length - length, null);
        if (!read) break;
        length += read;
      }
      if (length > 65536) throw new Error('Fixture file exceeded its size limit.');
      files.set(file, data.subarray(0, length));
    } finally {
      closeSync(fd);
    }
  }
  for (const file of ['Dockerfile', 'server.mjs']) {
    if (!files.get(file).equals(readFileSync(new URL(file, import.meta.url)))) {
      throw new Error('Fixture source must match the bundled Dockerfile and server.');
    }
  }
  try {
    const jwks = JSON.parse(files.get('jwks.json').toString('utf8'));
    const jwk = jwks?.keys?.[0];
    if (Object.keys(jwks).join() !== 'keys' || !Array.isArray(jwks.keys) || jwks.keys.length !== 1 ||
        Object.keys(jwk).sort().join() !== jwkFields.join() ||
        jwk.alg !== 'RS256' || jwk.kty !== 'RSA' || jwk.use !== 'sig' ||
        jwk.e !== 'AQAB' || typeof jwk.kid !== 'string' || !uuid.test(jwk.kid) ||
        typeof jwk.n !== 'string' || !/^[A-Za-z0-9_-]{342}$/.test(jwk.n) ||
        createPublicKey({ key: jwk, format: 'jwk' }).asymmetricKeyDetails.modulusLength !== 2048) {
      throw new Error();
    }
    // Discard original formatting and serialize only the checked public fields.
    files.set('jwks.json', Buffer.from(JSON.stringify({ keys: [jwk] })));
  } catch {
    throw new Error('Expected one public-only RS256 fixture JWKS. Private and unexpected fields are not accepted.');
  }
  return files;
}

export async function provision(
  path,
  { token, request = fetch, cli, slug = 'dot-edge-jwt-' + randomBytes(6).toString('hex'), onReserved = () => {} }
) {
  if (!token?.trim()) throw new Error('Set GREGALE_TOKEN; a CLI login alone does not supply it to this script.');
  if (!path || !/^dot-edge-jwt-[0-9a-f]{12}$/.test(slug)) throw new Error('Expected a staged app directory and a fresh fixture slug.');
  if (!cli) throw new Error('Gregale CLI runner is required.');

  const files = publicFixture(path);
  const context = mkdtempSync(join(tmpdir(), 'gregale-jwt-upload-'));
  try {
    for (const [name, data] of files) writeFileSync(join(context, name), data, { flag: 'wx', mode: 0o600 });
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
    await cli('deploy', '--name', slug, '--path', context, '--source=worktree', '--yes', '--wait');
    await assertApp();
    return { slug, id, origin: 'https://' + slug + '.gregale.dev' };
  } finally {
    rmSync(context, { recursive: true, force: true });
  }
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
