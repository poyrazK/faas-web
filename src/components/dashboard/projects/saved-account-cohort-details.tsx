import { Link } from '@tanstack/react-router';
import type { SavedAccountCohort, Scope } from '@/lib/api/product-analytics';
import { shortId } from './environment-words';
import { funnelSegmentLabel } from './funnel-period-segments';
import { RetentionFollowUpStatus } from './retention-follow-up';

const count = new Intl.NumberFormat();
const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const utcDate = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});

export function dropOffPathLabel(event: string) {
  return event === '' ? 'No further events recorded' : event === '(other)' ? 'Other events' : event;
}

export function SavedAccountCohortDetails({
  cohort,
  scope,
}: {
  cohort: SavedAccountCohort;
  scope?: Scope;
}) {
  const { source } = cohort;
  const followUp = source.retention_follow_up;
  if (followUp) {
    const segment =
      followUp.segment_kind === 'other'
        ? 'Other values'
        : followUp.segment_kind === 'missing'
          ? 'No property value'
          : followUp.segment_value || 'Empty value';
    return (
      <div className="grid gap-1 break-words text-xs text-muted-foreground">
        <p>
          {count.format(cohort.accounts)} missed {cohort.accounts === 1 ? 'account' : 'accounts'} ·{' '}
          <code>{followUp.segment_property}</code> · {segment}
        </p>
        <p>
          Tracking <code>{followUp.return_step.event}</code> for {followUp.follow_up_days} days
          after the alert.
        </p>
        {followUp.notify_if_target_missed && <p>Missed-target notifications enabled.</p>}
        {scope && (
          <>
            <RetentionFollowUpStatus scope={scope} cohortId={cohort.id} />
            <Link
              className="w-fit text-brand hover:underline"
              to="/dashboard/projects/$projectSlug"
              params={{ projectSlug: scope.slug }}
              search={{
                tab: 'analytics',
                analyticsView: 'retention',
                report: followUp.report_key,
                retentionAlert: followUp.alert_id,
                env: scope.environment === 'production' ? undefined : scope.environment,
                analyticsOrg: scope.organization,
                analyticsAccount: scope.organization ? undefined : scope.accountId,
              }}
            >
              Open source retention alert
            </Link>
          </>
        )}
      </div>
    );
  }
  const steps = source.funnel.steps;
  const fix = source.fix_validation;
  const { from, until } = source.funnel;
  return (
    <div className="flex flex-col gap-1 break-words text-xs text-muted-foreground">
      <p>
        {count.format(cohort.accounts)} {cohort.accounts === 1 ? 'account' : 'accounts'} captured on{' '}
        <time dateTime={cohort.captured_at}>{date.format(new Date(cohort.captured_at))}</time>
      </p>
      <p>
        {source.funnel_name ? `Funnel “${source.funnel_name}”` : 'Funnel'}{' '}
        <code>{steps.map((step) => step.event).join(' → ')}</code>
      </p>
      <p>
        Dropped off after <code>{steps[source.step - 1]?.event}</code> ·{' '}
        <code>{dropOffPathLabel(source.event ?? '')}</code>
      </p>
      {fix && (
        <>
          <p>
            {fix.release_id ? 'Fix release' : 'Fix activation'}{' '}
            <code title={fix.release_id ?? fix.activation_id}>
              {shortId(fix.release_id ?? fix.activation_id)}
            </code>{' '}
            · <code>{fix.segment.property}</code> · {funnelSegmentLabel(fix.segment)}
          </p>
          {from && until && (
            <p>
              Post-fix entry window <time dateTime={from}>{utcDate.format(new Date(from))}</time> –{' '}
              <time dateTime={until}>{utcDate.format(new Date(until))}</time> UTC
            </p>
          )}
          {scope && (
            <Link
              className="w-fit text-brand hover:underline"
              to="/dashboard/projects/$projectSlug"
              params={{ projectSlug: scope.slug }}
              search={{
                tab: 'analytics',
                analyticsView: 'release-reviews',
                report: fix.review_id,
                releaseRecovery: fix.recovery_id,
                env: scope.environment === 'production' ? undefined : scope.environment,
                analyticsOrg: scope.organization,
                analyticsAccount: scope.organization ? undefined : scope.accountId,
              }}
            >
              Open source recovery report
            </Link>
          )}
        </>
      )}
    </div>
  );
}
