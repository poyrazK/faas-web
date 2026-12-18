import { useState } from 'react';
import { Select } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import type { components } from '@/lib/api/schema';
import { priceOptions, priceScenario, type Evidence } from './fallback-scenario';

type Arm = components['schemas']['AITaskFallbackArm'];
const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 6,
});
const money = (n: number) => usd.format(n / 100000);
const share = (n: number, total: number) =>
  total ? n + ' / ' + total + ' (' + ((100 * n) / total).toFixed(1) + '%)' : '—';

function RouteEvidence({
  title,
  arm,
  metrics,
}: {
  title: string;
  arm: Arm;
  metrics: Evidence['report']['control'];
}) {
  const groups = [
    ['Primary only', arm.primary_only],
    ['With fallback', arm.with_fallback],
    ['Unverified', arm.unverified],
  ] as const;
  return (
    <div className="min-w-0 space-y-2 tabular-nums">
      <h4 className="font-medium">{title}</h4>
      <dl className="space-y-1">
        {[
          ['Tasks with fallback', share(arm.with_fallback.tasks, metrics.tasks)],
          ['Quality passes with fallback', share(arm.with_fallback.passed, metrics.quality_passed)],
          ['Calls with fallback', share(arm.fallback_calls, arm.logical_calls)],
          ['Backup charges', money(arm.backup_millicents)],
        ].map(([label, value]) => (
          <div key={label} className="flex flex-wrap justify-between gap-x-2">
            <dt className="text-muted-foreground">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <div className="overflow-x-auto">
        <table aria-label={title + ' routing and outcomes'} className="w-full text-left">
          <thead>
            <tr>
              {['Route', 'Tasks', 'Passed', 'Unreported', 'Task spend'].map((label) => (
                <th
                  key={label}
                  scope="col"
                  className="py-1 pr-3 font-medium last:pr-0 last:text-right"
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {groups.map(([name, group]) => (
              <tr key={name} className="border-t">
                <th className="py-1.5 pr-3 font-normal" scope="row">
                  {name}
                </th>
                <td>{group.tasks}</td>
                <td>{group.passed}</td>
                <td>{group.unreported}</td>
                <td className="text-right">{money(group.recorded_millicents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {arm.incomplete_settlements > 0 && (
        <p role="status">
          Tasks with incomplete charges · {arm.incomplete_settlements}. Spend may be partial.
        </p>
      )}
      <details>
        <summary className="cursor-pointer">
          {metrics.provider_attempts} provider attempts ·{' '}
          {arm.primary_cache_hits + arm.backup_cache_hits} cache hits
        </summary>
        <p>
          Primary · {arm.primary_retries} retries · {arm.primary_cache_hits} cache hits
        </p>
        <p>
          Backup · {arm.backup_retries} retries · {arm.backup_cache_hits} cache hits
        </p>
      </details>
    </div>
  );
}

function PriceScenario({ review }: { review: Evidence }) {
  const [key, select] = useState('');
  const [change, setChange] = useState('25');
  const choices = priceOptions(review);
  if (typeof choices === 'string') return <p className="text-muted-foreground">{choices}</p>;
  const { options, preferred } = choices;
  const chosen = options.find((o) => o.key === (key || preferred)) ?? options[0];
  const scenario = priceScenario(review.report, chosen, change);
  return (
    <div className="space-y-2 border-t pt-3">
      <h4 className="font-medium">Price scenario</h4>
      <p className="text-muted-foreground">
        Apply a hypothetical price change wherever this model and integration appear on either
        route. Volume, token mix and outcomes stay fixed.
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-0 flex-1 basis-72 flex-col gap-1 font-medium">
          Integration and model
          <Select value={chosen.key} onChange={(e) => select(e.target.value)}>
            {options.map((o) => (
              <option key={o.key} value={o.key}>
                {o.model} · {o.integration}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1 font-medium">
          Price change (%)
          <Input
            type="number"
            min="-100"
            step="0.01"
            value={change}
            onChange={(e) => setChange(e.target.value)}
            aria-invalid={!scenario}
          />
        </label>
      </div>
      <p className="text-muted-foreground">
        Recorded spend for this model and integration · Control {money(chosen.control)} · Candidate{' '}
        {money(chosen.candidate)}
      </p>
      {!scenario ? (
        <p role="alert">Enter a change of −100% or more with up to two decimal places.</p>
      ) : (
        <div className="space-y-2 tabular-nums" aria-live="polite">
          <div className="overflow-x-auto">
            <table aria-label="Estimated cost per quality pass" className="w-full text-left">
              <thead>
                <tr>
                  {['Price', 'Control / pass', 'Candidate / pass', 'Savings / pass'].map(
                    (label) => (
                      <th
                        className="py-1 pr-3 font-medium last:pr-0 last:text-right"
                        scope="col"
                        key={label}
                      >
                        {label}
                      </th>
                    )
                  )}
                </tr>
              </thead>
              <tbody>
                {(
                  [
                    ['Recorded', scenario.current],
                    ['Scenario', scenario.revised],
                  ] as const
                ).map(([name, row]) => (
                  <tr key={name} className="border-t">
                    <th scope="row" className="py-1.5 pr-3 font-normal">
                      {name}
                    </th>
                    <td>{money(row.control)}</td>
                    <td>{money(row.candidate)}</td>
                    <td className="text-right">
                      {money(row.savings)}
                      {row.percent !== null && ' (' + row.percent.toFixed(2) + '%)'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            {scenario.breakEven === 'always'
              ? 'Both routes cost the same per pass at every price.'
              : scenario.breakEven === 'never'
                ? 'The routes never break even at a price of zero or above.'
                : 'Break-even price change · ' +
                  (scenario.breakEven > 0 ? '+' : '') +
                  scenario.breakEven.toFixed(2) +
                  '%'}
          </p>
        </div>
      )}
    </div>
  );
}

export function FallbackAnalysis({ review }: { review: Evidence }) {
  const data = review.fallback_analysis;
  if (!data) return null;
  return (
    <section className="space-y-4 rounded-lg border p-4 text-sm" aria-label="Fallback analysis">
      <div>
        <h3 className="font-medium">Fallback use by task</h3>
        <p className="text-muted-foreground">
          Each task counts once. A backup response can come from cache. A pass with fallback doesn’t
          tell us whether the primary alone would have passed.
        </p>
      </div>
      <div className="grid gap-5 [grid-template-columns:repeat(auto-fit,minmax(min(100%,26rem),1fr))]">
        <RouteEvidence title="Control" arm={data.control} metrics={review.report.control} />
        <RouteEvidence title="Candidate" arm={data.candidate} metrics={review.report.candidate} />
      </div>
      <p className="text-muted-foreground">
        Task spend includes all recorded charges, including failed work. Backup charges cover later
        targets only. Unverified tasks lack enough evidence to confirm primary-only routing. This
        analysis has no effect on promotion.
      </p>
      <PriceScenario review={review} />
    </section>
  );
}
