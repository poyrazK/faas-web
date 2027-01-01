import { Link } from '@tanstack/react-router';
import { ErrorState, LoadingState } from '@/components/dashboard/primitives';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { errorMessage } from '@/lib/api/errors';
import {
  useFunnelAlertReleaseComparison,
  useSaveFunnelReleaseComparison,
  type FunnelAlertSnapshot,
  type FunnelPeriodComparison,
  type FunnelQuery,
  type FunnelReleaseComparisonEvidence,
  type ReleaseActivation,
  type Scope,
} from '@/lib/api/product-analytics';
import { shortId } from './environment-words';
import { FunnelPeriodResults } from './funnel-period-results';
import { releaseKind } from './trend-release-comparison';

const date = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});
const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 2 });
const points = new Intl.NumberFormat(undefined, {
  signDisplay: 'exceptZero',
  maximumFractionDigits: 2,
});

function largestStepChange(data: FunnelPeriodComparison) {
  let result: { from: string; to: string; change: number } | undefined;
  for (let i = 1; i < data.current.steps.length; i++) {
    const after = data.current.steps[i];
    const before = data.previous.steps[i];
    if (!data.current.steps[i - 1].units || !data.previous.steps[i - 1].units) continue;
    const change = after.conversion_from_previous - before.conversion_from_previous;
    if (Math.abs(change) > Math.abs(result?.change ?? 0)) {
      result = { from: data.current.steps[i - 1].event, to: after.event, change };
    }
  }
  return result;
}

export function FunnelAlertReleaseComparison({
  scope,
  report,
  alert,
  activation,
  onClose,
}: {
  scope: Scope;
  report: string;
  alert: FunnelAlertSnapshot;
  activation: ReleaseActivation;
  onClose: () => void;
}) {
  const result = useFunnelAlertReleaseComparison(scope, report, alert.id, activation.id);
  const save = useSaveFunnelReleaseComparison(scope, report, activation.id, alert.id);
  const evidence = save.data?.release_comparison ?? result.data;
  const token = result.data?.save_token;
  return (
    <Modal
      open
      placement="right"
      width="max-w-5xl"
      title="Funnel before and after release"
      description={alert.report_name}
      onClose={onClose}
      footer={
        token || save.data ? (
          <FunnelReleaseReviewAction
            scope={scope}
            reviewId={save.data?.id}
            saving={save.isPending}
            onSave={() => token && save.mutate(token)}
          />
        ) : undefined
      }
    >
      {result.isPending && <LoadingState message="Comparing funnel entry periods…" />}
      {result.isError && <ErrorState error={result.error} onRetry={() => void result.refetch()} />}
      {save.isError && (
        <p role="alert" className="mb-3 text-sm text-status-critical">
          {errorMessage(save.error)}
        </p>
      )}
      {evidence && (
        <FunnelReleaseComparisonResults scope={scope} funnel={alert.funnel} evidence={evidence} />
      )}
    </Modal>
  );
}

export function FunnelReleaseReviewAction({
  scope,
  reviewId,
  saving,
  onSave,
}: {
  scope: Scope;
  reviewId?: string;
  saving: boolean;
  onSave: () => void;
}) {
  if (!reviewId) {
    return (
      <Button busy={saving} onClick={onSave}>
        Save comparison
      </Button>
    );
  }
  return (
    <Button asChild>
      <Link
        to="/dashboard/projects/$projectSlug"
        params={{ projectSlug: scope.slug }}
        search={{
          tab: 'analytics',
          analyticsView: 'release-reviews',
          report: reviewId,
          env: scope.environment === 'production' ? undefined : scope.environment,
          analyticsOrg: scope.organization,
          analyticsAccount: scope.organization ? undefined : scope.accountId,
        }}
      >
        Open saved review
      </Link>
    </Button>
  );
}

export function FunnelReleaseComparisonResults({
  scope,
  funnel,
  evidence,
}: {
  scope: Scope;
  funnel: FunnelQuery;
  evidence: FunnelReleaseComparisonEvidence;
}) {
  const { activation, comparison } = evidence;
  const { previous, current } = comparison;
  const complete =
    previous.steps[0]?.units &&
    current.steps[0]?.units &&
    !previous.truncated &&
    !current.truncated &&
    !previous.cohort?.truncated &&
    !current.cohort?.truncated;
  const beforeRate = previous.steps.at(-1)?.conversion_from_first;
  const afterRate = current.steps.at(-1)?.conversion_from_first;
  const step = complete ? largestStepChange(comparison) : undefined;

  return (
    <div className="grid min-w-0 gap-4">
      <p className="text-sm text-muted-foreground">
        {releaseKind(activation)} · <code>{shortId(activation.release_id)}</code> ·{' '}
        <time dateTime={activation.recorded_at}>
          {date.format(new Date(activation.recorded_at))} UTC
        </time>
      </p>
      <p className="text-sm text-muted-foreground">
        The before-release group had its full conversion window before this release. The
        after-release group is observed through{' '}
        <time dateTime={evidence.observation_until}>
          {date.format(new Date(evidence.observation_until))} UTC
        </time>
        .
      </p>
      {evidence.overlapping_release && (
        <p
          role="status"
          className="rounded-md border border-border px-3 py-2 text-sm text-muted-foreground"
        >
          Another {releaseKind(evidence.overlapping_release).toLowerCase()} overlaps this comparison
          on{' '}
          <time dateTime={evidence.overlapping_release.recorded_at}>
            {date.format(new Date(evidence.overlapping_release.recorded_at))} UTC
          </time>
          .
        </p>
      )}
      {complete && beforeRate !== undefined && afterRate !== undefined ? (
        <div className="grid gap-1 text-sm">
          <p>
            Overall conversion {percent.format(beforeRate)} → {percent.format(afterRate)} ·{' '}
            <strong>{points.format(100 * (afterRate - beforeRate))} pp</strong>
          </p>
          {step && (
            <p>
              Largest step change <code>{step.from}</code> → <code>{step.to}</code> ·{' '}
              <strong>{points.format(100 * step.change)} pp</strong>
            </p>
          )}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Overall change requires complete results and entrants in both periods.
        </p>
      )}
      <FunnelPeriodResults
        scope={scope}
        query={funnel}
        data={comparison}
        showAccounts={false}
        aroundRelease
      />
    </div>
  );
}
