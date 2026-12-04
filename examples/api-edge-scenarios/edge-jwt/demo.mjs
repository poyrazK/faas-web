import { generateKeyPairSync, randomUUID, sign, createPrivateKey } from 'node:crypto';
import { copyFileSync, readFileSync, writeFileSync, mkdirSync, realpathSync } from 'node:fs';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

export const AUDIENCE = 'gregale-report-demo';
export const REPORT = { source: 'demo-origin', sample: 'weekly-report' };
export const JWKS_PATH = '/.well-known/jwks.json';
const fixture = fileURLToPath(new URL('.', import.meta.url));
const json64 = value => Buffer.from(JSON.stringify(value)).toString('base64url');

export function generate() {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwk = { ...publicKey.export({ format: 'jwk' }), kid: randomUUID(), alg: 'RS256', use: 'sig' };
  return { privateKey, jwk };
}

export function tokens(privateKey, kid, issuer, now = Math.floor(Date.now() / 1000)) {
  const mint = (aud, exp, iat = now - 5) => {
    const input = `${json64({ alg: 'RS256', typ: 'JWT', kid })}.${json64({ iss: issuer, sub: 'synthetic-reader', aud, exp, iat })}`;
    return `${input}.${sign('RSA-SHA256', Buffer.from(input), privateKey).toString('base64url')}`;
  };
  return {
    valid: mint(AUDIENCE, now + 900),
    expired: mint(AUDIENCE, now - 600, now - 1800),
    wrongAudience: mint('other-demo-api', now + 900),
  };
}

function contains(dir, other) {
  const rel = relative(dir, other);
  return rel === '' || (rel !== '..' && !rel.startsWith('..' + sep) && !isAbsolute(rel));
}

function stage(contextPath, privatePath) {
  const context = resolve(contextPath);
  const privateDir = resolve(privatePath);
  if (contains(context, privateDir) || contains(privateDir, context)) {
    throw new Error('Use two new sibling directories. The signing key must stay outside the build context.');
  }
  const realParent = path => realpathSync(resolve(path, '..'));
  if (realParent(context) !== realParent(privateDir)) throw new Error('Use two new sibling directories.');
  mkdirSync(context, { mode: 0o700 });
  mkdirSync(privateDir, { mode: 0o700 });
  const { privateKey, jwk } = generate();
  for (const file of ['server.mjs', 'Dockerfile']) copyFileSync(resolve(fixture, file), resolve(context, file));
  writeFileSync(resolve(context, 'jwks.json'), JSON.stringify({ keys: [jwk] }), { flag: 'wx' });
  writeFileSync(resolve(privateDir, 'signing.pem'), privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600, flag: 'wx' });
  return jwk.kid;
}

function targetOrigin(input) {
  const url = new URL(input);
  if (url.protocol !== 'https:' || url.origin !== input || !/^[a-z][a-z0-9-]+\.gregale\.dev$/.test(url.hostname) || url.port) {
    throw new Error('Pass the exact HTTPS origin of your disposable Gregale app, without a trailing slash.');
  }
  return url.origin;
}

function rule(origin) {
  return {
    kind: 'jwt', match_host: new URL(origin).hostname, match_path: '/api/report', match_methods: ['GET'],
    action: { issuer: origin, jwks_url: origin + JWKS_PATH, algorithms: ['RS256'], audience: [AUDIENCE], require_exp: true },
  };
}

async function check(origin, context, privateDir) {
  const local = JSON.parse(readFileSync(resolve(context, 'jwks.json')));
  const jwks = await fetch(origin + JWKS_PATH, { redirect: 'error', signal: AbortSignal.timeout(30000) });
  assert.equal(jwks.status, 200, 'Public fixture JWKS must load');
  assert.deepEqual(await jwks.json(), local, 'Remote JWKS must match the local fixture');
  const key = createPrivateKey(readFileSync(resolve(privateDir, 'signing.pem')));
  const test = tokens(key, local.keys[0].kid, origin);
  for (const [label, token, expected] of [
    ['valid', test.valid, 200], ['expired', test.expired, 401], ['wrong audience', test.wrongAudience, 401], ['missing', '', 401],
  ]) {
    const res = await fetch(origin + '/api/report', {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      redirect: 'error',
      signal: AbortSignal.timeout(45000),
    });
    assert.equal(res.status, expected, label);
    const body = await res.json();
    if (expected === 200) assert.deepEqual(body, REPORT, label);
    else {
      const code = body.code ?? res.headers.get('x-faas-error-code') ?? '';
      const expectedTitle = label === 'missing' ? 'Missing bearer token' : 'JWT verification failed';
      assert.ok(/^jwt_/.test(code) || (code === 'unauthorized' && body.title === expectedTitle),
        label + ': must be an edge JWT denial, not app-wide authentication');
      assert.notEqual(body.source, 'demo-origin', label + ': origin body must not be returned');
    }
    console.log(`${label}: ${res.status}`);
  }
}

async function main() {
  const [op, ...args] = process.argv.slice(2);
  if (op === 'stage' && args.length === 2) return console.log('Staged public JWKS with kid', stage(...args));
  if (op === 'rule' && args.length === 1) return console.log(JSON.stringify(rule(targetOrigin(args[0])), null, 2));
  if (op === 'check' && args.length === 3) return check(targetOrigin(args[0]), args[1], args[2]);
  throw new Error('Usage: node demo.mjs stage BUILD_DIR LOCAL_KEY_DIR | rule HTTPS_ORIGIN | check HTTPS_ORIGIN BUILD_DIR LOCAL_KEY_DIR');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main().catch(err => { console.error(err.message); process.exitCode = 1; });
}
