import { useId, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { CopyIconButton } from '@/components/ui/copy-button';
import { cn } from '@/lib/utils';
import { parseCurl } from '@/lib/curl-parse';
import { generate, type CurlLanguage } from '@/lib/curl-generate';

const LABEL = 'font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground';

const CURL_EXAMPLES = [
  {
    label: 'JSON POST',
    command: `curl -X POST https://api.example.com/v1/orders \\
  -H 'Authorization: Bearer YOUR_TOKEN' \\
  -H 'Content-Type: application/json' \\
  -d '{"item": "book", "quantity": 2}'`,
  },
  {
    label: 'Form',
    command: `curl https://example.com/login \\
  -d username=ann \\
  --data-urlencode 'password=p@ss word'`,
  },
  {
    label: 'File upload',
    command: `curl https://api.example.com/v1/files \\
  -u ann:YOUR_PASSWORD \\
  -F 'file=@report.pdf;type=application/pdf' \\
  -F 'description=Q3 report'`,
  },
  {
    label: 'Query string',
    command: `curl -G https://api.example.com/v1/search \\
  --data-urlencode 'q=curl converter' \\
  -d limit=10 \\
  -H 'Accept: application/json'`,
  },
] as const;

const LANGUAGES: readonly {
  id: CurlLanguage;
  name: string;
  library: string;
  file: string;
  run: string;
}[] = [
  {
    id: 'python',
    name: 'Python',
    library: 'requests',
    file: 'request.py',
    run: 'pip install requests, then python request.py',
  },
  {
    id: 'javascript',
    name: 'JavaScript',
    library: 'fetch',
    file: 'request.mjs',
    run: 'node request.mjs, with Node.js 18 or later',
  },
  { id: 'go', name: 'Go', library: 'net/http', file: 'main.go', run: 'go run main.go' },
];

/**
 * The converter: a curl command in, the same request as Python, JavaScript or
 * Go code out. Parsing and code generation are string work in the browser;
 * nothing is sent anywhere.
 */
export function CurlConverter({ initialLanguage }: { initialLanguage: CurlLanguage }) {
  const inputId = useId();
  const statusId = useId();
  const [command, setCommand] = useState<string>(CURL_EXAMPLES[0].command);
  const [language, setLanguage] = useState(initialLanguage);
  const result = useMemo(() => parseCurl(command), [command]);
  const code = useMemo(
    () => (result.ok ? generate(result.request, language) : ''),
    [result, language]
  );
  const current = LANGUAGES.find((entry) => entry.id === language) ?? LANGUAGES[0];

  return (
    <div className="rounded-2xl border border-border bg-card p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label htmlFor={inputId} className={LABEL}>
          curl command
        </label>
        <div className="flex flex-wrap gap-2">
          {CURL_EXAMPLES.map((example) => (
            <Button
              key={example.label}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCommand(example.command)}
            >
              {example.label}
            </Button>
          ))}
          {command && (
            <Button type="button" variant="ghost" size="sm" onClick={() => setCommand('')}>
              Clear
            </Button>
          )}
        </div>
      </div>
      <textarea
        id={inputId}
        value={command}
        onChange={(event) => setCommand(event.target.value)}
        rows={6}
        wrap="off"
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        placeholder="curl https://api.example.com -H 'Accept: application/json'"
        aria-invalid={!result.ok && result.error !== ''}
        aria-describedby={statusId}
        className="mt-3 w-full resize-y rounded-xl border border-border bg-background px-4 py-3 font-mono text-sm outline-none transition-[border-color] focus:border-brand/60 aria-invalid:border-status-critical"
      />
      <div id={statusId} aria-live="polite" className="mt-3 min-h-6">
        {!result.ok && result.error ? (
          <p className="text-sm text-status-critical">{result.error}</p>
        ) : (
          <p className="text-sm text-muted-foreground">
            Converted in this browser. The command isn’t sent anywhere.
          </p>
        )}
      </div>

      <div
        role="group"
        aria-label="Language"
        className="mt-6 inline-flex flex-wrap gap-1 rounded-xl border border-border bg-background p-1"
      >
        {LANGUAGES.map((entry) => (
          <button
            key={entry.id}
            type="button"
            aria-pressed={entry.id === language}
            onClick={() => setLanguage(entry.id)}
            className={cn(
              'rounded-lg px-3 py-1.5 text-sm transition-colors',
              entry.id === language
                ? 'bg-muted font-medium text-foreground'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {entry.name}{' '}
            <span className="hidden text-muted-foreground sm:inline">· {entry.library}</span>
          </button>
        ))}
      </div>

      {result.ok && (
        <div className="mt-4 min-w-0 rounded-xl border border-border bg-background">
          <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-2">
            <span className="font-mono text-xs text-muted-foreground">{current.file}</span>
            <CopyIconButton text={code} label={`${current.name} code`} />
          </div>
          <pre className="max-h-[32rem] overflow-auto px-4 py-3 font-mono text-[13px] leading-relaxed [tab-size:4]">
            <code>{code}</code>
          </pre>
        </div>
      )}
      {result.ok && (
        <p className="mt-3 text-xs text-muted-foreground">
          Run it: <span className="font-mono">{current.run}</span>
        </p>
      )}
      {result.ok && result.request.warnings.length > 0 && (
        <div className="mt-4 rounded-xl border border-status-warning/40 bg-status-warning/10 px-4 py-3">
          <p className="text-sm font-medium text-status-warning">Check before you use it</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            {result.request.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
