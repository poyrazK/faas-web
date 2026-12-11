import { useEffect, useId, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { CopyIconButton } from '@/components/ui/copy-button';
import { cn } from '@/lib/utils';
import {
  claimRows,
  decodeJwt,
  edgeRuleCommand,
  SAMPLE_SECRET,
  sampleToken,
  tokenNotes,
  tokenState,
  usesSecret,
  verifyJwt,
  type DecodedJwt,
  type TokenState,
  type VerifyResult,
} from '@/lib/jwt-decode';

const LABEL = 'font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground';
const FIELD =
  'w-full rounded-xl border border-border bg-background px-4 py-3 font-mono text-sm outline-none transition-[border-color] focus:border-brand/60';

const STATE_STYLE: Record<TokenState, string> = {
  valid: 'border-status-good/40 bg-status-good/10 text-status-good',
  expired: 'border-status-critical/40 bg-status-critical/10 text-status-critical',
  'not-yet-valid': 'border-status-warning/40 bg-status-warning/10 text-status-warning',
  'no-expiry': 'border-status-warning/40 bg-status-warning/10 text-status-warning',
};

/** Re-renders every 15 seconds so "expires in" stays current. */
function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

/**
 * The decoder: a token in, its header, claims, notes and signature check out.
 * Nothing leaves the browser: decoding is string work and the signature check
 * uses WebCrypto.
 */
export function JwtDecoder() {
  const inputId = useId();
  const statusId = useId();
  const [value, setValue] = useState('');
  const [sampleSecret, setSampleSecret] = useState<string | null>(null);
  const result = useMemo(() => decodeJwt(value), [value]);
  const now = useNow();

  async function loadSample() {
    setValue(await sampleToken(new Date()));
    setSampleSecret(SAMPLE_SECRET);
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label htmlFor={inputId} className={LABEL}>
          Encoded token
        </label>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => void loadSample()}>
            Try a sample token
          </Button>
          {value && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setValue('');
                setSampleSecret(null);
              }}
            >
              Clear
            </Button>
          )}
        </div>
      </div>
      <textarea
        id={inputId}
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          setSampleSecret(null);
        }}
        rows={5}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        placeholder="Paste a JWT: eyJhbGciOi…"
        aria-invalid={!result.ok && result.error !== ''}
        aria-describedby={statusId}
        className={cn(FIELD, 'mt-3 resize-y break-all aria-invalid:border-status-critical')}
      />
      <div id={statusId} aria-live="polite" className="mt-4 min-h-8">
        {result.ok ? (
          <StatusLine jwt={result.jwt} now={now} />
        ) : result.error ? (
          <p className="text-base text-status-critical">{result.error}</p>
        ) : (
          <p className="text-sm text-muted-foreground">
            Decoded in this browser. The token isn’t sent anywhere.
          </p>
        )}
      </div>
      {result.ok && (
        <TokenDetails key={result.token} jwt={result.jwt} now={now} sampleSecret={sampleSecret} />
      )}
    </div>
  );
}

function StatusLine({ jwt, now }: { jwt: DecodedJwt; now: Date }) {
  const state = tokenState(jwt.payload, now);
  return (
    <p className="flex flex-wrap items-center gap-3 text-sm">
      <span className={cn('rounded-full border px-3 py-1 font-medium', STATE_STYLE[state.state])}>
        {state.text}
      </span>
      <span className="text-muted-foreground">
        Signed with <code className="font-mono text-foreground">{String(jwt.header.alg)}</code>
        {typeof jwt.header.kid === 'string' && (
          <>
            , key <code className="font-mono text-foreground">{jwt.header.kid}</code>
          </>
        )}
        . The signature isn’t checked until you verify it below.
      </span>
    </p>
  );
}

function JsonPane({ title, text }: { title: string; text: string }) {
  return (
    <div className="min-w-0 rounded-xl border border-border bg-background">
      <div className="flex items-center justify-between border-b border-border px-4 py-2">
        <h3 className={LABEL}>{title}</h3>
        <CopyIconButton text={text} label={title.toLowerCase()} />
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-sm leading-relaxed">{text}</pre>
    </div>
  );
}

