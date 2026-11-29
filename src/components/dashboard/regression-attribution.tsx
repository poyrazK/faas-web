import {
  formatCountRange,
  type RegressionAttribution,
  type RegressionPathImpact,
} from './latency-impact';

export const EXECUTION_PATH_LABELS = {
  warm: 'Warm',
  snapshot_restore: 'Snapshot restore',
  fresh_boot: 'Fresh boot',
  unknown: 'Unknown execution path',
} as const;

const share = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 });

function leadingContribution(paths: RegressionPathImpact[]) {
  const drivers = paths.flatMap((row) => {
    const name = EXECUTION_PATH_LABELS[row.path];
    if (!row.contributions) return [{ name, value: row.excess, attributable: false }];
    return [
      { name: `${name} traffic mix`, value: row.contributions.trafficMix, attributable: true },
      { name: `${name} breach rate`, value: row.contributions.breachRate, attributable: true },
    ];
  });
  return drivers.find(
    (driver) =>
      driver.attributable &&
      driver.value.min > 0 &&
      drivers.every((other) => other === driver || driver.value.min > other.value.max)
  );
}

export function RegressionAttributionPanel({
  impact,
  pending,
  unavailable = 'Attribution needs complete timing samples that match both saved windows.',
}: {
  impact: RegressionAttribution | null;
  pending: boolean;
  unavailable?: string;
}) {
  const leading = impact && impact.change.min > 0 ? leadingContribution(impact.paths) : undefined;
  return (
    <section aria-label="What changed?" className="space-y-2 border-t border-border pt-4">
      <h3 className="text-sm font-semibold">What changed?</h3>
      {impact ? (
        <>
          <p className="text-xs text-muted-foreground">
            Estimated change at the affected window’s traffic volume{' '}
            <strong className="font-medium text-foreground">
              {formatCountRange(impact.change, true)}
            </strong>{' '}
            over-budget requests.
          </p>
          {leading && (
            <p className="text-xs">
              {leading.name} contributed the largest estimated increase,{' '}
              {formatCountRange(leading.value)} over-budget requests.
            </p>
          )}
          <div className="overflow-x-auto">
            <table
              aria-label="Estimated excess by execution path"
              className="w-full whitespace-nowrap text-left text-xs tabular-nums"
            >
              <thead className="text-muted-foreground">
                <tr>
                  <th scope="col" className="py-2 pr-4 font-medium">
                    Execution path
                  </th>
                  <th scope="col" className="pr-4 font-medium">
                    Baseline → affected share
                  </th>
                  <th scope="col" className="pr-4 text-right font-medium">
                    Excess
                  </th>
                  <th scope="col" className="pr-4 text-right font-medium">
                    Traffic mix
                  </th>
                  <th scope="col" className="text-right font-medium">
                    Breach-rate change
                  </th>
                </tr>
              </thead>
              <tbody>
                {impact.paths.map((row) => (
                  <tr key={row.path} className="border-t border-border">
                    <th scope="row" className="py-2 pr-4 font-medium">
                      {EXECUTION_PATH_LABELS[row.path]}
                    </th>
                    <td className="pr-4">
                      {share.format(row.baselineShare)} → {share.format(row.currentShare)}
                    </td>
                    <td className="pr-4 text-right">{formatCountRange(row.excess, true)}</td>
                    {row.contributions ? (
                      <>
                        <td className="pr-4 text-right">
                          {formatCountRange(row.contributions.trafficMix, true)}
                        </td>
                        <td className="text-right">
                          {formatCountRange(row.contributions.breachRate, true)}
                        </td>
                      </>
                    ) : (
                      <td colSpan={2} className="text-right text-muted-foreground">
                        {row.path === 'unknown' ? 'Unattributed' : 'No baseline for this path'}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground">
            Traffic mix holds each path’s baseline breach rate fixed. Breach-rate change uses the
            affected window’s request count for each path.
          </p>
        </>
      ) : (
        <p role="status" className="text-xs text-muted-foreground">
          {pending ? 'Loading both release windows…' : unavailable}
        </p>
      )}
    </section>
  );
}
