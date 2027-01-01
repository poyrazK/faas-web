import { useState } from 'react';
import type { RetentionReleaseEvidence, Scope } from '@/lib/api/product-analytics';
import { RetentionAccountDrawer } from './retention-accounts';

const count = new Intl.NumberFormat();
const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 });
const utcDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });
const utcTime = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});

export function RetentionReleaseResults({
  scope,
  reviewId,
  capturedAt,
  requestedFrom,
  evidence,
}: {
  scope: Scope;
  reviewId: string;
  capturedAt: string;
  requestedFrom: string;
  evidence: RetentionReleaseEvidence;
}) {
  const [selected, setSelected] = useState<{
    value: string;
    label: string;
    eligible: number;
    returned: number;
  } | null>(null);
  const { result, query } = evidence;
  const pending = result.cohorts.filter((cohort) => cohort.units > (cohort.eligible[0] ?? 0));
  return (
    <div className="grid min-w-0 gap-4 border-t border-border pt-4">
      <div className="grid gap-1 text-xs text-muted-foreground">
        <p>
          First event <code className="break-all">{query.start.event}</code> · Return event{' '}
          <code className="break-all">{query.return.event}</code>
        </p>
        <p>
          Cohort enrollment {utcTime.format(new Date(result.from))} –{' '}
          {utcTime.format(new Date(result.until))} UTC
        </p>
        <p>
          Observed through{' '}
          <time dateTime={capturedAt}>{utcTime.format(new Date(capturedAt))} UTC</time>
        </p>
        {Date.parse(result.from) > Date.parse(requestedFrom) + 1000 && (
          <p>Enrollment starts within the published version and retained events.</p>
        )}
      </div>
      {result.truncated && (
        <p role="status" className="text-sm text-muted-foreground">
          Partial result. The review reached the account limit.
        </p>
      )}
      {result.overall.units === 0 ? (
        <p className="text-sm text-muted-foreground">
          No accounts entered the cohort during this publication window.
        </p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            Accounts are grouped by the flag on their first event. Week one is the next UTC calendar
            week. Accounts become eligible when that week ends.
          </p>
          <div className="overflow-auto">
            <table className="w-full text-left text-sm tabular-nums">
              <caption className="pb-2 text-left font-medium">
                Week-one retention by variant
              </caption>
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th scope="col" className="py-2 pr-3">
                    Variant
                  </th>
                  <th scope="col" className="py-2 pr-3">
                    Week-one returns
                  </th>
                  <th scope="col" className="py-2 text-right">
                    Pending accounts
                  </th>
                </tr>
              </thead>
              <tbody>
                {result.breakdowns?.map((row) => {
                  const value = row.value ?? '';
                  const label =
                    value === '(none)' ? 'No flag on first event' : value || 'Empty value';
                  const eligible = row.eligible[0] ?? 0;
                  const returned = row.returned[0] ?? 0;
                  return (
                    <tr key={value} className="border-b border-border">
                      <th scope="row" className="break-all py-2 pr-3 font-medium">
                        {label}
                      </th>
                      <td className="py-2 pr-3">
                        {eligible > 0 ? (
                          <button
                            type="button"
                            aria-label={`View week-one accounts for ${label}`}
                            className="grid gap-0.5 rounded-md px-2 py-1 text-left hover:bg-muted focus-visible:outline-2 focus-visible:outline-brand"
                            onClick={() => setSelected({ value, label, eligible, returned })}
                          >
                            <span className="font-medium">
                              {percent.format(returned / eligible)}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {count.format(returned)} of {count.format(eligible)} returned
                            </span>
                          </button>
                        ) : (
                          <span className="text-xs text-muted-foreground">Pending</span>
                        )}
                      </td>
                      <td className="py-2 text-right">{count.format(row.units - eligible)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {pending.length > 0 && (
            <section className="grid gap-2" aria-label="Pending cohorts">
              <h3 className="text-sm font-medium">Pending cohorts</h3>
              <ul className="divide-y divide-border text-sm">
                {pending.map((cohort) => (
                  <li key={cohort.start} className="flex flex-wrap justify-between gap-2 py-2">
                    <time dateTime={cohort.start}>
                      {cohort.start ? utcDate.format(new Date(cohort.start)) : 'Unknown start'}
                    </time>
                    <span className="tabular-nums text-muted-foreground">
                      {count.format(cohort.units - (cohort.eligible[0] ?? 0))} pending
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
      {selected && (
        <RetentionAccountDrawer
          scope={scope}
          reviewId={reviewId}
          title={`${selected.label} · Week 1`}
          eligible={selected.eligible}
          returned={selected.returned}
          request={{ retention: query, period: 1, breakdown: selected.value }}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}
