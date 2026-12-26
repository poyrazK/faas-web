import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { CopyIconButton } from '@/components/ui/copy-button';
import { Select } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { ErrorState, LoadingState } from '@/components/dashboard/primitives';
import { PlanGated } from '@/components/dashboard/plan-gated';
import {
  useAnalyticsFlags,
  useFunnelComparison,
  useFunnelPeriods,
  useLiveAnalyticsCohorts,
  useProductEvents,
  useSavedInsights,
  type Comparison,
  type FunnelQuery,
  type ProductReportType,
  type SavedInsight,
  type Scope,
} from '@/lib/api/product-analytics';
import { errorMessage } from '@/lib/api/errors';
import { RetentionEditor, SavedCohortRetentionEditor } from './product-retention';
import { RetentionAlertSnapshotView } from './retention-regression-alert';
import { FunnelResults } from './funnel-results';
import { FunnelCohortResults } from './funnel-cohort-results';
import { FunnelConversionAlert } from './funnel-conversion-alert';
import { FunnelAlertHistory, FunnelAlertSnapshotView } from './funnel-alert-history';
import { SavedFunnelReleaseComparison } from './saved-funnel-release-comparison';
import { FunnelPeriodResults } from './funnel-period-results';
import { EntryEventPropertyField } from './entry-event-property';
import { liveCohortName } from './trend-cohort-caption';
import { ProductEventTrends } from './product-event-trends';
import {
  eventNamePattern as stepsPattern,
  flagKeyPattern as flagPattern,
  flagPrefix,
  reportField as label,
  reportPanel as panel,
  SaveProductReport,
} from './product-report-controls';

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const stamp = (value: string) => dateFormat.format(new Date(value));
const blankStep = { event: '' };

interface Props {
  scope: Scope;
  view?: Exclude<ProductReportType, 'events'> | 'trends';
  reportKey?: string;
  cohortKey?: string;
  retentionCohort?: string;
  reportUrl?: string;
  initialComparePrevious?: boolean;
  funnelAlertId?: string;
  retentionAlertId?: string;
  onReport: (key?: string) => void;
}

