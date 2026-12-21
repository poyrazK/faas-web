import { useEffect, useId, useMemo, useState } from 'react';
import {
  cronNotes,
  describeCron,
  fieldBreakdown,
  isTimeZone,
  nextRuns,
  parseCron,
  type ParsedCron,
} from '@/lib/cron-explain';
import { CronPlatformTable } from './cron-platform-table';

const COMMON_ZONES = [
  'America/Los_Angeles',
  'America/Denver',
  'America/Chicago',
  'America/New_York',
  'America/Sao_Paulo',
  'Europe/London',
  'Europe/Berlin',
  'Europe/Istanbul',
  'Asia/Dubai',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
];

function allZones(): string[] {
  const supported = (
    Intl as typeof Intl & { supportedValuesOf?: (key: 'timeZone') => string[] }
  ).supportedValuesOf?.('timeZone');
  return supported ?? COMMON_ZONES;
}

const runFormat = (timeZone: string) =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

function fromNow(date: Date, now: Date): string {
  const minutes = Math.round((date.getTime() - now.getTime()) / 60_000);
  if (minutes < 1) return 'in under a minute';
  if (minutes < 60) return `in ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `in ${hours} h`;
  return `in ${Math.round(hours / 24)} days`;
}

/**
 * The explainer: an expression in, its meaning, next runs and every
 * platform's spelling out. Controlled, so the builder and the URL can drive it.
 */
export function CronExplainer({
  value,
  onChange,
  compact = false,
}: {
  value: string;
  onChange: (value: string) => void;
  compact?: boolean;
}) {
  const inputId = useId();
  const resultId = useId();
  const result = useMemo(() => parseCron(value), [value]);
  return (
    <div className="rounded-2xl border border-border bg-card p-5 sm:p-8">
      <label
        htmlFor={inputId}
        className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground"
      >
        Cron expression
      </label>
      <input
        id={inputId}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        aria-invalid={!result.ok}
        aria-describedby={resultId}
        className="mt-3 w-full rounded-xl border border-border bg-background px-4 py-3 font-mono text-2xl tracking-wide outline-none transition-[border-color] focus:border-brand/60 aria-invalid:border-status-critical sm:text-3xl"
      />
      <div id={resultId} aria-live="polite" className="mt-4 min-h-8">
        {result.ok ? (
          <p className="text-balance text-xl font-medium leading-snug sm:text-2xl">
            “{describeCron(result.cron)}”
          </p>
        ) : (
          <p className="text-base text-status-critical">{result.error}</p>
        )}
      </div>
      {result.ok && <CronDetails cron={result.cron} compact={compact} />}
    </div>
  );
}

function CronDetails({ cron, compact }: { cron: ParsedCron; compact: boolean }) {
  const notes = cronNotes(cron);
  return (
    <>
      <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-5">
        {fieldBreakdown(cron).map((field) => (
          <div key={field.label} className="bg-background p-3">
            <dt className="font-mono text-[11px] uppercase tracking-[0.15em] text-muted-foreground">
              {field.label}
            </dt>
            <dd className="mt-1 font-mono text-lg">{field.text}</dd>
            <dd className="mt-1 text-sm leading-snug text-muted-foreground">{field.meaning}</dd>
          </div>
        ))}
      </dl>
      {notes.length > 0 && (
        <div className="mt-6 rounded-xl border border-status-warning/40 bg-status-warning/5 p-4">
          <p className="text-sm font-medium">Watch out</p>
          <ul className="mt-2 space-y-2 text-sm leading-relaxed text-muted-foreground">
            {notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </div>
      )}
      <NextRuns cron={cron} />
      <CronPlatformTable cron={cron} compact={compact} />
    </>
  );
}

function NextRuns({ cron }: { cron: ParsedCron }) {
  const zoneId = useId();
  // The prerender has no window, so it renders a placeholder rather than the
  // build's "next" runs; the browser mounts (createRoot) with the real clock.
  const [now, setNow] = useState<Date | null>(() =>
    typeof window === 'undefined' ? null : new Date()
  );
  const [localZone] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return zone && zone !== 'UTC' && isTimeZone(zone) ? zone : null;
  });
  const [timeZone, setTimeZone] = useState('UTC');
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const zones = useMemo(() => allZones().filter((zone) => zone !== 'UTC'), []);
  const runs = useMemo(() => (now ? nextRuns(cron, now, 5, timeZone) : []), [cron, now, timeZone]);
  const local = runFormat(timeZone);
  const utc = runFormat('UTC');
  return (
    <section aria-labelledby={`${zoneId}-title`} className="mt-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id={`${zoneId}-title`} className="text-xl font-medium tracking-tight">
          Next runs
        </h2>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <span>Time zone</span>
          <select
            value={timeZone}
            onChange={(event) => setTimeZone(event.target.value)}
            className="h-9 max-w-56 rounded-md border border-border bg-background px-2 text-sm text-foreground"
          >
            <option value="UTC">UTC</option>
            {localZone && <option value={localZone}>Your time zone ({localZone})</option>}
            <optgroup label="Common">
              {COMMON_ZONES.map((zone) => (
                <option key={zone} value={zone}>
                  {zone}
                </option>
              ))}
            </optgroup>
            {now && (
              <optgroup label="All time zones">
                {zones.map((zone) => (
                  <option key={zone} value={zone}>
                    {zone}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </label>
      </div>
      {!now ? (
        <p className="mt-4 text-sm text-muted-foreground">Working out the next runs…</p>
      ) : runs.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">
          This schedule never runs: no date in the next nine years matches it.
        </p>
      ) : (
        <ol className="mt-4 divide-y divide-border rounded-xl border border-border">
          {runs.map((run) => (
            <li
              key={run.getTime()}
              className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-3"
            >
              <span className="font-mono text-sm sm:text-base">{local.format(run)}</span>
              <span className="text-sm text-muted-foreground">
                {timeZone === 'UTC' ? '' : `${utc.format(run)} UTC · `}
                {fromNow(run, now)}
              </span>
            </li>
          ))}
        </ol>
      )}
      <p className="mt-3 text-sm text-muted-foreground">
        Read in {timeZone}. Most schedulers use UTC unless you set a zone; see the table below.
      </p>
    </section>
  );
}
