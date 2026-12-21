import { useState } from 'react';
import { runtimeTimings } from '@/lib/runtime-timings';

const views = [
  {
    title: 'HTTP response',
    first: 'afterRestoreMs',
    second: 'runningMs',
    labels: ['After restore', 'Already running'],
    description:
      'Time from a fresh HTTPS request to response headers. The client was about 170 ms from the region.',
  },
  {
    title: 'Platform startup',
    first: 'coldBootMs',
    second: 'restoreMs',
    labels: ['Cold boot', 'Snapshot restore'],
    description:
      'Time on Gregale from wake start to a successful health check for a cold boot, or to a running instance for a restore.',
  },
] as const;

const link = 'underline underline-offset-4 hover:text-foreground';

export function RuntimeLatency() {
  const [view, setView] = useState<(typeof views)[number]>(views[0]);
  const { rows } = runtimeTimings;
  const max = Math.max(...rows.flatMap((row) => [row[view.first], row[view.second]]));
  const go = rows[0];
  return (
    <section
      id="compare-latency"
      aria-labelledby="runtime-comparison"
      className="my-9 scroll-mt-24 overflow-hidden rounded-2xl border border-border bg-card text-sm text-card-foreground"
    >
      <div className="p-5 sm:p-6">
        <p className="mb-2 font-mono text-xs text-muted-foreground">
          Dec 1, 2026 · 512 MB · Medians in ms
        </p>
        <h2 id="runtime-comparison" className="text-2xl font-medium tracking-tight">
          Compare five runtimes
        </h2>
        <div role="group" aria-label="Timing interval" className="my-4 flex flex-wrap gap-2">
          {views.map((option) => (
            <button
              type="button"
              key={option.title}
              aria-pressed={view === option}
              onClick={() => setView(option)}
              className="rounded-full border border-border px-3.5 py-2 font-medium hover:border-brand focus-visible:outline-brand aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background"
            >
              {option.title}
            </button>
          ))}
        </div>
        <p role="status" className="leading-relaxed text-muted-foreground">
          {view.description}
        </p>
        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-1 text-xs" aria-hidden="true">
          {view.labels.map((label, i) => (
            <span key={label} className="flex items-center gap-2">
              <span
                className={
                  i === 0 ? 'size-2.5 rounded-sm bg-foreground' : 'size-2.5 rounded-sm bg-brand'
                }
              />
              {label}
            </span>
          ))}
        </div>
        <ul aria-label={view.title} className="mt-2 divide-y divide-border">
          {rows.map((row) => (
            <li
              key={row.runtime}
              className="grid items-center gap-2 py-3 sm:grid-cols-[10rem_1fr] sm:gap-5"
            >
              <div className="flex flex-wrap items-baseline gap-x-2 sm:block">
                <span className="font-medium">{row.runtime}</span>
                <span className="text-xs text-muted-foreground sm:block">{row.framework}</span>
              </div>
              <dl className="grid gap-1 font-mono text-xs tabular-nums">
                {[view.first, view.second].map((metric, i) => (
                  <div key={metric}>
                    <dt className="sr-only">{view.labels[i]}</dt>
                    <dd className="grid grid-cols-[1fr_4.5rem] items-center gap-1 text-right">
                      <span aria-hidden="true" className="block rounded-sm bg-muted">
                        <span
                          className={
                            i === 0
                              ? 'block h-2 rounded-sm bg-foreground'
                              : 'block h-2 rounded-sm bg-brand'
                          }
                          style={{ width: `${(100 * row[metric]) / max}%` }}
                        />
                      </span>
                      {row[metric].toLocaleString('en-US')} ms
                    </dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
      </div>
      <div className="border-t border-border bg-muted/40 px-5 py-4 leading-relaxed sm:px-6">
        <p>
          Go took {go.restoreMs} ms to restore. The client saw headers after {go.afterRestoreMs} ms.
          The client measurement already includes the wait for the app.
        </p>
        <div className="mt-2 flex flex-wrap gap-x-4 text-muted-foreground">
          <a className={link} download href="/examples/runtime-latency.csv">
            Download CSV
          </a>
          <a className={link} download href="/examples/runtime-latency.json">
            Download JSON
          </a>
        </div>
      </div>
    </section>
  );
}
