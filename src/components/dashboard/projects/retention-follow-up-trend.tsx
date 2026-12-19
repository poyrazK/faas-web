import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import type { components } from '@/lib/api/schema';
import type { Scope } from '@/lib/api/product-analytics';
import { cn } from '@/lib/utils';
import { FollowUpTarget } from './retention-follow-up-target';

type FollowUp = components['schemas']['RetentionAlertFollowUp'];

const count = new Intl.NumberFormat();
const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 });
const date = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});
const tickDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });

export function retentionFollowUpTrendPoints(followUp: FollowUp) {
  return [
    ...(followUp.earlier_follow_ups ?? []),
    ...(followUp.later_follow_ups ?? []),
    ...(followUp.result
      ? [{ cohort_id: followUp.cohort_id, name: followUp.name, result: followUp.result }]
      : []),
  ]
    .flatMap(({ cohort_id, name, result }) => {
      const cutoff = Date.parse(result.until);
      const returned = result.returned;
      return result.status === 'complete' &&
        result.finalized_at &&
        returned !== undefined &&
        result.accounts > 0 &&
        Number.isFinite(cutoff)
        ? [{ id: cohort_id, name, result, cutoff, returned, rate: returned / result.accounts }]
        : [];
    })
    .sort((a, b) => a.cutoff - b.cutoff || a.name.localeCompare(b.name));
}

export function RetentionFollowUpTrend({
  scope,
  points,
  defaultCohortId,
  id,
}: {
  scope: Scope;
  points: ReturnType<typeof retentionFollowUpTrendPoints>;
  defaultCohortId?: string;
  id?: string;
}) {
  const [inspectedId, setInspectedId] = useState<string>();
  const inspected =
    points.find((point) => point.id === (inspectedId ?? defaultCohortId)) ?? points.at(-1);
  if (!inspected) return null;

  const first = points[0].cutoff;
  const last = points[points.length - 1].cutoff;
  const left = (cutoff: number) =>
    first === last ? 50 : ((cutoff - first) / (last - first)) * 100;
  const cohortSearch = (retentionCohort: string) =>
    ({
      tab: 'analytics',
      analyticsView: 'retention',
      retentionCohort,
      env: scope.environment === 'production' ? undefined : scope.environment,
      analyticsOrg: scope.organization,
      analyticsAccount: scope.organization ? undefined : scope.accountId,
    }) as const;

  return (
    <section id={id} aria-label="Recovery trend" className="grid min-w-0 gap-3">
      <figure
        aria-label="Return rate by follow-up cutoff"
        className="rounded-lg border border-border px-4 py-3"
      >
        <figcaption className="mb-4 text-sm font-medium">
          Return rate by follow-up cutoff
        </figcaption>
        <div className="flex items-start gap-4">
          <div
            aria-hidden="true"
            className="flex h-36 w-9 shrink-0 flex-col justify-between text-right text-[11px] text-muted-foreground"
          >
            <span className="-translate-y-1/2">100%</span>
            <span>50%</span>
            <span className="translate-y-1/2">0%</span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="relative h-36">
              {[0, 50, 100].map((top) => (
                <span
                  key={top}
                  aria-hidden="true"
                  style={{ top: `${top}%` }}
                  className="pointer-events-none absolute inset-x-0 border-t border-dashed border-border"
                />
              ))}
              {points.map((point) => (
                <Link
                  key={point.id}
                  to="/dashboard/projects/$projectSlug"
                  params={{ projectSlug: scope.slug }}
                  search={cohortSearch(point.id)}
                  aria-label={`Open saved cohort ${point.name}, ${percent.format(point.rate)} returned`}
                  title={`${point.name} · ${count.format(point.returned)} / ${count.format(point.result.accounts)} returned · ${date.format(point.cutoff)} UTC`}
                  onPointerEnter={() => setInspectedId(point.id)}
                  onFocus={() => setInspectedId(point.id)}
                  className="absolute grid size-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full hover:z-10 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-brand"
                  style={{ left: `${left(point.cutoff)}%`, top: `${(1 - point.rate) * 100}%` }}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'size-2.5 rounded-full bg-brand ring-2 ring-card',
                      point.id === inspected.id && 'outline outline-offset-2 outline-brand'
                    )}
                  />
                </Link>
              ))}
            </div>
            <div
              aria-hidden="true"
              className={cn(
                'mt-3 flex gap-2 text-[11px] text-muted-foreground',
                first === last ? 'justify-center' : 'justify-between'
              )}
            >
              <span>{tickDate.format(first)}</span>
              {first !== last && <span className="text-right">{tickDate.format(last)}</span>}
            </div>
          </div>
        </div>
        <p className="mt-1 text-center text-[11px] text-muted-foreground">
          Measurement cutoff (UTC)
        </p>
      </figure>
      {points.length === 1 && (
        <p className="text-xs text-muted-foreground">One comparable closeout is available.</p>
      )}
      <div
        role="group"
        aria-label="Selected follow-up"
        aria-live="polite"
        className="grid gap-1 rounded-md border border-border px-3 py-2 text-sm"
      >
        <Link
          to="/dashboard/projects/$projectSlug"
          params={{ projectSlug: scope.slug }}
          search={cohortSearch(inspected.id)}
          className="w-fit break-words font-medium text-brand hover:underline"
        >
          {inspected.name}
        </Link>
        <time className="text-xs text-muted-foreground" dateTime={inspected.result.until}>
          {date.format(inspected.cutoff)} UTC
        </time>
        <p className="tabular-nums">
          {count.format(inspected.returned)} of {count.format(inspected.result.accounts)} accounts
          returned ({percent.format(inspected.rate)})
        </p>
        <FollowUpTarget
          target={inspected.result.target_return_rate_bps}
          verdict={inspected.result.target_verdict}
          showUnset
        />
      </div>
      <details className="rounded-md border border-border text-sm">
        <summary className="cursor-pointer px-3 py-2 font-medium">View trend data</summary>
        <div className="overflow-x-auto border-t border-border">
          <table aria-label="Saved recovery trend data" className="w-full text-left tabular-nums">
            <thead className="bg-muted/40">
              <tr>
                <th scope="col" className="px-3 py-2">
                  Cohort
                </th>
                <th scope="col" className="px-3 py-2">
                  Cutoff (UTC)
                </th>
                <th scope="col" className="px-3 py-2">
                  Returned / saved
                </th>
                <th scope="col" className="px-3 py-2">
                  Return rate
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {points.map((point) => (
                <tr key={point.id} className="align-top">
                  <th scope="row" className="break-words px-3 py-2 font-medium">
                    <Link
                      to="/dashboard/projects/$projectSlug"
                      params={{ projectSlug: scope.slug }}
                      search={cohortSearch(point.id)}
                      className="text-brand hover:underline"
                    >
                      {point.name}
                    </Link>
                  </th>
                  <td className="whitespace-nowrap px-3 py-2">
                    <time dateTime={point.result.until}>{date.format(point.cutoff)}</time>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    {count.format(point.returned)} / {count.format(point.result.accounts)}
                  </td>
                  <td className="px-3 py-2">
                    {percent.format(point.rate)}
                    <FollowUpTarget
                      target={point.result.target_return_rate_bps}
                      verdict={point.result.target_verdict}
                      showUnset
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
