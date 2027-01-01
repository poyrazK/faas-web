import { useState } from 'react';
import type {
  FunnelAccountsRequest,
  FunnelPeriodComparison,
  FunnelQuery,
  FunnelResult,
  Scope,
} from '@/lib/api/product-analytics';
import { FunnelAccountDrawer } from './funnel-accounts';
import { FunnelPeriodSegmentResults, type SegmentAccounts } from './funnel-period-segments';
import { formatFunnelElapsed, FunnelStepTiming } from './funnel-step-timing';
import { TrendCohortCaption } from './trend-cohort-caption';

const date = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});
const count = new Intl.NumberFormat();
const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 });
const signed = new Intl.NumberFormat(undefined, {
  signDisplay: 'exceptZero',
  maximumFractionDigits: 1,
});
const textButton =
  'rounded-sm text-left font-medium text-brand underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-brand';

type Period = { label: string; funnel: FunnelResult };
type Selection = {
  request: Omit<FunnelAccountsRequest, 'after'>;
  period: string;
  event: string;
  expectedCount: number;
};

function elapsedChange(current: number, previous: number) {
  const difference = current - previous;
  const sign = difference > 0 ? '+' : difference < 0 ? '−' : '';
  return sign + formatFunnelElapsed(Math.abs(difference));
}