function TokenDetails({
  jwt,
  now,
  sampleSecret,
}: {
  jwt: DecodedJwt;
  now: Date;
  sampleSecret: string | null;
}) {
  const notes = tokenNotes(jwt);
  const rows = jwt.payload ? claimRows(jwt.payload, now) : [];
  return (
    <>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <JsonPane title="Header" text={JSON.stringify(jwt.header, null, 2)} />
        <JsonPane
          title="Payload"
          text={jwt.payload ? JSON.stringify(jwt.payload, null, 2) : jwt.payloadText}
        />
      </div>

      {rows.length > 0 && (
        <div className="mt-6 overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Claims in the payload</caption>
            <thead className="border-b border-border bg-background">
              <tr>
                <th scope="col" className={cn(LABEL, 'px-4 py-2 font-normal')}>
                  Claim
                </th>
                <th scope="col" className={cn(LABEL, 'px-4 py-2 font-normal')}>
                  Value
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.name} className="border-b border-border last:border-0">
                  <th scope="row" className="px-4 py-3 align-top font-mono font-normal">
                    {row.name}
                  </th>
                  <td className="px-4 py-3 align-top">
                    <span className="break-all font-mono">{row.value}</span>
                    {row.time && <span className="mt-1 block text-foreground">{row.time}</span>}
                    {row.meaning && (
                      <span className="mt-1 block text-muted-foreground">{row.meaning}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {notes.length > 0 && (
        <div className="mt-6 rounded-xl border border-status-warning/40 bg-status-warning/5 p-4">
          <h3 className="text-sm font-medium">Worth knowing</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-muted-foreground">
            {notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </div>
      )}

      <VerifySignature jwt={jwt} sampleSecret={sampleSecret} />
      <EdgeRule jwt={jwt} />
    </>
  );
}

function VerifySignature({ jwt, sampleSecret }: { jwt: DecodedJwt; sampleSecret: string | null }) {
  const keyId = useId();
  const secret = usesSecret(jwt);
  const [key, setKey] = useState('');
  const [base64, setBase64] = useState(false);
  const [checked, setChecked] = useState<VerifyResult | null>(null);
  const [busy, setBusy] = useState(false);

  async function verify() {
    setBusy(true);
    try {
      setChecked(await verifyJwt(jwt, key, { secretIsBase64: base64 }));
    } catch {
      setChecked({ ok: false, error: 'The signature couldn’t be checked with this key.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-labelledby={`${keyId}-title`}
      className="mt-6 rounded-xl border border-border p-4 sm:p-5"
    >
      <h3 id={`${keyId}-title`} className="text-base font-medium">
        Verify the signature
      </h3>
      <label htmlFor={keyId} className="mt-2 block text-sm text-muted-foreground">
        {secret
          ? 'The shared secret the issuer signs with.'
          : 'The issuer’s public key: PEM, a JWK, or the whole JWKS. The key whose kid matches the token is used.'}
      </label>
      {secret ? (
        <input
          id={keyId}
          value={key}
          onChange={(event) => {
            setKey(event.target.value);
            setChecked(null);
          }}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          className={cn(FIELD, 'mt-3')}
        />
      ) : (
        <textarea
          id={keyId}
          value={key}
          onChange={(event) => {
            setKey(event.target.value);
            setChecked(null);
          }}
          rows={5}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          placeholder={'-----BEGIN PUBLIC KEY-----\n…\n-----END PUBLIC KEY-----'}
          className={cn(FIELD, 'mt-3 resize-y')}
        />
      )}
      <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
        <Button type="button" variant="cta" size="sm" disabled={busy} onClick={() => void verify()}>
          Verify signature
        </Button>
        {secret && (
          <label className="flex items-center gap-2 text-muted-foreground">
            <input
              type="checkbox"
              checked={base64}
              onChange={(event) => {
                setBase64(event.target.checked);
                setChecked(null);
              }}
            />
            Secret is base64-encoded
          </label>
        )}
        {secret && sampleSecret && !key && (
          <button
            type="button"
            className="text-brand underline-offset-4 hover:underline"
            onClick={() => setKey(sampleSecret)}
          >
            Use the sample’s secret
          </button>
        )}
      </div>
      <p aria-live="polite" className="mt-3 min-h-5 text-sm">
        {checked &&
          (checked.ok ? (
            <span className="text-status-good">{checked.detail}</span>
          ) : (
            <span className="text-status-critical">{checked.error}</span>
          ))}
      </p>
    </section>
  );
}

function EdgeRule({ jwt }: { jwt: DecodedJwt }) {
  const rule = edgeRuleCommand(jwt);
  return (
    <section className="mt-6 rounded-xl border border-border p-4 sm:p-5">
      <h3 className="text-base font-medium">Check tokens like this at the edge</h3>
      {'command' in rule ? (
        <>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            On Gregale, a <code className="font-mono">jwt</code> edge rule rejects requests without
            a valid token with 401 before they reach your app. Replace{' '}
            <code className="font-mono">JWKS_URL</code> with the{' '}
            <code className="font-mono">jwks_uri</code> in the issuer’s{' '}
            <code className="font-mono">/.well-known/openid-configuration</code>, and the app name
            and path with yours.
          </p>
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-border bg-background">
            <pre className="min-w-0 flex-1 overflow-x-auto p-4 font-mono text-xs leading-relaxed">
              {rule.command}
            </pre>
            <div className="p-2">
              <CopyIconButton text={rule.command} label="edge rule command" />
            </div>
          </div>
        </>
      ) : (
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{rule.reason}</p>
      )}
    </section>
  );
}
