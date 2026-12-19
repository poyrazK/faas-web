import { useState } from 'react';
import { ErrorState, LoadingState } from '@/components/dashboard/primitives';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { Select } from '@/components/ui/field';
import { errorMessage } from '@/lib/api/errors';
import {
  useFunnelReleaseActivations,
  useSavedFunnelReleaseComparison,
  useSaveFunnelReleaseComparison,
  type SavedInsight,
  type Scope,
} from '@/lib/api/product-analytics';
import { shortId } from './environment-words';
import { EntryEventPropertyField, validEntryEventProperty } from './entry-event-property';
import {
  FunnelReleaseComparisonResults,
  FunnelReleaseReviewAction,
} from './funnel-alert-release-comparison';
import { reportField } from './product-report-controls';
import { releaseKind } from './trend-release-comparison';

const date = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});

export function SavedFunnelReleaseComparison({
  scope,
  report,
}: {
  scope: Scope;
  report: SavedInsight;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        Compare around a release
      </Button>
      {open && (
        <SavedFunnelReleaseDrawer scope={scope} report={report} onClose={() => setOpen(false)} />
      )}
    </>
  );
}

function SavedFunnelReleaseDrawer({
  scope,
  report,
  onClose,
}: {
  scope: Scope;
  report: SavedInsight;
  onClose: () => void;
}) {
  const releases = useFunnelReleaseActivations(scope);
  const activations = releases.data?.pages.flatMap((page) => page.items ?? []) ?? [];
  const [activation, setActivation] = useState('');
  const [segment, setSegment] = useState(
    report.funnel?.by?.startsWith('property:')
      ? report.funnel.by.slice('property:'.length)
      : (report.alert?.segment_property ?? '')
  );
  const [submitted, setSubmitted] = useState({ activation: '', segment: '', attempt: 0 });
  const result = useSavedFunnelReleaseComparison(
    scope,
    report,
    submitted.activation,
    submitted.segment,
    submitted.attempt
  );
  const save = useSaveFunnelReleaseComparison(scope, report.key, submitted.activation);
  const pending = result.data && 'ready_at' in result.data ? result.data : undefined;
  const preview = result.data && 'comparison' in result.data ? result.data : undefined;
  const evidence = save.data?.release_comparison ?? preview;
  const funnel = save.data?.query ?? preview?.funnel;
  const token = preview?.save_token;
  const canRun =
    Boolean(activation) &&
    validEntryEventProperty(segment) &&
    !result.isFetching &&
    !save.isPending;

  return (
    <Modal
      open
      placement="right"
      width="max-w-5xl"
      title="Compare around a release"
      description={report.name || report.key}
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
      <div className="grid min-w-0 gap-4">
        {releases.isPending && <LoadingState message="Loading release history…" />}
        {releases.isError && !activations.length && (
          <ErrorState error={releases.error} onRetry={() => void releases.refetch()} />
        )}
        {releases.isSuccess && !activations.length && (
          <p className="text-sm text-muted-foreground">No releases recorded in this environment.</p>
        )}
        {activations.length > 0 && (
          <form
            className="grid gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (!canRun) return;
              save.reset();
              setSubmitted((last) => ({
                activation,
                segment,
                attempt: Math.max(Date.now(), last.attempt + 1),
              }));
            }}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={reportField}>
                Release
                <Select value={activation} onChange={(event) => setActivation(event.target.value)}>
                  <option value="">Choose a release</option>
                  {activations.map((item) => (
                    <option key={item.id} value={item.id}>
                      {releaseKind(item)} · {shortId(item.release_id)} ·{' '}
                      {date.format(new Date(item.recorded_at))} UTC
                    </option>
                  ))}
                </Select>
              </label>
              <EntryEventPropertyField
                scope={scope}
                step={report.funnel?.steps[0]}
                label="Entry property breakdown (optional)"
                value={segment}
                onChange={setSegment}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={!canRun}>
                Compare funnel
              </Button>
              {releases.hasNextPage && (
                <Button
                  type="button"
                  variant="outline"
                  busy={releases.isFetchingNextPage}
                  onClick={() => void releases.fetchNextPage()}
                >
                  Load older releases
                </Button>
              )}
            </div>
            {releases.isFetchNextPageError && (
              <p role="alert" className="text-sm text-status-critical">
                {errorMessage(releases.error)}
              </p>
            )}
          </form>
        )}
        {result.isFetching && <LoadingState message="Comparing funnel entry periods…" />}
        {result.isError && (
          <ErrorState error={result.error} onRetry={() => void result.refetch()} />
        )}
        {pending && !result.isFetching && !result.isError && (
          <div className="grid justify-items-start gap-2">
            <p role="status" className="text-sm text-muted-foreground">
              The first full day of entries after this release finishes its conversion window at{' '}
              <time dateTime={pending.ready_at}>{date.format(new Date(pending.ready_at))} UTC</time>
              .
            </p>
            <Button size="sm" variant="outline" onClick={() => void result.refetch()}>
              Check again
            </Button>
          </div>
        )}
        {save.isError && (
          <p role="alert" className="text-sm text-status-critical">
            {errorMessage(save.error)}
          </p>
        )}
        {evidence && funnel && (
          <FunnelReleaseComparisonResults scope={scope} funnel={funnel} evidence={evidence} />
        )}
      </div>
    </Modal>
  );
}