export function ProductAnalytics({
  scope,
  view = 'funnel',
  reportKey,
  cohortKey,
  retentionCohort,
  reportUrl,
  initialComparePrevious,
  funnelAlertId,
  retentionAlertId,
  onReport,
}: Props) {
  const catalog = useProductEvents(scope);
  const isTrends = view === 'trends';
  const openingAlert = Boolean(
    reportKey &&
    ((view === 'funnel' && funnelAlertId) || (view === 'retention' && retentionAlertId))
  );
  const reports = useSavedInsights(scope, openingAlert || Boolean(catalog.data));
  const flags = useAnalyticsFlags(scope, Boolean(catalog.data) && !isTrends && !openingAlert);
  if (!openingAlert && catalog.isPending) return <LoadingState message="Loading product events…" />;
  if (!openingAlert && catalog.isError)
    return (
      <PlanGated error={catalog.error} feature="Product analytics">
        <ErrorState error={catalog.error} onRetry={() => void catalog.refetch()} />
      </PlanGated>
    );

  const saved =
    reports.data?.insights.filter((item) =>
      view === 'trends'
        ? item.kind === 'events' && item.events?.trend
        : item.kind === view && item[view]
    ) ?? [];
  const report = saved.find((item) => item.key === reportKey);
  const reportType = isTrends
    ? 'trend report'
    : view === 'retention'
      ? 'retention report'
      : 'funnel';
  const Editor = view === 'retention' ? RetentionEditor : FunnelEditor;
  const eventNames = catalog.data?.events.map((event) => event.name) ?? [];
  const openingCohort = view === 'retention' && !reportKey ? retentionCohort : undefined;
  const editorProps = {
    scope,
    eventNames,
    flagKeys: flags.data?.flags?.map((flag) => flag.key) ?? [],
    savingAvailable: reports.isSuccess,
    onReport,
  };
  return (
    <div
      className={
        isTrends
          ? 'min-w-0'
          : 'grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(280px,0.45fr)]'
      }
    >
      <div className="flex min-w-0 flex-col gap-5">
        <section className={panel} aria-label={'Saved ' + reportType + 's'}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-semibold">Saved {reportType}s</h2>
            {(reportKey || openingCohort) && (
              <div className="flex flex-wrap items-center gap-2">
                {view === 'funnel' && report && !openingAlert && (
                  <SavedFunnelReleaseComparison key={report.key} scope={scope} report={report} />
                )}
                {(report || openingAlert) && typeof globalThis.location !== 'undefined' && (
                  <CopyIconButton
                    text={reportUrl ?? globalThis.location.href}
                    label={
                      openingAlert
                        ? `saved ${view} comparison link`
                        : 'saved ' + reportType + ' link'
                    }
                  />
                )}
                <Button size="sm" variant="outline" onClick={() => onReport()}>
                  New {reportType}
                </Button>
              </div>
            )}
          </div>
          {reports.isError && (
            <p role="alert" className="text-sm text-muted-foreground">
              {errorMessage(reports.error)}
            </p>
          )}
          {reports.isPending && (
            <p className="text-sm text-muted-foreground">Loading saved {reportType}s…</p>
          )}
          {reports.isSuccess && (
            <label className={label}>
              Open a {reportType}
              <Select
                value={report?.key ?? ''}
                onChange={(e) => onReport(e.target.value || undefined)}
              >
                <option value="">New {reportType}</option>
                {saved.map((item) => (
                  <option key={item.key} value={item.key}>
                    {item.name || item.key}
                  </option>
                ))}
              </Select>
            </label>
          )}
        </section>
        {view === 'funnel' && reportKey && funnelAlertId ? (
          <FunnelAlertSnapshotView scope={scope} report={reportKey} alertId={funnelAlertId} />
        ) : view === 'retention' && reportKey && retentionAlertId ? (
          <RetentionAlertSnapshotView
            key={retentionAlertId}
            scope={scope}
            report={reportKey}
            alertId={retentionAlertId}
          />
        ) : reportKey && !report ? (
          reports.isSuccess && (
            <p role="alert" className="text-sm text-muted-foreground">
              This {reportType} is unavailable in the selected environment.
            </p>
          )
        ) : isTrends ? (
          <ProductEventTrends
            key={report?.key ?? 'new/' + (cohortKey ?? '')}
            scope={scope}
            report={report}
            initialCohort={cohortKey}
            eventNames={eventNames}
            refreshingCatalog={catalog.isFetching}
            onRefreshCatalog={() => void catalog.refetch()}
            savingAvailable={reports.isSuccess}
            onReport={onReport}
          />
        ) : openingCohort ? (
          <SavedCohortRetentionEditor
            key={openingCohort}
            cohortId={openingCohort}
            {...editorProps}
          />
        ) : (
          <Editor
            key={view + '/' + (report?.key ?? 'new') + (initialComparePrevious ? '/periods' : '')}
            {...editorProps}
            report={report}
            initialComparePrevious={initialComparePrevious}
          />
        )}
        {view === 'funnel' && report && (
          <FunnelAlertHistory scope={scope} report={report.key} selected={funnelAlertId} />
        )}
      </div>
      {!isTrends && catalog.data && (
        <section className={panel} aria-label="Recent events">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-semibold">Recent events</h2>
            <Button
              size="sm"
              variant="outline"
              disabled={catalog.isFetching}
              onClick={() => void catalog.refetch()}
            >
              Refresh
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">Events seen in the last seven days.</p>
          {catalog.data.events.length ? (
            <ul className="max-h-96 divide-y divide-border overflow-auto">
              {catalog.data.events.map((event) => (
                <li key={event.name} className="flex flex-col gap-1 py-2">
                  <code className="break-all text-sm">{event.name}</code>
                  <time dateTime={event.last_seen} className="text-xs text-muted-foreground">
                    {stamp(event.last_seen)}
                  </time>
                </li>
              ))}
            </ul>
          ) : (
            <>
              <p className="text-sm">
                Send a test event from an instrumented app in this environment, then refresh.
              </p>
              <pre className="overflow-auto rounded-lg bg-muted p-3 text-xs">
                <code>flags.track('export_started');</code>
              </pre>
            </>
          )}
        </section>
      )}
    </div>
  );
}

