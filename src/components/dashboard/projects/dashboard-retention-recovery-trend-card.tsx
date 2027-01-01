import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { ErrorState, LoadingState } from '@/components/dashboard/primitives';
import { Button } from '@/components/ui/button';
import {
  useSavedRetentionAlert,
  type DashboardRetentionRecoveryTrend,
  type Scope,
} from '@/lib/api/product-analytics';
import { FollowUpTarget } from './retention-follow-up-target';
import { RetentionFollowUpTrend, retentionFollowUpTrendPoints } from './retention-follow-up-trend';

const trendLimit = 10;
const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 });
const percentagePoints = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 1,
  signDisplay: 'exceptZero',
});

export function DashboardRetentionRecoveryTrendCard({
  scope,
  trend,
  actions,
}: {
  scope: Scope;
  trend: DashboardRetentionRecoveryTrend;
  actions: (name: string) => ReactNode;
}) {
  const { report_key, alert_id, cohort_id } = trend;
  const query = useSavedRetentionAlert(scope, report_key, alert_id, { watchCloseouts: true });
  const anchor = query.data?.follow_ups?.find((followUp) => followUp.cohort_id === cohort_id);
  const points = anchor ? retentionFollowUpTrendPoints(anchor).slice(-trendLimit) : [];
  const latest = points.at(-1);
  const previous = points.at(-2);
  const title = 'Retention recovery trend';

  return (
    <>
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="grid min-w-0 gap-1">
          <h3 className="break-words font-semibold">{title}</h3>
          {anchor && <p className="break-words text-sm text-muted-foreground">{anchor.name}</p>}
        </div>
        {anchor && (
          <Button variant="outline" size="sm" asChild>
            <Link
              to="/dashboard/projects/$projectSlug"
              params={{ projectSlug: scope.slug }}
              search={{
                tab: 'analytics',
                analyticsView: 'retention',
                report: report_key,
                retentionAlert: alert_id,
                env: scope.environment === 'production' ? undefined : scope.environment,
                analyticsOrg: scope.organization,
                analyticsAccount: scope.organization ? undefined : scope.accountId,
              }}
            >
              Open source alert
            </Link>
          </Button>
        )}
      </header>
      {query.isPending ? (
        <LoadingState message="Loading retention recovery trend…" />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : latest ? (
        <>
          <div role="group" aria-label="Latest closeout" className="grid gap-1 text-sm">
            <p className="text-muted-foreground">Latest return rate</p>
            <p className="text-xl font-semibold tabular-nums">{percent.format(latest.rate)}</p>
            {previous && (
              <p className="text-muted-foreground tabular-nums">
                {percentagePoints.format((latest.rate - previous.rate) * 100)} pp from previous
                closeout
              </p>
            )}
            <FollowUpTarget
              target={latest.result.target_return_rate_bps}
              verdict={latest.result.target_verdict}
              showUnset
            />
          </div>
          <RetentionFollowUpTrend scope={scope} points={points} />
        </>
      ) : (
        <p className="text-sm text-muted-foreground">This saved recovery trend is unavailable.</p>
      )}
      {actions(anchor ? `${title} for ${anchor.name}` : title)}
    </>
  );
}
