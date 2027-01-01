import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { ErrorState, LoadingState } from '@/components/dashboard/primitives';
import { Button } from '@/components/ui/button';
import {
  useFixRetentionSnapshot,
  type DashboardFixRetention,
  type Scope,
} from '@/lib/api/product-analytics';
import { shortId } from './environment-words';
import { FixRetentionTarget } from './fix-retention-target';
import { funnelSegmentLabel } from './funnel-period-segments';

const count = new Intl.NumberFormat();
const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 });
const points = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 1,
  signDisplay: 'exceptZero',
});
const utc = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});

export function DashboardFixRetentionCard({
  scope,
  fix,
  actions,
}: {
  scope: Scope;
  fix: DashboardFixRetention;
  actions: (name: string) => ReactNode;
}) {
  const { review, recovery, activation, segment, follow_up_days: days } = fix;
  const query = useFixRetentionSnapshot(scope, fix, days);
  const result = query.data;
  const name = `${days}-day fix retention`;
  const title = result ? `${funnelSegmentLabel(result.segment)} · ${name}` : name;
  return (
    <>
      <header className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="min-w-0 break-words font-semibold">{title}</h3>
        <Button variant="outline" size="sm" asChild>
          <Link
            to="/dashboard/projects/$projectSlug"
            params={{ projectSlug: scope.slug }}
            search={{
              tab: 'analytics',
              analyticsView: 'retention',
              retentionFix: { review, recovery, activation, segment, savedDays: days },
              env: scope.environment === 'production' ? undefined : scope.environment,
              analyticsOrg: scope.organization,
              analyticsAccount: scope.organization ? undefined : scope.accountId,
            }}
          >
            Open saved comparison
          </Link>
        </Button>
      </header>
      {query.isPending && <LoadingState message="Loading saved fix retention comparison…" />}
      {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
      {result && (
        <>
          <p className="break-words text-xs text-muted-foreground">
            <code>{result.segment.property}</code> ·{' '}
            {result.release_id ? 'Fix release' : 'Fix activation'}{' '}
            <code title={result.release_id ?? activation}>
              {shortId(result.release_id ?? activation)}
            </code>
          </p>
          <dl className="grid grid-cols-2 gap-3 tabular-nums">
            {(['before', 'after'] as const).map((group) => {
              const { rate, returned, eligible } = result[group];
              return (
                <div key={group} className="rounded-lg border border-border p-3">
                  <dt className="text-sm text-muted-foreground">
                    {group === 'before'
                      ? result.full_pre_fix_baseline
                        ? 'Fully pre-fix baseline'
                        : 'Before fix'
                      : 'After fix'}
                  </dt>
                  <dd className="text-lg font-semibold">
                    {rate === undefined ? '—' : percent.format(rate)}
                  </dd>
                  <dd className="text-xs text-muted-foreground">
                    {count.format(returned)} of {count.format(eligible)} eligible accounts
                  </dd>
                </div>
              );
            })}
          </dl>
          {result.target ? (
            <FixRetentionTarget
              target={result.target}
              assessment={result.assessment}
              showObserved
            />
          ) : (
            <p className="text-sm">
              {result.gap_pp === undefined ? (
                'Gap unavailable'
              ) : (
                <>
                  After minus before <strong>{points.format(result.gap_pp)} pp</strong>
                </>
              )}
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            Captured{' '}
            <time dateTime={result.captured_at}>
              {utc.format(new Date(result.captured_at))} UTC
            </time>
          </p>
        </>
      )}
      {actions(title)}
    </>
  );
}
