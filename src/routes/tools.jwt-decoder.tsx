import { createFileRoute, Link } from '@tanstack/react-router';
import { Nav } from '@/components/landing/nav';
import { Footer } from '@/components/landing/footer';
import { JwtDecoder } from '@/components/tools/jwt-decoder';
import { pageHead } from '@/lib/seo';
import { JWT_DECODER_DESCRIPTION, JWT_DECODER_NAME, JWT_DECODER_TITLE } from '@/lib/jwt-decoder';
import { JWT_DECODER_FAQ } from '@/lib/jwt-decoder-content';

export const Route = createFileRoute('/tools/jwt-decoder')({
  head: () => pageHead({ title: JWT_DECODER_TITLE, description: JWT_DECODER_DESCRIPTION }),
  component: JwtDecoderPage,
});

const READING = [
  {
    slug: 'validate-jwt-at-the-edge',
    title: 'Validate JWTs at the edge without changing your API',
  },
  {
    slug: '401-vs-403',
    title: '401 vs 403: Unauthorized vs Forbidden, and which to send',
  },
] as const;

const CLAIMS = [
  ['iss', 'Issuer', 'Who created and signed the token. Must match the issuer you trust exactly.'],
  ['sub', 'Subject', 'Who the token is about, usually a user or client ID.'],
  ['aud', 'Audience', 'Which API the token is for. An API should reject tokens meant for another.'],
  ['exp', 'Expiration time', 'Seconds since 1970 after which the token must be rejected.'],
  ['nbf', 'Not before', 'Seconds since 1970 before which the token must be rejected.'],
  ['iat', 'Issued at', 'When the token was created.'],
  ['jti', 'JWT ID', 'A unique ID, so a server can refuse the same token twice.'],
] as const;

function JwtDecoderPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Nav />
      <main id="main" className="mx-auto max-w-5xl px-4 pb-24 pt-32 sm:px-6 lg:pt-40">
        <header className="max-w-3xl">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-brand">Free tool</p>
          <h1 className="mt-4 text-balance text-5xl font-medium leading-tight tracking-tight sm:text-6xl">
            {JWT_DECODER_NAME}
          </h1>
          <p className="mt-5 text-pretty text-lg leading-relaxed text-muted-foreground">
            Paste a JSON Web Token to read its header and claims, see when it expires, and check its
            signature with a secret or the issuer’s public key. Everything runs in your browser: the
            token is never sent to a server, so you can load this page and go offline.
          </p>
        </header>

        <div className="mt-10">
          <JwtDecoder />
        </div>

        <section aria-labelledby="jwt-parts-title" className="mt-16">
          <h2 id="jwt-parts-title" className="text-3xl font-medium tracking-tight">
            What’s in a JWT
          </h2>
          <p className="mt-6 max-w-3xl text-sm leading-relaxed text-muted-foreground">
            A JWT is three base64url parts joined by dots:{' '}
            <code className="font-mono text-foreground">header.payload.signature</code>. The header
            names the signing algorithm in <code className="font-mono">alg</code> and often the key
            in <code className="font-mono">kid</code>. The payload holds the claims. The signature
            covers the first two parts, so changing one character of the header or payload makes it
            invalid. The header and payload are encoded, not encrypted: anyone holding the token can
            read them, so don’t put secrets in a token.
          </p>
          <dl className="mt-6 grid max-w-3xl gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2">
            {CLAIMS.map(([claim, name, meaning]) => (
              <div key={claim} className="bg-background p-4">
                <dt className="text-sm">
                  <code className="font-mono text-foreground">{claim}</code>{' '}
                  <span className="text-muted-foreground">· {name}</span>
                </dt>
                <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">{meaning}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="jwt-verify-title" className="mt-16">
          <h2 id="jwt-verify-title" className="text-3xl font-medium tracking-tight">
            Decoding is not verifying
          </h2>
          <ol className="mt-6 max-w-3xl list-decimal space-y-3 pl-5 text-sm leading-relaxed text-muted-foreground">
            <li>
              <strong className="font-medium text-foreground">Check the signature</strong> with the
              algorithm your server expects, not whichever one the token’s header names. Never
              accept <code className="font-mono">alg: none</code>.
            </li>
            <li>
              <strong className="font-medium text-foreground">Check the times.</strong>{' '}
              <code className="font-mono">exp</code> must be in the future and{' '}
              <code className="font-mono">nbf</code>, if present, in the past. Allow a minute or so
              of clock skew.
            </li>
            <li>
              <strong className="font-medium text-foreground">
                Check the issuer and audience.
              </strong>{' '}
              <code className="font-mono">iss</code> must match your identity provider exactly,
              trailing slash included, and <code className="font-mono">aud</code> must name your
              API. A token for another app from the same provider is otherwise accepted.
            </li>
            <li>
              <strong className="font-medium text-foreground">Then authorize.</strong> A valid token
              says who is calling. Whether they may do this action is still your app’s decision.
            </li>
          </ol>
        </section>

        <section
          aria-labelledby="jwt-gregale-title"
          className="mt-16 rounded-2xl border border-border p-6 sm:p-8"
        >
          <h2 id="jwt-gregale-title" className="text-2xl font-medium tracking-tight">
            Verify tokens before they reach your app
          </h2>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">
            On Gregale, a <code className="font-mono">jwt</code> edge rule checks the bearer token
            on the routes you choose: the signature against the issuer’s JWKS, the issuer, the
            audience or required claims, and the expiry. A missing or invalid token gets 401 at the
            edge, so your app never sees it, and the app receives the verified subject in a header.
            The decoder above writes the command for a token you paste.
          </p>
          <p className="mt-4 text-sm">
            <Link
              to="/docs/$slug"
              params={{ slug: 'edge-rules' }}
              hash="jwt"
              className="text-brand underline-offset-4 hover:underline"
            >
              How the jwt edge rule works
            </Link>
          </p>
        </section>

        <section aria-labelledby="jwt-reading-title" className="mt-16">
          <h2 id="jwt-reading-title" className="text-3xl font-medium tracking-tight">
            Related guides
          </h2>
          <ul className="mt-6 space-y-3">
            {READING.map((article) => (
              <li key={article.slug}>
                <Link
                  to="/articles/$slug"
                  params={{ slug: article.slug }}
                  className="text-brand underline-offset-4 hover:underline"
                >
                  {article.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="jwt-faq-title" className="mt-16 border-t border-border pt-12">
          <h2 id="jwt-faq-title" className="text-3xl font-medium tracking-tight">
            Questions
          </h2>
          <dl className="mt-8 space-y-8">
            {JWT_DECODER_FAQ.map((entry) => (
              <div key={entry.question}>
                <dt className="text-base font-medium text-foreground">{entry.question}</dt>
                <dd className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
                  {entry.answer}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
      <Footer />
    </div>
  );
}
