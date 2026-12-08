/**
 * The JWT decoder's FAQ. The page renders it and `scripts/prerender.mjs`
 * writes it out as FAQPage data, so the text lives here once. Plain Node: no
 * JSX, no `?raw`.
 */
import type { FaqEntry } from './faq.ts';

export const JWT_DECODER_FAQ: readonly FaqEntry[] = [
  {
    question: 'What is a JWT?',
    answer:
      'A JSON Web Token is a compact, signed set of claims: three base64url parts separated by dots. The header says how it was signed, the payload holds claims such as who the user is and when the token expires, and the signature lets a server check that nobody changed it.',
  },
  {
    question: 'How do I decode a JWT?',
    answer:
      'Paste it into the box on this page. The header and payload are base64url-encoded JSON, so anyone can read them without a key. Decoding doesn’t prove the token is genuine: only checking the signature does.',
  },
  {
    question: 'Is it safe to paste a token here?',
    answer:
      'The decoder runs in your browser and never sends the token, secret or key to a server; you can load the page and then go offline. Still, a token is a credential until it expires, so prefer test tokens, and never paste a private key into any website.',
  },
  {
    question: 'What is the difference between decoding and verifying a JWT?',
    answer:
      'Decoding reads the header and payload, which are only encoded, not encrypted. Verifying checks the signature with the issuer’s secret or public key, then checks the claims: exp, nbf, the issuer and the audience. A server must verify before it trusts anything in the payload.',
  },
  {
    question: 'How do I verify a JWT signature?',
    answer:
      'For HS256, HS384 or HS512, enter the shared secret. For RS, PS, ES or EdDSA tokens, paste the issuer’s public key as PEM, a JWK, or its whole JWKS; the decoder picks the key whose kid matches the token’s header.',
  },
  {
    question: 'How do I read exp, iat and nbf?',
    answer:
      'They are NumericDate values: seconds since 1 January 1970 UTC. exp is when the token expires, nbf when it becomes valid, and iat when it was issued. The decoder shows each as a date and says how long ago or from now it is.',
  },
  {
    question: 'Why is my JWT rejected when the signature is valid?',
    answer:
      'Usually a claim fails: the token has expired, the aud doesn’t name the API, the iss doesn’t match the configured issuer exactly, including any trailing slash, or the server allows a different algorithm. Clock skew between servers can also make a fresh token look expired or not yet valid.',
  },
];
