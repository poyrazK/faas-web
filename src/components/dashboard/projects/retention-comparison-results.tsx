import { useState } from 'react';
import type { RetentionComparisonResult, RetentionQuery, Scope } from '@/lib/api/product-analytics';
import { RetentionAccountDrawer } from './retention-accounts';
import { liveCohortName, TrendCohortCaption } from './trend-cohort-caption';

const count = new Intl.NumberFormat();
const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 });
const points = new Intl.NumberFormat(undefined, {
  signDisplay: 'exceptZero',
  maximumFractionDigits: 1,
});
const utcDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });

type Group = 'primary' | 'baseline';
type Row = RetentionComparisonResult[Group];

export function RetentionComparisonResults({
  comparison,
  requestedFrom,
  groups,
  drilldown,
}: {
  comparison: RetentionComparisonResult;
  requestedFrom?: string;
  groups?: { primaryName: string; baselineName: string; baselineCohortId: string };
  drilldown?: { scope: Scope; query: RetentionQuery };
}) {
  const [cell, setCell] = useState<{ group: Group; index: number } | null>(null);
  const { from, until, as_of: asOf, primary, baseline, truncated } = comparison;
  const interval = comparison.period === 'week' ? 'Week' : 'Day';
  const liveCohorts = { primary: comparison.primary_cohort, baseline: comparison.baseline_cohort };
  const names = {
    primary: liveCohorts.primary
      ? liveCohortName(liveCohorts.primary.key)
      : (groups?.primaryName ?? 'Primary cohort'),
    baseline: liveCohorts.baseline
      ? liveCohortName(liveCohorts.baseline.key)
      : (groups?.baselineName ?? 'Comparison cohort'),
  };
  if (liveCohorts.primary && liveCohorts.baseline && names.primary === names.baseline) {
    names.primary = liveCohorts.primary.key;
    names.baseline = liveCohorts.baseline.key;
  }
  const selected = cell && comparison[cell.group];
  const selectedCohort = cell ? liveCohorts[cell.group] : undefined;

  return (
    <div className="flex min-w-0 flex-col gap-3" aria-live="polite">
      {requestedFrom && (
        <p className="text-xs text-muted-foreground">
          {utcDate.format(new Date(from))} – {utcDate.format(new Date(until))} UTC
        </p>
      )}
      {requestedFrom && Date.parse(from) > Date.parse(requestedFrom) + 1000 && (
        <p className="text-sm text-muted-foreground">
          Lookback shortened to match available event history for both groups.
        </p>
      )}
      {liveCohorts.primary && <TrendCohortCaption cohort={liveCohorts.primary} />}
      {liveCohorts.baseline && <TrendCohortCaption cohort={liveCohorts.baseline} />}
      {truncated && (
        <p role="status" className="text-sm text-muted-foreground">
          {liveCohorts.primary?.truncated || liveCohorts.baseline?.truncated
            ? 'A cohort reached its membership limit. The gap is unavailable for partial results.'
            : 'Partial results. Select a shorter lookback to calculate the gap.'}
        </p>
      )}
      <div
        role="region"
        aria-label="Account cohort comparison results"
        tabIndex={0}
        className="overflow-auto"
      >
        <table className="w-full text-left text-sm tabular-nums">
          <caption className="pb-2 text-left font-medium">
            Account cohort retention comparison
          </caption>
          <thead>
            <tr className="border-b border-border text-muted-foreground">
              <th scope="col" className="py-2 pr-3">
                Period
              </th>
              <th scope="col" className="min-w-28 break-words px-2 py-2 text-center">
                {names.primary}
              </th>
              <th scope="col" className="min-w-28 break-words px-2 py-2 text-center">
                {names.baseline}
              </th>
              <th scope="col" className="whitespace-nowrap px-2 py-2 text-right">
                Gap
              </th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: comparison.periods }, (_, index) => {
              const period = `${interval} ${index + 1}`;
              const primaryRate = primary.rates[index];
              const baselineRate = baseline.rates[index];
              const gap =
                !truncated && primaryRate !== undefined && baselineRate !== undefined
                  ? points.format((primaryRate - baselineRate) * 100)
                  : null;
              return (
                <tr key={index} className="border-b border-border">
                  <th scope="row" className="whitespace-nowrap py-2 pr-3 font-medium">
                    {period}
                  </th>
                  {(['primary', 'baseline'] as const).map((group) => (
                    <ComparisonCell
                      key={group}
                      row={comparison[group]}
                      index={index}
                      label={`View accounts for ${names[group]}, ${period.toLowerCase()}`}
                      onOpen={drilldown ? () => setCell({ group, index }) : undefined}
                    />
                  ))}
                  <td className="whitespace-nowrap px-2 py-2 text-right font-medium">
                    {gap === null ? <span aria-label="Gap unavailable">—</span> : `${gap} pp`}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">
        Gap is the first group’s return rate minus the second group’s, in percentage points.
      </p>
      {drilldown && cell && selected && (
        <RetentionAccountDrawer
          scope={drilldown.scope}
          title={`${names[cell.group]} · ${interval} ${cell.index + 1}`}
          eligible={selected.eligible[cell.index]}
          returned={selected.returned[cell.index]}
          request={{
            retention: {
              ...drilldown.query,
              cohort_id:
                cell.group === 'primary' ? drilldown.query.cohort_id : groups?.baselineCohortId,
              ...(selectedCohort
                ? { cohort: selectedCohort.key, comparison_cohort: undefined }
                : {}),
              from,
              until,
            },
            period: cell.index + 1,
            as_of: asOf,
            ...(selectedCohort ? { cohort_refreshed_at: selectedCohort.refreshed_at } : {}),
          }}
          onClose={() => setCell(null)}
        />
      )}
    </div>
  );
}

function ComparisonCell({
  row,
  index,
  label,
  onOpen,
}: {
  row: Row;
  index: number;
  label: string;
  onOpen?: () => void;
}) {
  const eligible = row.eligible[index] ?? 0;
  const rate = row.rates[index];
  if (eligible === 0 || rate === undefined) {
    return (
      <td className="px-1 py-1 text-center text-xs text-muted-foreground">
        {row.units ? 'Pending' : 'No entries'}
      </td>
    );
  }
  const value = (
    <>
      <span className="font-medium">{percent.format(rate)}</span>
      <span className="text-xs text-muted-foreground">
        {count.format(row.returned[index])} of {count.format(eligible)}
      </span>
    </>
  );
  return (
    <td className="px-1 py-1 text-center">
      {onOpen ? (
        <button
          type="button"
          className="flex w-full flex-col items-center rounded-md px-1 py-1 hover:bg-muted focus-visible:outline-2 focus-visible:outline-brand"
          aria-label={label}
          aria-description={`${percent.format(rate)} returned, ${count.format(row.returned[index])} of ${count.format(eligible)} eligible accounts`}
          onClick={onOpen}
        >
          {value}
        </button>
      ) : (
        <div className="flex flex-col items-center px-1 py-1">{value}</div>
      )}
    </td>
  );
}
