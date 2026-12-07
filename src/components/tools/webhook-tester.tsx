import { useEffect, useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { CopyIconButton } from '@/components/ui/copy-button';
import { LiveDot } from '@/components/ui/live-dot';
import { cn } from '@/lib/utils';
import {
  WEBHOOK_RESPONSE_STATUSES,
  WEBHOOK_TESTER_API,
  WEBHOOK_TESTER_LIMITS,
} from '@/lib/webhook-tester';
import {
  bodyView,
  createBin,
  curlCommand,
  deleteBin,
  formatBytes,
  pathAfterBin,
  pollRequests,
  queryParams,
  setBinStatus,
  webhookUrl,
  type BinSummary,
  type CapturedRequest,
  type WebhookBin,
} from '@/lib/webhook-tester-client';

const BIN_KEY = 'gregale:webhook-tester';
const TARGET_KEY = 'gregale:webhook-tester:target';
const DEFAULT_TARGET = 'http://localhost:3000';
const POLL_WAIT_SECONDS = 20;

function loadBin(): WebhookBin | null {
  try {
    const saved = JSON.parse(window.localStorage.getItem(BIN_KEY) ?? 'null') as WebhookBin | null;
    if (!saved || typeof saved.id !== 'string' || typeof saved.key !== 'string') return null;
    return Date.parse(saved.expiresAt) > Date.now() ? saved : null;
  } catch {
    return null;
  }
}

function saveBin(bin: WebhookBin | null) {
  try {
    if (bin) window.localStorage.setItem(BIN_KEY, JSON.stringify(bin));
    else window.localStorage.removeItem(BIN_KEY);
  } catch {
    // storage may be off; the URL then lasts as long as the tab
  }
}

function pause(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    const timer = window.setTimeout(resolve, ms);
    signal.addEventListener('abort', () => {
      window.clearTimeout(timer);
      resolve();
    });
  });
}

function whenVisible(signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    const check = () => {
      if (!document.hidden || signal.aborted) {
        document.removeEventListener('visibilitychange', check);
        resolve();
      }
    };
    document.addEventListener('visibilitychange', check);
    signal.addEventListener('abort', check);
  });
}

/**
 * Gets a webhook URL from the tester backend and long-polls it for requests.
 * The bin and its key are kept in localStorage, so a reload shows the same URL.
 */
