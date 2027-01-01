import { useState } from 'react';
import { ErrorState, LoadingState } from '@/components/dashboard/primitives';
import { PlanGated } from '@/components/dashboard/plan-gated';
import { Button } from '@/components/ui/button';
import { CopyIconButton } from '@/components/ui/copy-button';
import { Select } from '@/components/ui/field';
import { errorMessage } from '@/lib/api/errors';
import {
  useAnalyticsFlags,
  useAnalyticsFlagVersions,
  useCreateReleaseReview,
  useReleaseReview,
  useReleaseReviews,
  useSavedInsights,
  type ProductReportType,
  type Scope,
} from '@/lib/api/product-analytics';
import { FunnelResults } from './funnel-results';
import { FunnelReleaseComparisonResults } from './funnel-alert-release-comparison';
import { FunnelReleaseMonitoring } from './funnel-release-monitor';
import { InvestigateReleaseDropOff } from './release-funnel-drop-off';
import { ReleaseRecoveryReports } from './release-recovery';
import { shortId } from './environment-words';
import { reportField, reportPanel } from './product-report-controls';
import { RetentionReleaseResults } from './retention-release-results';

const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export function ProductReleaseReviews({
  scope,
  reviewId,
  shareUrl,
  onReview,
  recoveryId,
  onRecovery,
}: {
  scope: Scope;
  reviewId?: string;
  shareUrl?: string;
  onReview: (id?: string) => void;
  recoveryId?: string;
  onRecovery?: (id?: string) => void;
}) {
  const list = useReleaseReviews(scope);
  return (
    <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(280px,0.45fr)]">
      {reviewId ? (
        <ReleaseReviewDetails
          key={reviewId}
          scope={scope}
          reviewId={reviewId}
          shareUrl={shareUrl}
          recoveryId={recoveryId}
          onRecovery={onRecovery}
        />
      ) : (
        <CreateReleaseReview scope={scope} onSaved={onReview} />
      )}
      <section className={reportPanel} aria-label="Recent release reviews">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">Recent release reviews</h2>
          <div className="flex flex-wrap gap-2">
            {scope.environment === 'production' && <FunnelReleaseMonitoring scope={scope} />}
            {reviewId && (
              <Button size="sm" variant="outline" onClick={() => onReview()}>
                New review
              </Button>
            )}
          </div>
        </div>
        {list.isPending && <LoadingState message="Loading release reviews…" />}
        {list.isError && <ErrorState error={list.error} onRetry={() => void list.refetch()} />}
        {list.data?.reviews.length === 0 && (
          <p className="text-sm text-muted-foreground">No release reviews saved yet.</p>
        )}
        {list.data && list.data.reviews.length > 0 && (
          <ul className="max-h-96 divide-y divide-border overflow-auto">
            {list.data.reviews.map((review) => (
              <li key={review.id}>
                <button
                  type="button"
                  aria-current={review.id === reviewId ? 'true' : undefined}
                  onClick={() => onReview(review.id)}
                  className="flex w-full flex-col gap-1 rounded-md px-2 py-3 text-left hover:bg-muted focus-visible:outline-2 focus-visible:outline-brand aria-[current=true]:bg-muted"
                >
                  <span className="break-all text-sm font-medium">{review.report_name}</span>
                  <span className="break-all text-xs text-muted-foreground">
                    {review.kind === 'funnel_release_comparison'
                      ? `Funnel release comparison${review.release_id ? ' · ' + shortId(review.release_id) : ''}`
                      : `${review.kind === 'retention' ? 'Retention' : 'Funnel'} · ${review.flag} · Version ${review.config_version}`}
                  </span>
                  <time dateTime={review.created_at} className="text-xs text-muted-foreground">
                    {date.format(new Date(review.created_at))}
                  </time>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function CreateReleaseReview({ scope, onSaved }: { scope: Scope; onSaved: (id: string) => void }) {
  const [kind, setKind] = useState<ProductReportType>('funnel');
  const [version, setVersion] = useState<number>();
  const flags = useAnalyticsFlags(scope, kind === 'funnel');
  const history = useAnalyticsFlagVersions(scope, kind === 'retention');
  const reports = useSavedInsights(scope, true);
  const create = useCreateReleaseReview(scope);
  const [flag, setFlag] = useState('');
  const [reportKey, setReportKey] = useState('');
  const publications = history.data ?? [];
  const publication =
    kind === 'funnel'
      ? flags.data
      : publications.find((item) => item.version === (version ?? publications[0]?.version));
  const versions = kind === 'funnel' ? flags : history;
  const flagList = publication?.flags ?? [];
  const eligibleReports =
    reports.data?.insights.filter(
      (item) =>
        item.kind === kind &&
        (kind === 'funnel' ? item.funnel : item.retention && item.retention.unit !== 'subject')
    ) ?? [];
  const valid =
    publication?.version &&
    flagList.some((item) => item.key === flag) &&
    eligibleReports.some((item) => item.key === reportKey);

  return (
    <section className={reportPanel} aria-label="New release review">
      <h2 className="font-semibold">New release review</h2>
      <label className={reportField}>
        Review type
        <Select
          value={kind}
          disabled={create.isPending}
          onChange={(event) => {
            setKind(event.target.value === 'retention' ? 'retention' : 'funnel');
            setVersion(undefined);
            setFlag('');
            setReportKey('');
            create.reset();
          }}
        >
          <option value="funnel">Funnel</option>
          <option value="retention">Week-one retention</option>
        </Select>
      </label>
      {(versions.isPending || reports.isPending) && (
        <LoadingState message="Loading flags and saved reports…" />
      )}
      {versions.isError && (
        <ErrorState error={versions.error} onRetry={() => void versions.refetch()} />
      )}
      {reports.isError && (
        <ErrorState error={reports.error} onRetry={() => void reports.refetch()} />
      )}
      {versions.isSuccess && reports.isSuccess && (
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!valid || !publication || create.isPending) return;
            create.mutate(
              {
                flag,
                config_version: publication.version,
                report_key: reportKey,
                ...(kind === 'retention' ? { kind } : {}),
              },
              {
                onSuccess: (review) => onSaved(review.id),
              }
            );
          }}
        >
          {kind === 'retention' && (
            <label className={reportField}>
              Published flag version
              <Select
                value={publication?.version ?? ''}
                disabled={create.isPending || publications.length === 0}
                onChange={(event) => {
                  setVersion(Number(event.target.value));
                  setFlag('');
                }}
              >
                {publications.length === 0 && <option value="">No published versions</option>}
                {publications.map((item) => (
                  <option key={item.version} value={item.version}>
                    Version {item.version} · {date.format(new Date(item.created_at))}
                  </option>
                ))}
              </Select>
            </label>
          )}
          <label className={reportField}>
            Feature flag
            <Select
              value={flag}
              onChange={(event) => {
                setFlag(event.target.value);
                if (kind === 'retention') setVersion(publication?.version);
              }}
              disabled={create.isPending || !flagList.length}
            >
              <option value="">
                {flagList.length ? 'Select a flag' : 'No published flags in this environment'}
              </option>
              {flagList.map((item) => (
                <option key={item.key} value={item.key}>
                  {item.key}
                </option>
              ))}
            </Select>
            {kind === 'funnel' && !!publication?.version && (
              <span className="text-xs font-normal text-muted-foreground">
                Published version {publication.version}
              </span>
            )}
          </label>
          <label className={reportField}>
            {kind === 'funnel' ? 'Saved funnel' : 'Saved account retention report'}
            <Select
              value={reportKey}
              onChange={(event) => setReportKey(event.target.value)}
              disabled={create.isPending || !eligibleReports.length}
            >
              <option value="">
                {eligibleReports.length
                  ? 'Select a report'
                  : kind === 'funnel'
                    ? 'Save a report from Funnels first'
                    : 'Save an account report from Retention first'}
              </option>
              {eligibleReports.map((item) => (
                <option key={item.key} value={item.key}>
                  {item.name || item.key}
                </option>
              ))}
            </Select>
          </label>
          <p className="text-xs text-muted-foreground">
            {kind === 'funnel'
              ? 'The review ends at capture. Its start depends on the funnel lookback, when the version was published, and the event history available.'
              : 'Accounts enter while the selected version is published. The review records whether they returned the following UTC week and which cohorts are still pending.'}
          </p>
          {create.isError && (
            <div
              role="alert"
              className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground"
            >
              <p>{errorMessage(create.error)}</p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  create.reset();
                  void versions.refetch();
                  void reports.refetch();
                }}
              >
                Refresh options
              </Button>
            </div>
          )}
          <Button
            type="submit"
            className="w-fit"
            busy={create.isPending}
            disabled={!valid || create.isPending}
          >
            Capture review
          </Button>
        </form>
      )}
    </section>
  );
}

function ReleaseReviewDetails({
  scope,
  reviewId,
  shareUrl,
  recoveryId,
  onRecovery,
}: {
  scope: Scope;
  reviewId: string;
  shareUrl?: string;
  recoveryId?: string;
  onRecovery?: (id?: string) => void;
}) {
  const [showRecovery, setShowRecovery] = useState(false);
  const [localRecovery, setLocalRecovery] = useState<string>();
  const result = useReleaseReview(scope, reviewId);
  if (result.isPending) return <LoadingState message="Loading release review…" />;
  if (result.isError) {
    return (
      <PlanGated error={result.error} feature="Product analytics">
        <ErrorState error={result.error} onRetry={() => void result.refetch()} />
      </PlanGated>
    );
  }
  const review = result.data;
  const selected = onRecovery ? recoveryId : localRecovery;
  const selectRecovery = onRecovery ?? setLocalRecovery;
  const recoveryOpen = showRecovery || Boolean(selected);
  const canRecover = review.release_comparison?.comparison.current.unit === 'customer';
  return (
    <section className={reportPanel} aria-label="Saved release review">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="break-all font-semibold">{review.report_name}</h2>
          <p className="mt-1 break-all text-sm text-muted-foreground">
            {review.release_comparison ? (
              <>
                Funnel release comparison · Evaluated{' '}
                <time dateTime={review.release_comparison.evaluated_at}>
                  {date.format(new Date(review.release_comparison.evaluated_at))}
                </time>
              </>
            ) : (
              <>
                {review.flag} · Version {review.config_version}
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {review.release_comparison && review.query && (
            <InvestigateReleaseDropOff
              scope={scope}
              review={review.id}
              reportName={review.report_name}
              evidence={review.release_comparison}
              onRecovery={(id) => {
                setShowRecovery(true);
                selectRecovery(id);
              }}
            />
          )}
          {canRecover && review.query && (
            <Button
              size="sm"
              variant="outline"
              aria-expanded={recoveryOpen}
              onClick={() => {
                setShowRecovery(!recoveryOpen);
                if (recoveryOpen && selected) selectRecovery(undefined);
              }}
            >
              Recovery tracking
            </Button>
          )}
          {typeof globalThis.location !== 'undefined' && (
            <CopyIconButton
              text={shareUrl ?? globalThis.location.href}
              label={selected ? 'recovery report link' : 'release review link'}
            />
          )}
        </div>
      </div>
      {review.release_comparison && review.query ? (
        <>
          {canRecover && recoveryOpen && (
            <ReleaseRecoveryReports
              scope={scope}
              review={review.id}
              evidence={review.release_comparison}
              selected={selected}
              onSelect={selectRecovery}
            />
          )}
          <FunnelReleaseComparisonResults
            scope={scope}
            funnel={review.query}
            evidence={review.release_comparison}
          />
        </>
      ) : review.retention ? (
        <RetentionReleaseResults
          scope={scope}
          reviewId={review.id}
          capturedAt={review.created_at}
          requestedFrom={review.requested_from}
          evidence={review.retention}
        />
      ) : review.funnel && review.query && review.requests ? (
        <>
          {review.requests.variants.length === 0 && (
            <p className="text-sm text-muted-foreground">
              No requests were recorded for this flag version during the review window.
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            Funnel variants use flag values recorded with events. Request metrics use the selected
            flag version. Account details reflect events still available in the review window.
          </p>
          <FunnelResults
            scope={scope}
            funnel={review.query}
            data={review.funnel}
            health={review.requests}
            requestedFrom={review.requested_from}
          />
        </>
      ) : (
        <p className="text-sm text-muted-foreground">Review data is unavailable.</p>
      )}
    </section>
  );
}
