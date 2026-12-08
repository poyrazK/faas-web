/**
 * The JWT decoder's logic: split a token, decode its parts, explain its
 * claims and check its signature with WebCrypto. Everything runs in the
 * browser; nothing here makes a network request.
 */

type Json = Record<string, unknown>;

export type DecodedJwt = {
  header: Json;
  /** The payload as JSON, or null when it isn't a JSON object. */
  payload: Json | null;
  /** The payload as text, for a payload that isn't JSON. */
  payloadText: string;
  /** `header.payload`, the bytes the signature covers. */
  signingInput: string;
  /** The signature, still base64url-encoded. */
  signature: string;
};

export type DecodeResult =
  { ok: true; token: string; jwt: DecodedJwt } | { ok: false; token: string; error: string };

/** Strips what people paste around a token: `Authorization:`, `Bearer`, quotes and whitespace. */
export function cleanToken(input: string): string {
  return input
    .trim()
    .replace(/^authorization\s*:\s*/i, '')
    .replace(/^bearer\s+/i, '')
    .replace(/^["'`]+|["'`]+$/g, '')
    .replace(/\s+/g, '');
}

const BASE64URL = /^[A-Za-z0-9_-]*$/;

/** Decodes base64url, padded or not. Throws on anything else. */
export function base64UrlDecode(segment: string): Uint8Array<ArrayBuffer> {
  const unpadded = segment.replace(/=+$/, '');
  if (!BASE64URL.test(unpadded) || unpadded.length % 4 === 1) {
    throw new Error('not base64url');
  }
  const base64 = unpadded.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function utf8(bytes: Uint8Array): string {
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

function jsonObject(text: string): Json | null {
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as Json) : null;
  } catch {
    return null;
  }
}

export function decodeJwt(input: string): DecodeResult {
  const token = cleanToken(input);
  if (!token) return { ok: false, token, error: '' };
  const parts = token.split('.');
  if (parts.length === 5) {
    return {
      ok: false,
      token,
      error:
        'This is an encrypted token (JWE), with five parts. Only the holder of the recipient’s private key can read its payload.',
    };
  }
  if (parts.length !== 3) {
    return {
      ok: false,
      token,
      error: `A JWT has three parts separated by dots: header.payload.signature. This has ${parts.length}.`,
    };
  }
  const [headerPart, payloadPart, signature] = parts;
  let header: Json | null;
  try {
    header = jsonObject(utf8(base64UrlDecode(headerPart)));
  } catch {
    return { ok: false, token, error: 'The header isn’t valid base64url.' };
  }
  if (!header) return { ok: false, token, error: 'The header isn’t a JSON object.' };
  let payloadText: string;
  try {
    payloadText = utf8(base64UrlDecode(payloadPart));
  } catch {
    return { ok: false, token, error: 'The payload isn’t valid base64url text.' };
  }
  if (!BASE64URL.test(signature)) {
    return { ok: false, token, error: 'The signature isn’t valid base64url.' };
  }
  return {
    ok: true,
    token,
    jwt: {
      header,
      payload: jsonObject(payloadText),
      payloadText,
      signingInput: `${headerPart}.${payloadPart}`,
      signature,
    },
  };
}

/* ------------------------------------------------------------------ claims */

const REGISTERED: Record<string, string> = {
  iss: 'Issuer: who created and signed the token',
  sub: 'Subject: who the token is about, usually a user ID',
  aud: 'Audience: who the token is meant for',
  exp: 'Expiration time: reject the token after this',
  nbf: 'Not before: reject the token before this',
  iat: 'Issued at: when the token was created',
  jti: 'JWT ID: a unique ID, to detect a replayed token',
  azp: 'Authorized party: the client the token was issued to',
  scope: 'Scopes the token grants',
  scp: 'Scopes the token grants',
  client_id: 'The OAuth client the token was issued to',
  auth_time: 'When the user signed in',
  nonce: 'Value that ties an ID token to one sign-in request',
  email: 'The user’s email address',
  email_verified: 'Whether the identity provider verified the email',
  name: 'The user’s name',
  roles: 'Roles granted to the subject',
  groups: 'Groups the subject belongs to',
  sid: 'Session ID at the identity provider',
};

const TIME_CLAIMS = new Set(['exp', 'nbf', 'iat', 'auth_time']);

export type ClaimRow = { name: string; value: string; meaning?: string; time?: string };

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

/** "in 3 h", "2 days ago": how far a time is from now. */
export function relative(seconds: number, now: Date): string {
  const delta = Math.round(seconds - now.getTime() / 1000);
  const abs = Math.abs(delta);
  const span =
    abs < 60
      ? `${abs} s`
      : abs < 3570
        ? `${Math.round(abs / 60)} min`
        : abs < 172_800
          ? `${Math.round(abs / 3600)} h`
          : `${Math.round(abs / 86_400)} days`;
  return delta >= 0 ? `in ${span}` : `${span} ago`;
}

export function formatTime(seconds: number, now: Date): string {
  const date = new Date(seconds * 1000);
  if (Number.isNaN(date.getTime())) return 'not a valid date';
  return `${dateFormat.format(date)} UTC (${relative(seconds, now)})`;
}

function show(value: unknown): string {
  return typeof value === 'string' ? value : JSON.stringify(value);
}

export function claimRows(payload: Json, now: Date): ClaimRow[] {
  return Object.entries(payload).map(([name, value]) => ({
    name,
    value: show(value),
    meaning: REGISTERED[name],
    time:
      TIME_CLAIMS.has(name) && typeof value === 'number' && Number.isFinite(value)
        ? formatTime(value, now)
        : undefined,
  }));
}

export type TokenState = 'valid' | 'expired' | 'not-yet-valid' | 'no-expiry';

/** Whether the token's times allow it now. A signature check is separate. */
export function tokenState(payload: Json | null, now: Date): { state: TokenState; text: string } {
  const at = now.getTime() / 1000;
  const exp = typeof payload?.exp === 'number' ? payload.exp : undefined;
  const nbf = typeof payload?.nbf === 'number' ? payload.nbf : undefined;
  if (exp !== undefined && at >= exp) {
    return { state: 'expired', text: `Expired ${relative(exp, now)}` };
  }
  if (nbf !== undefined && at < nbf) {
    return { state: 'not-yet-valid', text: `Not valid until ${relative(nbf, now)}` };
  }
  if (exp === undefined) return { state: 'no-expiry', text: 'Never expires: no exp claim' };
  return { state: 'valid', text: `Expires ${relative(exp, now)}` };
}

/** Things worth knowing about a token, most serious first. */
export function tokenNotes(jwt: DecodedJwt): string[] {
  const notes: string[] = [];
  const alg = typeof jwt.header.alg === 'string' ? jwt.header.alg : undefined;
  const p = jwt.payload;
  if (!alg) notes.push('The header has no alg, so a verifier can’t tell how it was signed.');
  if (alg?.toLowerCase() === 'none') {
    notes.push(
      'alg is none: the token isn’t signed, so anyone can change it. A server should never accept it.'
    );
  }
  if (p && typeof p.exp === 'number' && p.exp > 100_000_000_000) {
    notes.push(
      'exp looks like milliseconds. JWT times are seconds since 1970, so this token expires thousands of years from now.'
    );
  }
  if (p && p.exp === undefined) {
    notes.push(
      'There is no exp claim, so the token never expires. Most verifiers should reject it.'
    );
  }
  if (p && p.aud === undefined) {
    notes.push(
      'There is no aud claim, so any service that trusts this issuer would accept the token.'
    );
  }
  if (p && typeof p.exp === 'number' && typeof p.iat === 'number' && p.exp - p.iat > 86_400) {
    const days = Math.round((p.exp - p.iat) / 86_400);
    notes.push(
      `The token is valid for ${days} day${days === 1 ? '' : 's'}. Access tokens usually last minutes to an hour.`
    );
  }
  if (alg?.startsWith('HS')) {
    notes.push(`${alg} uses a shared secret: anyone who can verify the token can also create one.`);
  }
  if (!p) notes.push('The payload isn’t a JSON object, so there are no claims to show.');
  return notes;
}

/* -------------------------------------------------------------- signatures */

export type VerifyResult = { ok: true; detail: string } | { ok: false; error: string };

type Algorithm = {
  kind: 'hmac' | 'rsa' | 'pss' | 'ecdsa' | 'eddsa';
  hash?: 'SHA-256' | 'SHA-384' | 'SHA-512';
  curve?: 'P-256' | 'P-384' | 'P-521';
  saltLength?: number;
  signatureBytes?: number;
};

const ALGORITHMS: Record<string, Algorithm> = {
  HS256: { kind: 'hmac', hash: 'SHA-256' },
  HS384: { kind: 'hmac', hash: 'SHA-384' },
  HS512: { kind: 'hmac', hash: 'SHA-512' },
  RS256: { kind: 'rsa', hash: 'SHA-256' },
  RS384: { kind: 'rsa', hash: 'SHA-384' },
  RS512: { kind: 'rsa', hash: 'SHA-512' },
  PS256: { kind: 'pss', hash: 'SHA-256', saltLength: 32 },
  PS384: { kind: 'pss', hash: 'SHA-384', saltLength: 48 },
  PS512: { kind: 'pss', hash: 'SHA-512', saltLength: 64 },
  ES256: { kind: 'ecdsa', hash: 'SHA-256', curve: 'P-256', signatureBytes: 64 },
  ES384: { kind: 'ecdsa', hash: 'SHA-384', curve: 'P-384', signatureBytes: 96 },
  ES512: { kind: 'ecdsa', hash: 'SHA-512', curve: 'P-521', signatureBytes: 132 },
  EdDSA: { kind: 'eddsa' },
  Ed25519: { kind: 'eddsa' },
};

export const SUPPORTED_ALGORITHMS = Object.keys(ALGORITHMS).filter((alg) => alg !== 'Ed25519');

/** Whether the token's alg uses a shared secret rather than a public key. */
export function usesSecret(jwt: DecodedJwt): boolean {
  return ALGORITHMS[String(jwt.header.alg)]?.kind === 'hmac';
}

function importParams(
  alg: Algorithm
): AlgorithmIdentifier | RsaHashedImportParams | EcKeyImportParams {
  switch (alg.kind) {
    case 'rsa':
      return { name: 'RSASSA-PKCS1-v1_5', hash: alg.hash! };
    case 'pss':
      return { name: 'RSA-PSS', hash: alg.hash! };
    case 'ecdsa':
      return { name: 'ECDSA', namedCurve: alg.curve! };
    case 'eddsa':
      return { name: 'Ed25519' };
    default:
      return { name: 'HMAC', hash: alg.hash! } as AlgorithmIdentifier;
  }
}

function verifyParams(alg: Algorithm): AlgorithmIdentifier | RsaPssParams | EcdsaParams {
  switch (alg.kind) {
    case 'pss':
      return { name: 'RSA-PSS', saltLength: alg.saltLength! };
    case 'ecdsa':
      return { name: 'ECDSA', hash: alg.hash! };
    case 'rsa':
      return { name: 'RSASSA-PKCS1-v1_5' };
    case 'eddsa':
      return { name: 'Ed25519' };
    default:
      return { name: 'HMAC' };
  }
}

function pemBody(pem: string, label: string): Uint8Array<ArrayBuffer> | null {
  const match = new RegExp(`-----BEGIN ${label}-----([\\s\\S]+?)-----END ${label}-----`).exec(pem);
  if (!match) return null;
  const binary = atob(match[1].replace(/\s+/g, ''));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

type KeySource =
  { format: 'spki'; data: Uint8Array<ArrayBuffer> } | { format: 'jwk'; data: JsonWebKey };

/** Reads a PEM public key, a JWK or a JWKS, picking the key by the token's kid. */
function readPublicKey(text: string, kid: unknown): KeySource | string {
  const trimmed = text.trim();
  if (/PRIVATE KEY-----/.test(trimmed)) {
    return 'That is a private key. Paste the public key instead, and don’t paste private keys into websites.';
  }
  if (trimmed.startsWith('-----BEGIN')) {
    const spki = pemBody(trimmed, 'PUBLIC KEY');
    if (spki) return { format: 'spki', data: spki };
    if (/BEGIN RSA PUBLIC KEY/.test(trimmed)) {
      return 'This is a PKCS#1 RSA key. Convert it to a BEGIN PUBLIC KEY key: openssl rsa -RSAPublicKey_in -in key.pem -pubout';
    }
    if (/BEGIN CERTIFICATE/.test(trimmed)) {
      return 'This is a certificate. Extract its public key first: openssl x509 -in cert.pem -pubkey -noout';
    }
    return 'Expected a PEM block that starts with -----BEGIN PUBLIC KEY-----.';
  }
  const json = jsonObject(trimmed);
  if (!json) return 'Paste a PEM public key, a JWK, or a JWKS ({"keys": [...]}).';
  let jwk = json;
  if (Array.isArray(json.keys)) {
    const keys = json.keys.filter((key): key is Json => !!key && typeof key === 'object');
    const match =
      kid !== undefined
        ? keys.find((key) => key.kid === kid)
        : keys.length === 1
          ? keys[0]
          : undefined;
    if (!match) {
      return kid !== undefined
        ? `No key in this set has kid ${JSON.stringify(kid)}. The issuer may have rotated its keys.`
        : 'The token has no kid and the set has several keys: paste the one key to check against.';
    }
    jwk = match;
  }
  if ('d' in jwk) {
    return 'That JWK contains a private key (d). Paste the public key instead, and don’t paste private keys into websites.';
  }
  const { kty, crv, n, e, x, y } = jwk;
  return { format: 'jwk', data: { kty, crv, n, e, x, y, ext: true } as JsonWebKey };
}

/**
 * Checks the token's signature with a secret (HS256, HS384, HS512) or a public
 * key (RS*, PS*, ES*, EdDSA) as PEM, JWK or JWKS. Times aren't checked here.
 */
export async function verifyJwt(
  jwt: DecodedJwt,
  keyText: string,
  options: { secretIsBase64?: boolean } = {},
  subtle: SubtleCrypto = globalThis.crypto.subtle
): Promise<VerifyResult> {
  const name = String(jwt.header.alg);
  const alg = ALGORITHMS[name];
  if (!alg) {
    return {
      ok: false,
      error:
        name.toLowerCase() === 'none'
          ? 'alg is none: there is no signature to check.'
          : `${name} isn’t supported here. Supported: ${SUPPORTED_ALGORITHMS.join(', ')}.`,
    };
  }
  if (!keyText.trim()) {
    return {
      ok: false,
      error: alg.kind === 'hmac' ? 'Enter the secret.' : 'Enter the public key.',
    };
  }
  let signature: Uint8Array<ArrayBuffer>;
  try {
    signature = base64UrlDecode(jwt.signature);
  } catch {
    return { ok: false, error: 'The signature isn’t valid base64url.' };
  }
  if (alg.signatureBytes && signature.length !== alg.signatureBytes) {
    return {
      ok: false,
      error: `An ${name} signature is ${alg.signatureBytes} bytes; this one is ${signature.length}. It may be DER-encoded instead of the raw form JWTs use.`,
    };
  }
  let key: CryptoKey;
  try {
    if (alg.kind === 'hmac') {
      let secret: Uint8Array<ArrayBuffer>;
      if (options.secretIsBase64) {
        try {
          secret = base64UrlDecode(keyText.trim().replace(/\+/g, '-').replace(/\//g, '_'));
        } catch {
          return { ok: false, error: 'The secret isn’t valid base64.' };
        }
      } else {
        secret = new TextEncoder().encode(keyText);
      }
      key = await subtle.importKey('raw', secret, importParams(alg), false, ['verify']);
    } else {
      const source = readPublicKey(keyText, jwt.header.kid);
      if (typeof source === 'string') return { ok: false, error: source };
      key =
        source.format === 'spki'
          ? await subtle.importKey('spki', source.data, importParams(alg), false, ['verify'])
          : await subtle.importKey('jwk', source.data, importParams(alg), false, ['verify']);
    }
  } catch (error) {
    return {
      ok: false,
      error:
        alg.kind === 'eddsa' &&
        error instanceof Error &&
        /not supported|Unrecognized/i.test(error.message)
          ? 'This browser can’t check Ed25519 signatures yet. A current Chrome, Firefox or Safari can.'
          : `That key doesn’t fit ${name}. Check that it is the issuer’s ${alg.kind === 'ecdsa' ? alg.curve + ' EC' : alg.kind === 'eddsa' ? 'Ed25519' : 'RSA'} public key.`,
    };
  }
  const valid = await subtle.verify(
    verifyParams(alg),
    key,
    signature,
    new TextEncoder().encode(jwt.signingInput)
  );
  return valid
    ? { ok: true, detail: `Signature verified with ${name}.` }
    : {
        ok: false,
        error:
          alg.kind === 'hmac'
            ? 'Invalid signature: this secret didn’t sign the token, or the token was changed.'
            : 'Invalid signature: this key didn’t sign the token, or the token was changed.',
      };
}

/* ------------------------------------------------------------------ sample */

/** The secret that signs the sample token. Shown on the page; it protects nothing. */
export const SAMPLE_SECRET = 'sample-secret-for-the-gregale-jwt-decoder';

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** An HS256 token issued now and valid for an hour, signed with `SAMPLE_SECRET`. */
export async function sampleToken(
  now: Date,
  subtle: SubtleCrypto = globalThis.crypto.subtle
): Promise<string> {
  const iat = Math.floor(now.getTime() / 1000);
  const encode = (value: Json) => base64UrlEncode(new TextEncoder().encode(JSON.stringify(value)));
  const signingInput = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({
    iss: 'https://auth.example.com/',
    sub: 'user_8f2a91',
    aud: 'orders-api',
    scope: 'orders:read',
    iat,
    exp: iat + 3600,
  })}`;
  const key = await subtle.importKey(
    'raw',
    new TextEncoder().encode(SAMPLE_SECRET),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await subtle.sign('HMAC', key, new TextEncoder().encode(signingInput));
  return `${signingInput}.${base64UrlEncode(new Uint8Array(signature))}`;
}

/* ----------------------------------------------------------------- edge rule */

const EDGE_ALGORITHMS = new Set(['RS256', 'RS384', 'RS512', 'ES256', 'ES384', 'ES512']);

function quote(value: string): string {
  return /^[A-Za-z0-9_./:@*-]+$/.test(value) ? value : `'${value.replace(/'/g, `'\\''`)}'`;
}

/**
 * The `gregale edge rule create` command that checks tokens like this one at
 * the edge, or why it can't. The JWKS URL comes from the issuer's discovery
 * document, so it stays a placeholder.
 */
export function edgeRuleCommand(jwt: DecodedJwt): { command: string } | { reason: string } {
  const alg = String(jwt.header.alg);
  const iss = jwt.payload?.iss;
  if (!EDGE_ALGORITHMS.has(alg)) {
    return {
      reason: `Gregale’s jwt edge rule checks RS256, RS384, RS512, ES256, ES384 and ES512 tokens against the issuer’s public keys; this one uses ${alg}.`,
    };
  }
  if (typeof iss !== 'string' || !iss) {
    return { reason: 'The token has no iss claim, which the edge rule matches.' };
  }
  const aud = jwt.payload?.aud;
  const audiences = (Array.isArray(aud) ? aud : aud === undefined ? [] : [aud]).filter(
    (value): value is string => typeof value === 'string' && value !== ''
  );
  const lines = [
    'gregale edge rule create --app my-api --kind jwt \\',
    "  --match-host @app --match-path '/api/**' \\",
    `  --jwt-issuer ${quote(iss)} \\`,
    `  --jwt-jwks-url JWKS_URL \\`,
    `  --jwt-algorithm ${alg} \\`,
    ...audiences.map((value) => `  --jwt-audience ${quote(value)} \\`),
    ...(audiences.length ? [] : ["  --jwt-required-claim 'CLAIM=VALUE' \\"]),
    '  --jwt-require-exp',
  ];
  return { command: lines.join('\n') };
}