export function WebhookTester({ api = WEBHOOK_TESTER_API }: { api?: string }) {
  const [bin, setBin] = useState<WebhookBin | null>(() =>
    typeof window === 'undefined' ? null : loadBin()
  );
  const [summary, setSummary] = useState<BinSummary | null>(null);
  const [requests, setRequests] = useState<CapturedRequest[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    if (!bin) return;
    const controller = new AbortController();
    const { signal } = controller;
    void (async () => {
      let after = 0;
      while (!signal.aborted) {
        if (document.hidden) {
          await whenVisible(signal);
          continue;
        }
        const started = Date.now();
        try {
          const page = await pollRequests(api, bin, after, POLL_WAIT_SECONDS, signal);
          if (signal.aborted) return;
          if (!page) {
            saveBin(null);
            setBin(null);
            setExpired(true);
            return;
          }
          setSummary(page.bin);
          setError(null);
          if (page.requests.length > 0) {
            after = page.requests[page.requests.length - 1].seq;
            const oldestNew = page.requests[0].seq;
            const incoming = [...page.requests].reverse();
            setRequests((current) =>
              [...incoming, ...current.filter((r) => r.seq < oldestNew)].slice(
                0,
                WEBHOOK_TESTER_LIMITS.requestsKept
              )
            );
          } else if (Date.now() - started < 1000) {
            await pause(3000, signal);
          }
        } catch {
          if (signal.aborted) return;
          setError('Lost the connection to the webhook tester. Retrying…');
          await pause(5000, signal);
        }
      }
    })();
    return () => controller.abort();
  }, [api, bin]);

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const next = await createBin(api);
      if (bin) void deleteBin(api, bin).catch(() => undefined);
      saveBin(next);
      setRequests([]);
      setSelected(null);
      setSummary(null);
      setExpired(false);
      setBin(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create a webhook URL.');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!bin) return;
    setBusy(true);
    try {
      await deleteBin(api, bin);
    } catch {
      // it expires on its own
    }
    saveBin(null);
    setBin(null);
    setSummary(null);
    setRequests([]);
    setSelected(null);
    setBusy(false);
  }

  async function changeStatus(status: number) {
    if (!bin) return;
    try {
      setSummary(await setBinStatus(api, bin, status));
      const next = { ...bin, status };
      saveBin(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change the response status.');
    }
  }

  if (!bin) {
    return (
      <div className="rounded-2xl border border-border bg-card p-5 sm:p-8">
        <h2 className="text-2xl font-medium tracking-tight">Your webhook URL</h2>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          {expired
            ? 'That URL has expired or was cleared. Get a new one to keep testing.'
            : `Get a URL, send requests to it, and they appear here as they arrive. URLs last ${WEBHOOK_TESTER_LIMITS.ttlHours} hours and need no account.`}
        </p>
        <Button
          type="button"
          variant="cta"
          className="mt-6 h-11 rounded-xl px-5"
          disabled={busy}
          onClick={() => void start()}
        >
          {busy ? 'Creating…' : 'Get a webhook URL'}
        </Button>
        {error && (
          <p role="alert" className="mt-4 text-sm text-status-critical">
            {error}
          </p>
        )}
      </div>
    );
  }

  const url = webhookUrl(api, bin.id);
  const status = summary?.status ?? bin.status;
  const shown = requests.find((r) => r.seq === selected) ?? requests[0];
  const sample = `curl -X POST ${url} -H 'content-type: application/json' -d '{"hello":"world"}'`;

  return (
    <div className="rounded-2xl border border-border bg-card p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-medium tracking-tight">Your webhook URL</h2>
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <LiveDot color={error ? 'var(--status-warning)' : 'var(--status-good)'} />
          {error ? 'Reconnecting' : 'Listening'}
        </p>
      </div>
      <div className="mt-4 flex items-center gap-2 rounded-xl border border-border bg-background px-4 py-3">
        <code className="min-w-0 flex-1 truncate font-mono text-sm sm:text-base" title={url}>
          {url}
        </code>
        <CopyIconButton text={url} label="webhook URL" />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Expires {new Date(bin.expiresAt).toLocaleString()}. Received {summary?.received ?? 0}
        {summary && summary.dropped > 0 ? `, ${summary.dropped} refused over the rate limit` : ''}.
      </p>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          Respond with
          <select
            value={status}
            onChange={(event) => void changeStatus(Number(event.target.value))}
            className="h-9 rounded-md border border-border bg-background px-2 text-sm text-foreground"
          >
            {WEBHOOK_RESPONSE_STATUSES.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
        </label>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy}
          onClick={() => void start()}
        >
          New URL
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={busy}
          onClick={() => void remove()}
        >
          Delete URL
        </Button>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm text-status-critical">
          {error}
        </p>
      )}

      {requests.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-border p-5">
          <p aria-live="polite" className="text-sm font-medium">
            Waiting for the first request…
          </p>
          <p className="mt-2 text-sm text-muted-foreground">Send one from your terminal:</p>
          <div className="mt-2 flex items-start gap-2 rounded-lg bg-muted px-3 py-2">
            <code className="min-w-0 flex-1 break-all font-mono text-[13px]">{sample}</code>
            <CopyIconButton text={sample} label="test request" />
          </div>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 lg:grid-cols-[16rem_minmax(0,1fr)]">
          <ul aria-label="Received requests" className="max-h-[32rem] space-y-1 overflow-y-auto">
            {requests.map((request) => (
              <li key={request.seq}>
                <button
                  type="button"
                  aria-current={request === shown ? 'true' : undefined}
                  onClick={() => setSelected(request.seq)}
                  className={cn(
                    'w-full rounded-lg px-3 py-2 text-left text-sm transition-colors',
                    request === shown ? 'bg-muted' : 'hover:bg-muted/60'
                  )}
                >
                  <span className="font-mono font-medium">{request.method}</span>{' '}
                  <span className="break-all font-mono text-muted-foreground">
                    {pathAfterBin(request.path, bin.id)}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    #{request.seq} · {new Date(request.receivedAt).toLocaleTimeString()} ·{' '}
                    {formatBytes(request.size)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {shown && <RequestDetail request={shown} binId={bin.id} />}
        </div>
      )}
    </div>
  );
}

function KeyValueTable({ rows, label }: { rows: [string, string][]; label: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-[13px]" aria-label={label}>
        <tbody>
          {rows.map(([name, value], index) => (
            <tr key={`${name}-${index}`} className="border-b border-border align-top">
              <th scope="row" className="whitespace-nowrap py-1.5 pr-4 font-mono font-medium">
                {name}
              </th>
              <td className="break-all py-1.5 font-mono text-muted-foreground">{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RequestDetail({ request, binId }: { request: CapturedRequest; binId: string }) {
  const targetId = useId();
  const [target, setTarget] = useState(() => {
    try {
      return window.localStorage.getItem(TARGET_KEY) || DEFAULT_TARGET;
    } catch {
      return DEFAULT_TARGET;
    }
  });
  const query = queryParams(request.path);
  const body = bodyView(request);
  const replay = curlCommand(request, binId, target || DEFAULT_TARGET);
  const changeTarget = (next: string) => {
    setTarget(next);
    try {
      window.localStorage.setItem(TARGET_KEY, next);
    } catch {
      // not saved
    }
  };

  return (
    <section aria-label={`Request ${request.seq}`} className="min-w-0 space-y-6">
      <div>
        <h3 className="break-all font-mono text-base font-medium">
          {request.method} {pathAfterBin(request.path, binId)}
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          {new Date(request.receivedAt).toLocaleString()} · from {request.ip} ·{' '}
          {formatBytes(request.size)}
        </p>
      </div>

      {query.length > 0 && (
        <div>
          <h4 className="text-sm font-medium">Query string</h4>
          <KeyValueTable rows={query} label="Query string" />
        </div>
      )}

      <div>
        <h4 className="text-sm font-medium">Headers</h4>
        <KeyValueTable rows={request.headers} label="Headers" />
      </div>

      <div>
        <h4 className="text-sm font-medium">Body</h4>
        {request.bodyRejected && (
          <p className="mt-2 text-sm text-muted-foreground">
            The body was over {WEBHOOK_TESTER_LIMITS.maxBodyMb} MB, so it was refused with 413 and
            not stored.
          </p>
        )}
        {request.bodyTruncated && (
          <p className="mt-2 text-sm text-muted-foreground">
            Showing the first {WEBHOOK_TESTER_LIMITS.storedBodyKb} KB of {formatBytes(request.size)}
            .
          </p>
        )}
        {body.kind === 'empty' && !request.bodyRejected && (
          <p className="mt-2 text-sm text-muted-foreground">No body.</p>
        )}
        {body.kind === 'form' && <KeyValueTable rows={body.fields} label="Form fields" />}
        {(body.kind === 'json' || body.kind === 'text' || body.kind === 'binary') && (
          <>
            {body.kind === 'binary' && (
              <p className="mt-2 text-sm text-muted-foreground">Binary body, shown as base64.</p>
            )}
            <pre className="mt-2 max-h-96 overflow-auto rounded-lg bg-muted px-4 py-3 font-mono text-[13px] leading-relaxed">
              <code>{body.kind === 'binary' ? body.base64 : body.text}</code>
            </pre>
          </>
        )}
      </div>

      <div>
        <h4 className="text-sm font-medium">Replay it with curl</h4>
        <label htmlFor={targetId} className="mt-2 block text-xs text-muted-foreground">
          Send to
        </label>
        <input
          id={targetId}
          value={target}
          onChange={(event) => changeTarget(event.target.value)}
          spellCheck={false}
          className="mt-1 h-9 w-full max-w-sm rounded-md border border-border bg-background px-2 font-mono text-sm"
        />
        <div className="mt-2 flex items-start gap-2 rounded-lg bg-muted px-3 py-2">
          <code className="min-w-0 flex-1 break-all font-mono text-[13px]">{replay.command}</code>
          <CopyIconButton text={replay.command} label="curl command" />
        </div>
        {!replay.complete && (
          <p className="mt-2 text-xs text-muted-foreground">
            The stored body is incomplete, so this replay sends only part of it.
          </p>
        )}
      </div>
    </section>
  );
}
