import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { ErrorState, LoadingState } from '@/components/dashboard/primitives';
import { Button } from '@/components/ui/button';
import {
  useSavedRetentionAlert,
  type DashboardRetentionFollowUp,
  type Scope,
} from '@/lib/api/product-analytics';
import { FollowUpComparisonResults } from './retention-follow-up';

export function DashboardRetentionFollowUpCard({
  scope,
  comparison,
  actions,
}: {
  scope: Scope;
  comparison: DashboardRetentionFollowUp;
  actions: (name: string) => ReactNode;
}) {
  const { report_key, alert_id, cohort_id, baseline_cohort_id } = comparison;
  const query = useSavedRetentionAlert(scope, report_key, alert_id);
  const current = query.data?.follow_ups?.find((followUp) => followUp.cohort_id === cohort_id);
  const earlier = current?.earlier_follow_ups?.find(
    (item) => item.cohort_id === baseline_cohort_id
  );
  const title = 'Retention follow-up comparison';
  return (
    <>
      <header className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="min-w-0 break-words font-semibold">{title}</h3>
        {current?.result && earlier && (
          <Button variant="outline" size="sm" asChild>
            <Link
              to="/dashboard/projects/$projectSlug"
              params={{ projectSlug: scope.slug }}
              search={{
                tab: 'analytics',
                analyticsView: 'retention',
                report: report_key,
                retentionAlert: alert_id,
                retentionFollowUp: { cohort_id, baseline_cohort_id },
                env: scope.environment === 'production' ? undefined : scope.environment,
                analyticsOrg: scope.organization,
                analyticsAccount: scope.organization ? undefined : scope.accountId,
              }}
            >
              Open saved comparison
            </Link>
          </Button>
        )}
      </header>
      {query.isPending ? (
        <LoadingState message="Loading saved follow-up comparison…" />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : current?.result && earlier ? (
        <FollowUpComparisonResults
          currentName={current.name}
          current={current.result}
          earlierName={earlier.name}
          earlier={earlier.result}
        />
      ) : (
        <p className="text-sm text-muted-foreground">
          This saved follow-up comparison is unavailable.
        </p>
      )}
      {actions(current && earlier ? `${current.name} vs ${earlier.name}` : title)}
    </>
  );
}
