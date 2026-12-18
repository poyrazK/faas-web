import { useState } from 'react';
import { errorMessage } from '@/lib/api/errors';
import type {
  FunnelAccountsRequest,
  FunnelQuery,
  FunnelResult,
  RequestHealth,
  Scope,
} from '@/lib/api/product-analytics';
import { FunnelAccountDrawer } from './funnel-accounts';
import { FunnelDropOffDrawer } from './funnel-drop-off';
import { FunnelStepTiming } from './funnel-step-timing';
import { flagPrefix } from './product-report-controls';

const count = new Intl.NumberFormat();
const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 });
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const stamp = (value: string) => dateFormat.format(new Date(value));

export function FunnelResults({
  scope,
  funnel,
  data,
  funnelName,
  health,
  healthError,
  requestedFrom,
}: {
  scope: Scope;
  funnel: FunnelQuery;
  data: FunnelResult;
  funnelName?: string;
  health?: RequestHealth;
  healthError?: unknown;
  requestedFrom: string;
}) {
  const [selection, setSelection] = useState<
    | (Pick<FunnelAccountsRequest, 'step' | 'outcome' | 'sort'> & { event: string; total: number })
    | { outcome: 'drop_off'; step: number; event: string; nextStep: string }
    | null
  >(null);
  const drillable = data.unit === 'customer';
  const unit = data.unit === 'subject' ? 'Users' : 'Customers';
  const noEntries = !data.steps[0]?.units;
  // Each query caps its own breakdown, so the overflow buckets cover different variants.
  const healthByVariant = new Map(
    health?.variants
      .filter(({ value }) => value !== '(other)')
      .map((variant) => [variant.value, variant])
  );
  const variants = new Set([
    ...(data.breakdowns?.map(({ value }) => value) ?? []),
    ...healthByVariant.keys(),
  ]);
  return (
    <div className="flex flex-col gap-3 border-t border-border pt-4" aria-live="polite">
      <p className="text-xs text-muted-foreground">
        {stamp(data.from)} – {stamp(data.until)}
      </p>
      {Date.parse(data.from) > Date.parse(requestedFrom) && (
        <p className="text-sm text-muted-foreground">
          The selected lookback was shortened to match available data.
        </p>
      )}
      {data.truncated && (
        <p role="status" className="text-sm text-muted-foreground">
          Partial result. Run a shorter lookback for complete counts.
        </p>
      )}
      {noEntries ? (
        <p className="text-sm text-muted-foreground">
          No {unit.toLowerCase()} entered this funnel during the selected period.
        </p>
      ) : (
        <ol className="flex flex-col gap-3">
          {data.steps.map((step, index) => {
            const previous = data.steps[index - 1];
            const following = data.steps[index + 1];
            const missing = following ? step.units - following.units : 0;
            const volume = count.format(step.units) + ' ' + unit.toLowerCase();
            return (
              <li key={index} className="grid gap-1.5 text-sm">
                <div className="flex flex-wrap justify-between gap-2">
                  <code className="break-all">{step.event}</code>
                  <span className="tabular-nums">
                    {drillable && step.units > 0 ? (
                      <button
                        type="button"
                        className="rounded-sm font-medium text-brand underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-brand"
                        aria-label={
                          'View accounts that reached ' + step.event + ', step ' + (index + 1)
                        }
                        onClick={() =>
                          setSelection({
                            step: index + 1,
                            outcome: 'reached',
                            event: step.event,
                            total: step.units,
                          })
                        }
                      >
                        {volume}
                      </button>
                    ) : (
                      volume
                    )}{' '}
                    · {percent.format(step.conversion_from_first)}
                  </span>
                </div>
                <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-brand"
                    style={{ width: 100 * step.conversion_from_first + '%' }}
                  />
                </div>
                {previous && (
                  <FunnelStepTiming
                    timing={step.timing}
                    unit={data.unit}
                    slowest={
                      drillable && step.units > 0
                        ? {
                            label: `View slowest accounts from ${previous.event} to ${step.event}, step ${index + 1}`,
                            open: () =>
                              setSelection({
                                step: index + 1,
                                outcome: 'reached',
                                sort: 'slowest',
                                event: step.event,
                                total: step.units,
                              }),
                          }
                        : undefined
                    }
                  />
                )}
                {drillable && following && step.units > 0 && (
                  <div className="flex flex-wrap gap-x-4 gap-y-1">
                    {missing > 0 && (
                      <button
                        type="button"
                        className="w-fit rounded-sm break-all text-left text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand"
                        aria-label={
                          'View accounts missing ' + following.event + ' after step ' + (index + 1)
                        }
                        onClick={() =>
                          setSelection({
                            step: index + 1,
                            outcome: 'missing_next',
                            event: following.event,
                            total: missing,
                          })
                        }
                      >
                        {count.format(missing)} missing {following.event}
                      </button>
                    )}
                    <button
                      type="button"
                      className="rounded-sm text-xs font-medium text-brand underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-brand"
                      aria-label={`Explore drop-off after ${step.event}, step ${index + 1}`}
                      onClick={() =>
                        setSelection({
                          step: index + 1,
                          outcome: 'drop_off',
                          event: step.event,
                          nextStep: following.event,
                        })
                      }
                    >
                      Explore drop-off
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
      {healthError !== undefined && (
        <p role="alert" className="text-sm text-muted-foreground">
          Request metrics unavailable. {errorMessage(healthError)}
        </p>
      )}
      {variants.size > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="pb-2 text-left font-medium">
              {health ? 'Conversion and request health by variant' : 'Conversion breakdown'}
            </caption>
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th className="py-2 pr-3" scope="col">
                  {data.by?.startsWith(flagPrefix) ? 'Variant' : 'Value'}
                </th>
                <th className="py-2 pr-3" scope="col">
                  {unit} entered
                </th>
                <th className="py-2 pr-3" scope="col">
                  Converted
                </th>
                {health && (
                  <>
                    <th className="py-2 pr-3" scope="col">
                      Requests
                    </th>
                    <th className="py-2 pr-3" scope="col">
                      5xx rate
                    </th>
                    <th className="py-2" scope="col">
                      p95 latency
                    </th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {[...variants].map((value) => {
                const breakdown = data.breakdowns?.find((entry) => entry.value === value);
                const entered = breakdown?.steps[0]?.units ?? 0;
                const last = breakdown?.steps.at(-1);
                const metrics = healthByVariant.get(value);
                return (
                  <tr key={value} className="border-b border-border tabular-nums">
                    <th className="break-all py-2 pr-3 font-medium" scope="row">
                      {value}
                    </th>
                    <td className="py-2 pr-3">{breakdown ? count.format(entered) : '—'}</td>
                    <td className="py-2 pr-3">
                      {entered && last ? (
                        <>
                          {count.format(last.units)} ·{' '}
                          <span className="text-muted-foreground">
                            {percent.format(last.conversion_from_first)}
                          </span>
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                    {health && (
                      <>
                        <td className="py-2 pr-3">
                          {metrics ? count.format(metrics.requests) : '—'}
                        </td>
                        <td className="py-2 pr-3">
                          {metrics ? percent.format(metrics.server_error_rate) : '—'}
                        </td>
                        <td className="py-2">
                          {metrics ? count.format(metrics.p95_ms) + ' ms' : '—'}
                        </td>
                      </>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {selection?.outcome === 'drop_off' ? (
        <FunnelDropOffDrawer
          scope={scope}
          request={{
            funnel: { ...funnel, from: data.from, until: data.until },
            step: selection.step,
          }}
          step={selection.event}
          nextStep={selection.nextStep}
          funnelName={funnelName}
          onClose={() => setSelection(null)}
        />
      ) : (
        selection && (
          <FunnelAccountDrawer
            scope={scope}
            request={{
              funnel: { ...funnel, from: data.from, until: data.until },
              step: selection.step,
              outcome: selection.outcome,
              ...(selection.sort ? { sort: selection.sort } : {}),
            }}
            event={selection.event}
            expectedCount={selection.total}
            onClose={() => setSelection(null)}
          />
        )
      )}
    </div>
  );
}
