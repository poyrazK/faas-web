import type { FunnelPeriodSegments } from '@/lib/api/product-analytics';

type Segment = FunnelPeriodSegments['rows'][number];
type Side = 'current' | 'previous';

export type SegmentAccounts = {
  side: Side;
  filter: Segment['filter'];
  label: string;
  count: number;
  converted: boolean;
};

const count = new Intl.NumberFormat();
const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 });
const signedPoints = new Intl.NumberFormat(undefined, {
  signDisplay: 'exceptZero',
  maximumFractionDigits: 2,
});
const textButton =
  'w-fit rounded-sm text-left text-brand underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-brand';

function points(value: number | undefined) {
  return value === undefined ? '—' : `${signedPoints.format(value * 100)} pp`;
}

export function funnelSegmentLabel(filter: Segment['filter']) {
  if (filter.kind === 'missing') return 'Missing property';
  if (filter.kind === 'other') return 'Other values';
  return filter.value === '' ? 'Empty string' : (filter.value ?? '');
}

export function FunnelPeriodSegmentResults({
  segments,
  periodLabels,
  onAccounts,
}: {
  segments: FunnelPeriodSegments;
  periodLabels: Record<Side, string>;
  onAccounts?: (selection: SegmentAccounts) => void;
}) {
  const totals = segments.rows.reduce(
    (sum, row) => ({
      current: sum.current + row.current.entrants,
      previous: sum.previous + row.previous.entrants,
    }),
    { current: 0, previous: 0 }
  );

  function metrics(side: Side, row: Segment, label: string) {
    const { entrants, converted } = row[side];
    const share = totals[side] > 0 ? ` · ${percent.format(entrants / totals[side])} share` : '';
    const entrantsText = `${count.format(entrants)} entrants${share}`;
    const conversionText =
      entrants > 0
        ? `${percent.format(converted / entrants)} · ${count.format(converted)} converted`
        : '—';
    return (
      <div className="grid gap-1 whitespace-nowrap">
        {onAccounts && entrants > 0 ? (
          <button
            type="button"
            className={textButton}
            aria-label={`View ${side} period entrants for ${label}`}
            onClick={() =>
              onAccounts({ side, filter: row.filter, label, count: entrants, converted: false })
            }
          >
            {entrantsText}
          </button>
        ) : (
          <span>{entrantsText}</span>
        )}
        {onAccounts && converted > 0 ? (
          <button
            type="button"
            className={textButton}
            aria-label={`View ${side} period conversions for ${label}`}
            onClick={() =>
              onAccounts({ side, filter: row.filter, label, count: converted, converted: true })
            }
          >
            {conversionText}
          </button>
        ) : (
          <span className="text-muted-foreground">{conversionText}</span>
        )}
      </div>
    );
  }

  return (
    <section className="grid min-w-0 gap-2" aria-label="Funnel segment breakdown">
      <h3 className="text-sm font-semibold">
        Entry segments by <code>{segments.property}</code>
      </h3>
      {segments.rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">No entrants in either period.</p>
      ) : (
        <>
          <p className="text-xs text-muted-foreground">
            {segments.impact
              ? 'The conversion effect comes from rate changes within each segment. The entrant mix effect comes from changes in each segment’s share of entrants.'
              : 'Contribution requires entrants and complete data in both periods.'}
          </p>
          <div className="overflow-auto rounded-md border border-border">
            <table className="w-full text-left text-sm tabular-nums">
              <caption className="sr-only">Funnel segment comparison</caption>
              <thead className="bg-muted/40 text-muted-foreground">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Segment
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    {periodLabels.current}
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    {periodLabels.previous}
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Contribution
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Conversion effect
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Entrant mix effect
                  </th>
                </tr>
              </thead>
              <tbody>
                {segments.rows.map((row) => {
                  const label = funnelSegmentLabel(row.filter);
                  return (
                    <tr
                      key={row.filter.kind + '/' + (row.filter.value ?? '')}
                      className="border-t border-border align-top"
                    >
                      <th scope="row" className="max-w-48 break-all px-3 py-2 font-medium">
                        {label}
                      </th>
                      <td className="px-3 py-2">{metrics('current', row, label)}</td>
                      <td className="px-3 py-2">{metrics('previous', row, label)}</td>
                      <td className="whitespace-nowrap px-3 py-2 font-medium">
                        {points(row.impact?.contribution)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">
                        {points(row.impact?.conversion_rate_effect)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">
                        {points(row.impact?.entrant_mix_effect)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              {segments.impact && (
                <tfoot className="border-t border-border bg-muted/40 font-medium">
                  <tr>
                    <th scope="row" colSpan={3} className="px-3 py-2">
                      Overall change
                    </th>
                    <td className="whitespace-nowrap px-3 py-2">
                      {points(segments.impact.contribution)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2">
                      {points(segments.impact.conversion_rate_effect)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2">
                      {points(segments.impact.entrant_mix_effect)}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </>
      )}
    </section>
  );
}