function FunnelEditor({
  scope,
  report,
  eventNames,
  flagKeys,
  savingAvailable,
  initialComparePrevious,
  onReport,
}: {
  scope: Scope;
  report?: SavedInsight;
  eventNames: string[];
  flagKeys: string[];
  savingAvailable: boolean;
  initialComparePrevious?: boolean;
  onReport: Props['onReport'];
}) {
  const existing = report?.funnel;
  const existingFlag = existing?.by?.startsWith(flagPrefix)
    ? existing.by.slice(flagPrefix.length)
    : '';
  const propertyPrefix = 'property:';
  const existingProperty = existing?.by?.startsWith(propertyPrefix)
    ? existing.by.slice(propertyPrefix.length)
    : '';
  const compareInitially = Boolean(existing && initialComparePrevious);
  const [steps, setSteps] = useState<FunnelQuery['steps']>(
    existing?.steps ?? [blankStep, blankStep]
  );
  const [flag, setFlag] = useState(existingFlag);
  const [cohort, setCohort] = useState(existing?.cohort ?? '');
  const [comparisonCohort, setComparisonCohort] = useState(existing?.comparison_cohort ?? '');
  const [comparePrevious, setComparePrevious] = useState(compareInitially);
  const [segmentProperty, setSegmentProperty] = useState(existingProperty);
  const [rangeDays, setRangeDays] = useState(report?.range_days ?? 7);
  const [window, setWindow] = useState(existing ? (existing.window ?? '168h') : '24h');
  const [comparison, setComparison] = useState<Comparison | null>(() =>
    existing
      ? {
          query: compareInitially
            ? { ...existing, by: undefined, comparison_cohort: undefined }
            : existing,
          rangeDays: report?.range_days ?? 7,
          flag: compareInitially ? '' : existingFlag,
          at: Date.now(),
          comparePrevious: compareInitially,
          ...(compareInitially && existingProperty && { segmentProperty: existingProperty }),
        }
      : null
  );
  const eventList = useId();
  const flagList = useId();
  const firstEvent = steps[0]?.event ?? '';
  const cohortList = useLiveAnalyticsCohorts(scope);
  const cohorts = cohortList.data?.cohorts ?? [];
  const unit = existing?.unit ?? 'customer';
  const effectiveFlag = cohort || comparePrevious ? '' : flag;
  const result = useFunnelComparison(scope, comparison?.comparePrevious ? null : comparison);
  const periods = useFunnelPeriods(scope, comparison?.comparePrevious ? comparison : null);
  const activeResult = comparison?.comparePrevious ? periods : result;

  const draft: FunnelQuery = {
    steps,
    window,
    unit,
    by:
      cohort || comparePrevious
        ? undefined
        : effectiveFlag
          ? flagPrefix + effectiveFlag
          : existing?.by?.startsWith(propertyPrefix)
            ? existing.by
            : undefined,
    cohort: cohort || undefined,
    comparison_cohort: comparePrevious ? undefined : comparisonCohort || undefined,
  };
  const currentResult =
    result.isSuccess &&
    comparison !== null &&
    !comparePrevious &&
    !comparison.comparePrevious &&
    comparison.query.steps === steps &&
    comparison.flag === effectiveFlag &&
    comparison.query.cohort === draft.cohort &&
    comparison.query.comparison_cohort === draft.comparison_cohort &&
    comparison.rangeDays === rangeDays &&
    (comparison.query.window ?? '168h') === window;

  return (
    <section className={panel} aria-label="Conversion funnel">
      <h2 className="font-semibold">{report?.name || 'Conversion funnel'}</h2>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          setComparison({
            query: draft,
            rangeDays,
            flag: effectiveFlag,
            at: Date.now(),
            comparePrevious,
            ...(comparePrevious && segmentProperty && { segmentProperty }),
          });
        }}
      >
        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-medium">Events in order</legend>
          <datalist id={eventList}>
            {eventNames.map((event) => (
              <option key={event} value={event} />
            ))}
          </datalist>
          {steps.map((step, index) => (
            <div key={index} className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="w-4 shrink-0 text-center text-xs text-muted-foreground"
              >
                {index + 1}
              </span>
              <Input
                aria-label={'Step ' + (index + 1) + ' event'}
                list={eventList}
                value={step.event}
                required
                maxLength={64}
                pattern={stepsPattern}
                placeholder={index === 0 ? 'export_started' : 'export_completed'}
                onChange={(e) =>
                  setSteps((current) =>
                    current.map((item, i) => (i === index ? { event: e.target.value } : item))
                  )
                }
              />
              {steps.length > 2 && (
                <Button
                  size="sm"
                  variant="ghost"
                  type="button"
                  aria-label={'Remove step ' + (index + 1)}
                  onClick={() => setSteps((current) => current.filter((_, i) => i !== index))}
                >
                  Remove
                </Button>
              )}
            </div>
          ))}
          {steps.length < 6 && (
            <Button
              className="w-fit"
              size="sm"
              variant="outline"
              type="button"
              onClick={() => setSteps((current) => [...current, blankStep])}
            >
              Add step
            </Button>
          )}
        </fieldset>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className={label}>
            {comparePrevious ? 'Days per period' : 'Lookback'}
            <Select
              value={rangeDays}
              onChange={(event) => setRangeDays(Number(event.target.value))}
            >
              {[...new Set([1, 3, 7, 14, 30, rangeDays])]
                .sort((a, b) => a - b)
                .map((day) => (
                  <option key={day} value={day}>
                    {day === 1 ? '1 day' : day + ' days'}
                  </option>
                ))}
            </Select>
          </label>
          <label className={label}>
            Time to convert
            <Select value={window} onChange={(event) => setWindow(event.target.value)}>
              {[...new Set(['1h', '24h', '72h', '168h', window])].map((value) => (
                <option key={value}>{value}</option>
              ))}
            </Select>
          </label>
          {!cohort && !comparePrevious && (
            <label className={label}>
              Feature flag (optional)
              <Input
                list={flagList}
                value={flag}
                onChange={(event) => setFlag(event.target.value)}
                maxLength={64}
                pattern={flagPattern}
                placeholder="export-flow"
              />
              <datalist id={flagList}>
                {flagKeys.map((key) => (
                  <option key={key} value={key} />
                ))}
              </datalist>
            </label>
          )}
          {comparePrevious && (
            <EntryEventPropertyField
              scope={scope}
              step={steps[0]}
              suggestFromEvent={eventNames.includes(firstEvent)}
              label="Entry property breakdown (optional)"
              value={segmentProperty}
              onChange={setSegmentProperty}
            />
          )}
          {unit === 'customer' && (cohorts.length > 0 || cohort) && (
            <label className={label}>
              Cohort
              <Select
                value={cohort}
                onChange={(event) => {
                  const key = event.target.value;
                  setCohort(key);
                  if (!key || key === comparisonCohort) setComparisonCohort('');
                }}
              >
                <option value="">All accounts</option>
                {cohort && !cohorts.some(({ key }) => key === cohort) && (
                  <option value={cohort}>{liveCohortName(cohort)}</option>
                )}
                {cohorts.map(({ key }) => (
                  <option key={key} value={key}>
                    {liveCohortName(key)}
                  </option>
                ))}
              </Select>
            </label>
          )}
          {cohort && !comparePrevious && (
            <label className={label}>
              Compare cohorts
              <Select
                value={comparisonCohort}
                onChange={(event) => setComparisonCohort(event.target.value)}
              >
                <option value="">No comparison</option>
                {comparisonCohort && !cohorts.some(({ key }) => key === comparisonCohort) && (
                  <option value={comparisonCohort}>{liveCohortName(comparisonCohort)}</option>
                )}
                {cohorts
                  .filter(({ key }) => key !== cohort)
                  .map(({ key }) => (
                    <option key={key} value={key}>
                      {liveCohortName(key)}
                    </option>
                  ))}
              </Select>
            </label>
          )}
        </div>
        <label className="flex w-fit items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            className="size-4 accent-brand"
            checked={comparePrevious}
            onChange={(event) => setComparePrevious(event.target.checked)}
          />
          Compare to previous period
        </label>
        <Button className="w-fit" type="submit" disabled={activeResult.isFetching}>
          {activeResult.isFetching
            ? 'Running…'
            : comparePrevious
              ? 'Compare periods'
              : comparisonCohort
                ? 'Compare funnels'
                : 'Run funnel'}
        </Button>
      </form>
      {report && <FunnelConversionAlert scope={scope} report={report} />}
      {activeResult.isError && (
        <ErrorState error={activeResult.error} onRetry={() => void activeResult.refetch()} />
      )}
      {periods.data && comparison?.comparePrevious && (
        <FunnelPeriodResults
          key={comparison.at}
          scope={scope}
          query={comparison.query}
          data={periods.data}
        />
      )}
      {result.data &&
        comparison &&
        (result.data.funnel.cohort ? (
          <FunnelCohortResults
            key={comparison.at}
            data={{ ...result.data.funnel, cohort: result.data.funnel.cohort }}
            drilldown={{ scope, query: comparison.query }}
            requestedFrom={result.data.requestedFrom}
          />
        ) : (
          <FunnelResults
            key={comparison.at}
            scope={scope}
            funnel={comparison.query}
            funnelName={report?.name}
            data={result.data.funnel}
            requestedFrom={result.data.requestedFrom}
            health={
              result.data.health && 'data' in result.data.health
                ? result.data.health.data
                : undefined
            }
            healthError={
              result.data.health && 'error' in result.data.health
                ? result.data.health.error
                : undefined
            }
          />
        ))}
      {savingAvailable && (
        <SaveProductReport
          scope={scope}
          definition={
            currentResult
              ? {
                  kind: 'funnel',
                  funnel: comparison.query,
                  range_days: comparison.rangeDays,
                }
              : null
          }
          placeholder={report?.name || 'Export completion'}
          onSave={(saved) => onReport(saved.key)}
        />
      )}
    </section>
  );
}
