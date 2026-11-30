import { useState } from 'react';
import { useReleaseEfficiency } from '@/lib/api/release-analytics';
import type { components } from '@/lib/api/schema';
import { utcLabel } from '../analytics-data';
import { PlanGated } from '../plan-gated';
import { InlinePhase, queryPhase } from '../primitives';

type Comparison = components['schemas']['ReleaseEfficiencyResponse'];
type Window = components['schemas']['ReleaseEfficiencyWindow'];
type Measurements = components['schemas']['ReleaseEfficiencyMeasurements'];

const unavailable: Record<Exclude<Comparison['status'], 'available'>, string> = {
  sole_production_required: 'This comparison requires a release serving all production traffic.',
  rollout_window_unavailable: 'The rollout history does not establish two comparable windows.',
  no_previous_release: 'There is no completed production release before this rollout.',
  outside_retention: 'The earlier request telemetry has expired.',
  settling: 'Waiting for the first 15 full minutes after promotion to settle.',
  incomplete_telemetry: 'One or both windows have incomplete request telemetry.',
  sample_limited: 'One or both windows exceeded the request or route read limit.',
  mixed_traffic: 'Another production release served requests in one of these windows.',
  insufficient_traffic: 'One or both windows had too few successful requests.',
  traffic_changed: 'Request volume or the mix of routes changed too much between windows.',
  mixed_workload: 'Background invocations also ran in one of these windows.',
  metering_incomplete: 'Complete compute metering could not be verified for both releases.',
};

const decimal = new Intl.NumberFormat(undefined, { maximumSignificantDigits: 4 });
const delta = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 1,
  signDisplay: 'exceptZero',
});
const integer = new Intl.NumberFormat();

const measurements: { label: string; value: (m: Measurements) => string }[] = [
  {
    label: 'Compute GB-seconds / 1,000 successes',
    value: (m) => decimal.format(m.compute_gb_seconds_per_1000_successes),
  },
  {
    label: 'Wake-ups / 1,000 requests',
    value: (m) =>
      m.wakes_per_1000_requests == null ? '—' : decimal.format(m.wakes_per_1000_requests),
  },
  { label: 'p95 latency', value: (m) => `${integer.format(m.p95_ms)} ms` },
  { label: '5xx rate', value: (m) => `${decimal.format(m.server_error_rate_percent)}%` },
];

export function ReleaseEfficiency({ slug, deployment }: { slug: string; deployment: string }) {
  const [open, setOpen] = useState(false);
  return (
    <details
      className="border-t border-border pt-3"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="cursor-pointer text-sm font-medium">
        Compare with previous release
      </summary>
      {open && <EfficiencyComparison key={deployment} slug={slug} deployment={deployment} />}
    </details>
  );
}

function EfficiencyComparison({ slug, deployment }: { slug: string; deployment: string }) {
  const query = useReleaseEfficiency(slug, deployment);
  const phase = queryPhase({ error: query.error, loading: query.isPending });
  const data = query.data;
  const before = data?.baseline?.measurements;
  const after = data?.current?.measurements;
  return (
    <div className="space-y-3 pt-3">
      <PlanGated error={query.error} feature="Release efficiency">
        {phase !== 'ready' || !data ? (
          <InlinePhase
            phase={phase}
            error={query.error}
            loadingMessage="Reading release efficiency…"
            onRetry={() => void query.refetch()}
          />
        ) : data.status !== 'available' ? (
          <p className="text-sm text-muted-foreground">
            {unavailable[data.status]}
            {data.status === 'insufficient_traffic' &&
              ` Each window needs ${integer.format(data.minimum_successes)} successful requests.`}
          </p>
        ) : before && after ? (
          <>
            {data.compute_change_percent != null && (
              <p className="text-sm font-medium tabular-nums">
                {delta.format(data.compute_change_percent)}% compute per 1,000 successful requests
              </p>
            )}
            <div className="overflow-x-auto">
              <table
                className="w-full min-w-[24rem] text-left text-xs tabular-nums"
                aria-label="Release efficiency"
              >
                <thead className="text-muted-foreground">
                  <tr>
                    <th scope="col" className="py-2">
                      Metric
                    </th>
                    <th scope="col" className="text-right">
                      Previous
                    </th>
                    <th scope="col" className="text-right">
                      Current
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {measurements.map(({ label, value }) => (
                    <tr key={label} className="border-t border-border">
                      <th scope="row" className="py-2 pr-2 font-medium">
                        {label}
                      </th>
                      <td className="text-right">{value(before)}</td>
                      <td className="text-right">{value(after)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-muted-foreground">
              Compute covers metered runtime. Successful requests are 2xx origin responses.
              {(before.wakes_per_1000_requests == null || after.wakes_per_1000_requests == null) &&
                ' Wake-ups are unavailable where request execution labels are incomplete.'}
            </p>
          </>
        ) : null}
        {phase === 'ready' && data?.baseline && data.current && (
          <div className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
            <WindowSummary label="Previous" window={data.baseline} />
            <WindowSummary label="Current" window={data.current} />
          </div>
        )}
      </PlanGated>
    </div>
  );
}

function WindowSummary({ label, window }: { label: string; window: Window }) {
  return (
    <p>
      <span className="font-medium text-foreground">{label}</span>
      {window.deployment_id && (
        <span title={window.deployment_id}> · {window.deployment_id.slice(0, 8)}</span>
      )}
      <span className="block">
        {utcLabel(window.from)} – {utcLabel(window.until)} UTC
      </span>
      {window.requests > 0 && (
        <span className="block">
          {integer.format(window.successful_requests)} / {integer.format(window.requests)}{' '}
          successful
        </span>
      )}
    </p>
  );
}
