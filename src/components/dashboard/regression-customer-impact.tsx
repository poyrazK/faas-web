import { useState } from 'react';
import { useSavedRouteRegression } from '@/lib/api/route-monitor-incidents';
import type { components } from '@/lib/api/schema';
import { formatCountRange } from './latency-impact';
import { utcLabel } from './analytics-data';
import { InlinePhase, queryPhase } from './primitives';

type Summary = components['schemas']['RouteRegressionCustomerSummary'];
type Coverage = components['schemas']['RouteRegressionIdentityCoverage'];
type Sample = components['schemas']['RouteRegressionCustomerSample'];

const count = new Intl.NumberFormat(undefined);
const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 });
const statusLabels = {
  recovered: 'Recovered',
  still_affected: 'Still affected',
  unverified: 'Unverified',
};
const reasonLabels = {
  grouping_changed: 'Customer grouping changed before rollback verification.',
  window_unavailable: 'Customer telemetry could not be reconciled with the rollback window.',
};

function attributed(coverage?: Coverage) {
  return coverage && coverage.requests > 0
    ? percent.format(coverage.attributed_requests / coverage.requests)
    : '—';
}

export function CustomerImpactSummary({ impact }: { impact: Summary }) {
  if (impact.status !== 'available') return <>Customer impact unavailable</>;
  const noun = impact.affected_customers === 1 ? impact.group_by : impact.group_by + 's';
  const opening =
    impact.comparable_customers > 0
      ? count.format(impact.affected_customers) + ' ' + noun + ' regressed'
      : 'Insufficient customer samples to compare';
  return (
    <>
      {opening}
      {impact.recovery && (
        <>
          {' · '}
          {count.format(impact.recovery.still_affected)} still affected
          {impact.recovery.unverified > 0 &&
            ' · ' + count.format(impact.recovery.unverified) + ' unverified'}
        </>
      )}
      {' · '}
      {attributed(impact.affected)} of affected requests attributed
    </>
  );
}

export function RegressionCustomers({
  slug,
  incident,
  impact,
}: {
  slug: string;
  incident: string;
  impact: Summary;
}) {
  const [expanded, setExpanded] = useState(false);
  const recovery = impact.recovery;
  return (
    <section aria-label="Customer impact" className="space-y-2 border-t border-border pt-4">
      <h3 className="text-sm font-semibold">Customer impact</h3>
      <p className="text-xs">
        <CustomerImpactSummary impact={impact} />
      </p>
      {impact.status === 'available' && (
        <p className="text-xs text-muted-foreground">
          {count.format(impact.comparable_customers)} comparable{' '}
          {impact.group_by === 'tenant' ? 'tenants' : 'consumers'}
          {' · '}
          {attributed(impact.baseline)} of baseline requests attributed
        </p>
      )}
      {recovery && (
        <>
          <p className="text-xs text-muted-foreground">
            After rollback · {count.format(recovery.recovered)} recovered ·{' '}
            {count.format(recovery.still_affected)} still affected
            {' · '}
            {count.format(recovery.unverified)} unverified
            {recovery.coverage && ' · ' + attributed(recovery.coverage) + ' of requests attributed'}
          </p>
          {recovery.reason && (
            <p className="text-xs text-muted-foreground">{reasonLabels[recovery.reason]}</p>
          )}
        </>
      )}
      {impact.affected_customers > 0 && (
        <details onToggle={(event) => setExpanded(event.currentTarget.open)}>
          <summary className="w-fit cursor-pointer text-xs font-medium">Customer breakdown</summary>
          {expanded && <CustomerRows slug={slug} incident={incident} />}
        </details>
      )}
    </section>
  );
}

function formatSample(sample?: Sample) {
  return sample
    ? formatCountRange({ min: sample.breach_min, max: sample.breach_max }) +
        ' / ' +
        count.format(sample.requests)
    : '—';
}

function CustomerRows({ slug, incident }: { slug: string; incident: string }) {
  const result = useSavedRouteRegression(slug, incident, true);
  const phase = queryPhase({ error: result.error, loading: result.isPending });
  if (phase !== 'ready') {
    return (
      <InlinePhase
        phase={phase}
        error={result.error}
        loadingMessage="Loading customer breakdown…"
        onRetry={() => void result.refetch()}
      />
    );
  }
  const impact = result.data?.customer_impact;
  if (!impact?.customers?.length) {
    return (
      <p className="text-xs text-muted-foreground">
        No customer details are available for this incident.
      </p>
    );
  }
  return (
    <div className="space-y-1 overflow-x-auto">
      <p className="text-xs text-muted-foreground">Over-budget requests / total requests</p>
      {impact.details_truncated && (
        <p className="text-xs text-muted-foreground">
          Showing the 25 customers with the highest estimated excess breaches.
        </p>
      )}
      <table aria-label="Affected customers" className="min-w-max text-left text-xs tabular-nums">
        <thead>
          <tr className="text-muted-foreground">
            <th scope="col" className="py-2 pr-4">
              {impact.group_by === 'tenant' ? 'Tenant ID' : 'Consumer ID'}
            </th>
            <th scope="col" className="pr-4">
              Baseline
            </th>
            <th scope="col" className="pr-4">
              Affected
            </th>
            {impact.recovery && (
              <th scope="col" className="pr-4">
                After rollback
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {impact.customers.map((customer) => (
            <tr key={customer.customer_id} className="border-t border-border">
              <th scope="row" className="py-2 pr-4 font-mono font-normal">
                {customer.customer_id}
              </th>
              <td className="pr-4">{formatSample(customer.baseline)}</td>
              <td className="pr-4">{formatSample(customer.affected)}</td>
              {impact.recovery && (
                <td className="pr-4">
                  {formatSample(customer.rollback)} ·{' '}
                  {statusLabels[customer.rollback_status ?? 'unverified']}
                  {customer.rollback_until && (
                    <span className="block text-muted-foreground">
                      Through {utcLabel(customer.rollback_until, true)} UTC
                    </span>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