export function FunnelPeriodResults({
  scope,
  query,
  data,
  showAccounts = true,
  aroundRelease = false,
}: {
  scope: Scope;
  query: FunnelQuery;
  data: FunnelPeriodComparison;
  showAccounts?: boolean;
  aroundRelease?: boolean;
}) {
  const [selection, setSelection] = useState<Selection>();
  const current: Period = {
    label: aroundRelease ? 'After release' : 'Current period',
    funnel: data.current,
  };
  const previous: Period = {
    label: aroundRelease ? 'Before release' : 'Previous period',
    funnel: data.previous,
  };
  const account = data.current.unit === 'customer';
  const drillable = showAccounts && account;
  const participant = account ? 'account' : 'user';

  function open(period: Period, index: number, slowest = false, segment?: SegmentAccounts) {
    const { funnel } = period;
    const step = funnel.steps[index];
    setSelection({
      period: segment ? `${period.label} · ${segment.label}` : period.label,
      event: step.event,
      expectedCount: segment?.count ?? step.units,
      request: {
        funnel: { ...query, from: funnel.from, until: funnel.until },
        step: index + 1,
        outcome: 'reached',
        full_conversion_window: true,
        ...(segment && { segment: segment.filter }),
        ...(slowest ? { sort: 'slowest' } : {}),
        ...(funnel.cohort ? { cohort_refreshed_at: funnel.cohort.refreshed_at } : {}),
      },
    });
  }

  function metrics(period: Period, index: number) {
    const step = period.funnel.steps[index];
    const prior = period.funnel.steps[index - 1];
    const label = `${count.format(step.units)} ${participant}${step.units === 1 ? '' : 's'}`;
    return (
      <div className="grid gap-1">
        {drillable && step.units > 0 ? (
          <button
            type="button"
            className={textButton}
            aria-label={`View ${period.label.toLowerCase()} accounts that reached ${step.event}, step ${index + 1}`}
            onClick={() => open(period, index)}
          >
            {label}
          </button>
        ) : (
          <span>{label}</span>
        )}
        {prior && (
          <>
            <span className="text-xs text-muted-foreground">
              {prior.units > 0
                ? `${percent.format(step.conversion_from_previous)} from prior step`
                : 'No accounts reached the prior step'}
            </span>
            <FunnelStepTiming
              timing={step.timing}
              unit={period.funnel.unit}
              slowest={
                drillable && step.units > 0
                  ? {
                      label: `View slowest ${period.label.toLowerCase()} accounts from ${prior.event} to ${step.event}`,
                      open: () => open(period, index, true),
                    }
                  : undefined
              }
            />
          </>
        )}
      </div>
    );
  }

  return (
    <section
      aria-label={
        aroundRelease ? 'Funnel comparison around release' : 'Previous-period funnel comparison'
      }
      className="grid min-w-0 gap-3 border-t border-border pt-4"
      aria-live="polite"
    >
      <p className="text-sm text-muted-foreground">
        Entrants in both periods had the full conversion window.
      </p>
      {data.current.cohort && <TrendCohortCaption cohort={data.current.cohort} />}
      {data.range_days < data.requested_range_days && (
        <p role="status" className="text-sm text-muted-foreground">
          {aroundRelease
            ? 'Both entry periods use'
            : 'Retained history shortened both entry periods to'}{' '}
          {count.format(data.range_days)} {data.range_days === 1 ? 'day' : 'days'}.
        </p>
      )}
      {(data.current.truncated || data.previous.truncated) && (
        <p role="status" className="text-sm text-muted-foreground">
          {data.current.truncated && data.previous.truncated
            ? 'Both periods reached'
            : `${data.current.truncated ? current.label : previous.label} reached`}{' '}
          the account or query limit. The counts and timings cover the included entrants.
        </p>
      )}
      <div className="overflow-auto rounded-md border border-border">
        <table className="w-full text-left text-sm tabular-nums">
          <caption className="sr-only">Funnel period comparison</caption>
          <thead className="bg-muted/40 text-muted-foreground">
            <tr>
              <th scope="col" className="px-3 py-2 font-medium">
                Step
              </th>
              {[current, previous].map(({ label, funnel }) => (
                <th key={label} scope="col" className="px-3 py-2 font-medium">
                  {label}
                  <span className="block text-xs font-normal">
                    <time dateTime={funnel.from}>{date.format(new Date(funnel.from))}</time> –{' '}
                    <time dateTime={funnel.until}>{date.format(new Date(funnel.until))}</time> UTC
                  </span>
                </th>
              ))}
              <th scope="col" className="px-3 py-2 font-medium">
                Change
              </th>
            </tr>
          </thead>
          <tbody>
            {data.current.steps.map((step, index) => {
              const baseline = data.previous.steps[index];
              const comparable =
                index > 0 &&
                data.current.steps[index - 1].units > 0 &&
                data.previous.steps[index - 1].units > 0;
              return (
                <tr key={index} className="border-t border-border align-top">
                  <th scope="row" className="px-3 py-2 font-medium">
                    <code className="break-all">{step.event}</code>
                  </th>
                  <td className="px-3 py-2">{metrics(current, index)}</td>
                  <td className="px-3 py-2">{metrics(previous, index)}</td>
                  <td className="px-3 py-2">
                    {index === 0 ? (
                      <span className="whitespace-nowrap">
                        {signed.format(step.units - baseline.units)} {participant}s
                      </span>
                    ) : (
                      <ul className="space-y-1 whitespace-nowrap">
                        <li>
                          {comparable
                            ? `${signed.format(100 * (step.conversion_from_previous - baseline.conversion_from_previous))} pp`
                            : '—'}{' '}
                          conversion
                        </li>
                        {step.timing && baseline.timing && (
                          <>
                            <li>
                              Median {elapsedChange(step.timing.p50_ms, baseline.timing.p50_ms)}
                            </li>
                            <li>
                              90th percentile{' '}
                              {elapsedChange(step.timing.p90_ms, baseline.timing.p90_ms)}
                            </li>
                          </>
                        )}
                      </ul>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {data.segments && (
        <FunnelPeriodSegmentResults
          segments={data.segments}
          periodLabels={{ current: current.label, previous: previous.label }}
          onAccounts={
            drillable
              ? (segment) => {
                  const period = segment.side === 'current' ? current : previous;
                  open(
                    period,
                    segment.converted ? period.funnel.steps.length - 1 : 0,
                    false,
                    segment
                  );
                }
              : undefined
          }
        />
      )}
      {selection && (
        <FunnelAccountDrawer
          scope={scope}
          request={selection.request}
          event={selection.event}
          cohortName={selection.period}
          expectedCount={selection.expectedCount}
          onClose={() => setSelection(undefined)}
        />
      )}
    </section>
  );
}
