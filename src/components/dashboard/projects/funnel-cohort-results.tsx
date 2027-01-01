import { useState } from 'react';
import type {
  FunnelAccountsRequest,
  FunnelQuery,
  FunnelResult,
  Scope,
} from '@/lib/api/product-analytics';
import { FunnelAccountDrawer } from './funnel-accounts';
import { FunnelStepTiming } from './funnel-step-timing';
import { liveCohortName, TrendCohortCaption } from './trend-cohort-caption';

const count = new Intl.NumberFormat();
const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 });
const difference = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 1,
  signDisplay: 'exceptZero',
});
const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });
const detailsButton =
  'rounded-sm text-left text-brand underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-brand';

type Cohort = NonNullable<FunnelResult['cohort']>;
type Side = { cohort: Cohort; steps: FunnelResult['steps']; label: string };
type Selection = {
  cohortName: string;
  request: Omit<FunnelAccountsRequest, 'after'>;
  event: string;
  total: number;
};

export function FunnelCohortResults({
  data,
  drilldown,
  requestedFrom,
}: {
  data: FunnelResult & { cohort: Cohort };
  drilldown?: { scope: Scope; query: FunnelQuery };
  requestedFrom?: string;
}) {
  const [selection, setSelection] = useState<Selection>();
  const other = data.comparison;
  const sides: Side[] = [
    { cohort: data.cohort, steps: data.steps, label: liveCohortName(data.cohort.key) },
  ];
  if (other) {
    const label = liveCohortName(other.cohort.key);
    const sameLabel = sides[0].label === label;
    if (sameLabel) sides[0].label = data.cohort.key;
    sides.push({
      cohort: other.cohort,
      steps: other.steps,
      label: sameLabel ? other.cohort.key : label,
    });
  }

  function openAccounts(
    side: Side,
    index: number,
    outcome: FunnelAccountsRequest['outcome'],
    sort?: FunnelAccountsRequest['sort']
  ) {
    if (!drilldown) return;
    const step = side.steps[index];
    const next = side.steps[index + 1];
    setSelection({
      cohortName: side.label,
      event: outcome === 'reached' ? step.event : next.event,
      total: outcome === 'reached' ? step.units : step.units - next.units,
      request: {
        funnel: {
          ...drilldown.query,
          from: data.from,
          until: data.until,
          cohort: side.cohort.key,
          comparison_cohort: undefined,
        },
        step: index + 1,
        outcome,
        ...(sort ? { sort } : {}),
        cohort_refreshed_at: side.cohort.refreshed_at,
      },
    });
  }

  return (
    <div className="grid gap-3" aria-live="polite">
      {requestedFrom && (
        <p className="text-xs text-muted-foreground">
          <time dateTime={data.from}>{date.format(new Date(data.from))}</time> –{' '}
          <time dateTime={data.until}>{date.format(new Date(data.until))}</time> UTC
        </p>
      )}
      {requestedFrom && Date.parse(data.from) > Date.parse(requestedFrom) && (
        <p className="text-sm text-muted-foreground">
          The selected lookback was shortened to match available data.
        </p>
      )}
      {sides.map(({ cohort }) => (
        <TrendCohortCaption key={cohort.key} cohort={cohort} />
      ))}
      {(data.truncated || other?.truncated) && (
        <p role="status" className="text-xs text-muted-foreground">
          Partial result. At least one cohort or query reached its account limit.
        </p>
      )}
      <div className="overflow-x-auto rounded-md border border-border">
        <table className="w-full text-left text-sm tabular-nums">
          <caption className="sr-only">
            {other ? 'Funnel cohort comparison' : 'Funnel conversion by cohort'}
          </caption>
          <thead className="bg-muted/40 text-muted-foreground">
            <tr>
              <th scope="col" className="px-3 py-2 font-medium">
                Step
              </th>
              {sides.map(({ cohort, label }) => (
                <th scope="col" key={cohort.key} className="break-words px-3 py-2 font-medium">
                  {label}
                </th>
              ))}
              {other && (
                <th scope="col" className="px-3 py-2 font-medium">
                  Gap{' '}
                  <span className="sr-only">
                    ({sides[1].label} minus {sides[0].label})
                  </span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {data.steps.map(({ event }, index) => {
              const gap =
                index > 0 && data.steps[index - 1].units && other?.steps[index - 1].units
                  ? difference.format(
                      100 *
                        (other.steps[index].conversion_from_previous -
                          data.steps[index].conversion_from_previous)
                    ) + ' pp'
                  : '—';
              return (
                <tr key={index} className="border-t border-border align-top">
                  <th scope="row" className="px-3 py-2 font-medium">
                    <code className="break-all">{event}</code>
                  </th>
                  {sides.map((side) => {
                    const step = side.steps[index];
                    const previous = side.steps[index - 1];
                    const next = side.steps[index + 1];
                    const missing = next ? step.units - next.units : 0;
                    const volume =
                      count.format(step.units) + (step.units === 1 ? ' account' : ' accounts');
                    return (
                      <td key={side.cohort.key} className="px-3 py-2">
                        <div className="grid gap-1">
                          {drilldown && step.units > 0 ? (
                            <button
                              type="button"
                              className={detailsButton}
                              aria-label={`View accounts in ${side.label} that reached ${event}, step ${index + 1}, ${volume}`}
                              onClick={() => openAccounts(side, index, 'reached')}
                            >
                              {volume}
                            </button>
                          ) : (
                            <span>{volume}</span>
                          )}
                          {previous && (
                            <span className="text-xs text-muted-foreground">
                              {previous.units
                                ? `${percent.format(step.conversion_from_previous)} from prior step`
                                : '—'}
                            </span>
                          )}
                          {previous && (
                            <FunnelStepTiming
                              timing={step.timing}
                              unit={data.unit}
                              slowest={
                                drilldown && step.units > 0
                                  ? {
                                      label: `View slowest accounts in ${side.label} from ${previous.event} to ${event}, step ${index + 1}`,
                                      open: () => openAccounts(side, index, 'reached', 'slowest'),
                                    }
                                  : undefined
                              }
                            />
                          )}
                          {drilldown && next && missing > 0 && (
                            <button
                              type="button"
                              className={`${detailsButton} text-xs`}
                              aria-label={`View accounts in ${side.label} missing ${next.event} after step ${index + 1}, ${count.format(missing)} accounts`}
                              onClick={() => openAccounts(side, index, 'missing_next')}
                            >
                              {count.format(missing)} missing next step
                            </button>
                          )}
                        </div>
                      </td>
                    );
                  })}
                  {other && <td className="whitespace-nowrap px-3 py-2">{gap}</td>}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {drilldown && selection && (
        <FunnelAccountDrawer
          scope={drilldown.scope}
          request={selection.request}
          event={selection.event}
          cohortName={selection.cohortName}
          expectedCount={selection.total}
          onClose={() => setSelection(undefined)}
        />
      )}
    </div>
  );
}
