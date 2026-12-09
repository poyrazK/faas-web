import { describe, expect, it } from 'vitest';
import {
  base64UrlDecode,
  claimRows,
  cleanToken,
  decodeJwt,
  edgeRuleCommand,
  SAMPLE_SECRET,
  sampleToken,
  tokenNotes,
  tokenState,
  verifyJwt,
  type DecodedJwt,
} from './jwt-decode';

const subtle = globalThis.crypto.subtle;
const NOW = new Date('2026-12-08T12:00:00Z');
const AT = NOW.getTime() / 1000;

function b64url(bytes: Uint8Array | string): string {
  const raw = typeof bytes === 'string' ? new TextEncoder().encode(bytes) : bytes;
  return Buffer.from(raw).toString('base64url');
}

async function sign(
  header: Record<string, unknown>,
  payload: Record<string, unknown>,
  algorithm: AlgorithmIdentifier | EcdsaParams | RsaPssParams,
  key: CryptoKey
): Promise<string> {
  const input = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(payload))}`;
  const signature = await subtle.sign(algorithm, key, new TextEncoder().encode(input));
  return `${input}.${b64url(new Uint8Array(signature))}`;
}

function decoded(token: string): DecodedJwt {
  const result = decodeJwt(token);
  if (!result.ok) throw new Error(result.error);
  return result.jwt;
}

async function pem(key: CryptoKey): Promise<string> {
  const spki = Buffer.from(await subtle.exportKey('spki', key)).toString('base64');
  return `-----BEGIN PUBLIC KEY-----\n${spki.match(/.{1,64}/g)!.join('\n')}\n-----END PUBLIC KEY-----`;
}

const CLAIMS = { iss: 'https://idp.example.com/', aud: 'orders-api', iat: AT - 60, exp: AT + 3600 };

describe('decodeJwt', () => {
  it('reads the header and payload and strips a Bearer prefix', async () => {
    const token = await sampleToken(NOW);
    const result = decodeJwt(`Authorization: Bearer ${token}\n`);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.token).toBe(token);
    expect(result.jwt.header).toEqual({ alg: 'HS256', typ: 'JWT' });
    expect(result.jwt.payload).toMatchObject({ aud: 'orders-api', exp: AT + 3600 });
  });

  it('explains what is wrong with a malformed token', () => {
    expect(decodeJwt('')).toEqual({ ok: false, token: '', error: '' });
    expect(decodeJwt('abc.def')).toMatchObject({
      ok: false,
      error: expect.stringContaining('This has 2'),
    });
    expect(decodeJwt('a.b.c.d.e')).toMatchObject({
      ok: false,
      error: expect.stringContaining('encrypted'),
    });
    expect(decodeJwt('!!.e30.')).toMatchObject({
      ok: false,
      error: 'The header isn’t valid base64url.',
    });
    expect(decodeJwt(`${b64url('[1]')}.e30.`)).toMatchObject({
      ok: false,
      error: 'The header isn’t a JSON object.',
    });
  });

  it('keeps a payload that is not JSON as text', () => {
    const jwt = decoded(`${b64url('{"alg":"HS256"}')}.${b64url('hello')}.sig`);
    expect(jwt.payload).toBeNull();
    expect(jwt.payloadText).toBe('hello');
  });

  it('decodes unpadded and padded base64url', () => {
    expect(new TextDecoder().decode(base64UrlDecode('aGk'))).toBe('hi');
    expect(new TextDecoder().decode(base64UrlDecode('aGk='))).toBe('hi');
    expect(() => base64UrlDecode('a+b/')).toThrow();
  });

  it('cleans quotes and whitespace people paste around tokens', () => {
    expect(cleanToken('  "abc.def.ghi"  ')).toBe('abc.def.ghi');
    expect(cleanToken('bearer abc.\n def.ghi')).toBe('abc.def.ghi');
  });
});

describe('claims and times', () => {
  it('describes registered claims and shows times as UTC dates', () => {
    const rows = claimRows({ ...CLAIMS, tenant: 'acme' }, NOW);
    expect(rows.find((row) => row.name === 'exp')).toMatchObject({
      meaning: expect.stringContaining('Expiration'),
      time: 'Tue, 8 Dec 2026, 13:00:00 UTC (in 1 h)',
    });
    expect(rows.find((row) => row.name === 'tenant')).toEqual({
      name: 'tenant',
      value: 'acme',
      meaning: undefined,
      time: undefined,
    });
  });

  it('says whether the token is valid now', () => {
    expect(tokenState(CLAIMS, NOW)).toEqual({ state: 'valid', text: 'Expires in 1 h' });
    expect(tokenState({ exp: AT - 7200 }, NOW)).toEqual({
      state: 'expired',
      text: 'Expired 2 h ago',
    });
    expect(tokenState({ exp: AT + 9000, nbf: AT + 600 }, NOW).state).toBe('not-yet-valid');
    expect(tokenState({}, NOW).state).toBe('no-expiry');
  });

  it('flags alg none, millisecond times, missing claims and shared secrets', () => {
    const none = decoded(`${b64url('{"alg":"none"}')}.${b64url('{"exp":1765000000000}')}.`);
    const notes = tokenNotes(none);
    expect(notes[0]).toContain('alg is none');
    expect(notes.some((note) => note.includes('milliseconds'))).toBe(true);
    expect(notes.some((note) => note.includes('no aud'))).toBe(true);
    const hs = decoded(
      `${b64url('{"alg":"HS256"}')}.${b64url(JSON.stringify({ ...CLAIMS, exp: AT + 30 * 86_400 }))}.x`
    );
    expect(tokenNotes(hs)).toEqual([
      'The token is valid for 30 days. Access tokens usually last minutes to an hour.',
      'HS256 uses a shared secret: anyone who can verify the token can also create one.',
    ]);
  });
});

describe('verifyJwt', () => {
  it('verifies the sample with its secret and rejects another', async () => {
    const jwt = decoded(await sampleToken(NOW));
    expect(await verifyJwt(jwt, SAMPLE_SECRET)).toEqual({
      ok: true,
      detail: 'Signature verified with HS256.',
    });
    expect(await verifyJwt(jwt, 'wrong')).toMatchObject({
      ok: false,
      error: expect.stringContaining('Invalid signature'),
    });
    expect(await verifyJwt(jwt, ' ')).toEqual({ ok: false, error: 'Enter the secret.' });
  });

  it('verifies an HS512 token with a base64 secret', async () => {
    const raw = crypto.getRandomValues(new Uint8Array(64));
    const key = await subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-512' }, false, [
      'sign',
    ]);
    const jwt = decoded(await sign({ alg: 'HS512' }, CLAIMS, 'HMAC', key));
    const base64 = Buffer.from(raw).toString('base64');
    expect((await verifyJwt(jwt, base64, { secretIsBase64: true })).ok).toBe(true);
    expect((await verifyJwt(jwt, base64)).ok).toBe(false);
  });

  it('verifies RS256 with a PEM key, a JWK and a JWKS chosen by kid', async () => {
    const pair = await subtle.generateKey(
      {
        name: 'RSASSA-PKCS1-v1_5',
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: 'SHA-256',
      },
      true,
      ['sign', 'verify']
    );
    const jwt = decoded(
      await sign({ alg: 'RS256', kid: 'k2' }, CLAIMS, 'RSASSA-PKCS1-v1_5', pair.privateKey)
    );
    const jwk = { ...(await subtle.exportKey('jwk', pair.publicKey)), kid: 'k2', use: 'sig' };
    expect((await verifyJwt(jwt, await pem(pair.publicKey))).ok).toBe(true);
    expect((await verifyJwt(jwt, JSON.stringify(jwk))).ok).toBe(true);
    const jwks = JSON.stringify({ keys: [{ ...jwk, kid: 'k1', n: 'AQAB' }, jwk] });
    expect(await verifyJwt(jwt, jwks)).toEqual({
      ok: true,
      detail: 'Signature verified with RS256.',
    });
    expect(await verifyJwt(jwt, JSON.stringify({ keys: [{ ...jwk, kid: 'k9' }] }))).toMatchObject({
      ok: false,
      error: expect.stringContaining('No key in this set has kid "k2"'),
    });
    const priv = await subtle.exportKey('jwk', pair.privateKey);
    expect(await verifyJwt(jwt, JSON.stringify(priv))).toMatchObject({
      ok: false,
      error: expect.stringContaining('private key'),
    });
  });

  it('verifies ES256 and PS256 tokens', async () => {
    const ec = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
      'sign',
      'verify',
    ]);
    const es = decoded(
      await sign({ alg: 'ES256' }, CLAIMS, { name: 'ECDSA', hash: 'SHA-256' }, ec.privateKey)
    );
    expect((await verifyJwt(es, await pem(ec.publicKey))).ok).toBe(true);
    const rsa = await subtle.generateKey(
      {
        name: 'RSA-PSS',
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: 'SHA-256',
      },
      true,
      ['sign', 'verify']
    );
    const ps = decoded(
      await sign({ alg: 'PS256' }, CLAIMS, { name: 'RSA-PSS', saltLength: 32 }, rsa.privateKey)
    );
    expect((await verifyJwt(ps, await pem(rsa.publicKey))).ok).toBe(true);
    expect(await verifyJwt(ps, await pem(ec.publicKey))).toMatchObject({
      ok: false,
      error: 'That key doesn’t fit PS256. Check that it is the issuer’s RSA public key.',
    });
  });

  it('refuses alg none, unknown algorithms and private PEM keys', async () => {
    const none = decoded(`${b64url('{"alg":"none"}')}.e30.`);
    expect(await verifyJwt(none, 'x')).toEqual({
      ok: false,
      error: 'alg is none: there is no signature to check.',
    });
    const odd = decoded(`${b64url('{"alg":"XY1"}')}.e30.sig`);
    expect((await verifyJwt(odd, 'x')).ok).toBe(false);
    const rs = decoded(`${b64url('{"alg":"RS256"}')}.e30.sig`);
    expect(
      await verifyJwt(rs, '-----BEGIN PRIVATE KEY-----\nAAAA\n-----END PRIVATE KEY-----')
    ).toMatchObject({
      ok: false,
      error: expect.stringContaining('private key'),
    });
  });
});

describe('edgeRuleCommand', () => {
  it('writes the gregale edge rule command for an RS256 token', () => {
    const jwt = decoded(`${b64url('{"alg":"RS256"}')}.${b64url(JSON.stringify(CLAIMS))}.sig`);
    expect(edgeRuleCommand(jwt)).toEqual({
      command: [
        'gregale edge rule create --app my-api --kind jwt \\',
        "  --match-host @app --match-path '/api/**' \\",
        '  --jwt-issuer https://idp.example.com/ \\',
        '  --jwt-jwks-url JWKS_URL \\',
        '  --jwt-algorithm RS256 \\',
        '  --jwt-audience orders-api \\',
        '  --jwt-require-exp',
      ].join('\n'),
    });
  });

  it('asks for a required claim when there is no audience, and explains unsupported tokens', async () => {
    const noAud = decoded(`${b64url('{"alg":"ES256"}')}.${b64url('{"iss":"https://a b/"}')}.sig`);
    const rule = edgeRuleCommand(noAud);
    expect('command' in rule && rule.command).toContain("--jwt-issuer 'https://a b/'");
    expect('command' in rule && rule.command).toContain("--jwt-required-claim 'CLAIM=VALUE'");
    expect(edgeRuleCommand(decoded(await sampleToken(NOW)))).toMatchObject({
      reason: expect.stringContaining('this one uses HS256'),
    });
  });
});
