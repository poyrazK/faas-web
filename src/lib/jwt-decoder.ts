/**
 * The JWT decoder page at `/tools/jwt-decoder`: its title and what it does.
 * This is the light module the route's `head` reads; those options are not
 * code-split, so the decoding logic lives in `jwt-decode.ts` and the page copy
 * in `jwt-decoder-content.ts`. Loaded by `scripts/prerender.mjs` with plain
 * Node: no JSX, no `?raw`.
 */

export const JWT_DECODER_ROUTE = '/tools/jwt-decoder';
/** The page's H1, and the tool's name in structured data and breadcrumbs. */
export const JWT_DECODER_NAME = 'JWT decoder';
export const JWT_DECODER_TITLE = 'JWT decoder: decode and verify tokens in your browser';
export const JWT_DECODER_DESCRIPTION =
  'Paste a JSON Web Token to read its header and claims, see when it expires, and check its signature with a secret or public key. Nothing leaves your browser.';
/** Date the page's content last changed, for the sitemap. */
export const JWT_DECODER_UPDATED = '2026-12-08';

/** What the tool does, for its WebApplication structured data; matches the page intro. */
export const JWT_DECODER_FEATURES: readonly string[] = [
  'Decodes the header and payload of a JSON Web Token',
  'Explains each claim and shows exp, nbf and iat as dates',
  'Says whether the token has expired or is not yet valid',
  'Verifies HS, RS, PS, ES and EdDSA signatures with a secret, PEM key, JWK or JWKS',
  'Runs entirely in the browser: the token is never sent to a server',
];
