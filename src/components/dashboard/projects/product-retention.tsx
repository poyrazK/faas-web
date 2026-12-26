import { useId, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/field';
import { ErrorState, LoadingState } from '@/components/dashboard/primitives';
import {
  useLiveAnalyticsCohorts,
  useRetention,
  useRetentionComparison,
  useSavedAccountCohorts,
  type RetentionAccountsRequest,
  type RetentionQuery,
  type RetentionResult,
  type RetentionRun,
  type SavedAccountCohort,
  type SavedInsight,
  type Scope,
} from '@/lib/api/product-analytics';
import {
  eventNamePattern,
  flagKeyPattern,
  flagPrefix,
  reportField,
  reportPanel,
  SaveProductReport,
} from './product-report-controls';
import { RetentionAccountDrawer } from './retention-accounts';
import { RetentionComparisonResults } from './retention-comparison-results';
import { RetentionRegressionAlert } from './retention-regression-alert';
import { SavedAccountCohortDetails } from './saved-account-cohort-details';
import { liveCohortName, TrendCohortCaption } from './trend-cohort-caption';

const defaultLookback = 28;
const count = new Intl.NumberFormat();
const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 });
const utcDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });

type RetentionEditorRun = RetentionRun & {
  comparison?: { primaryName: string; baselineName: string; baselineCohortId: string };
};

type RetentionEditorProps = {
  scope: Scope;
  report?: SavedInsight;
  eventNames: string[];
  flagKeys: string[];
  savingAvailable: boolean;
  onReport: (key: string) => void;
};

export function SavedCohortRetentionEditor({
  cohortId,
  ...props
}: Omit<RetentionEditorProps, 'report'> & { cohortId: string }) {
  const cohorts = useSavedAccountCohorts(props.scope, true);
  const cohort = cohorts.data?.cohorts.find(({ id }) => id === cohortId);
  if (cohort) return <RetentionEditor key={cohort.id} {...props} initialCohort={cohort} />;
  if (cohorts.isPending) return <LoadingState message="Loading saved cohort…" />;
  if (cohorts.isError) {
    return <ErrorState error={cohorts.error} onRetry={() => void cohorts.refetch()} />;
  }
  return (
    <p role="alert" className="text-sm text-muted-foreground">
      This saved cohort is unavailable in the selected environment.
    </p>
  );
}

export function RetentionEditor({
  scope,
  report,
  initialCohort,
  eventNames,
  flagKeys,
  savingAvailable,
  onReport,
}: RetentionEditorProps & { initialCohort?: SavedAccountCohort }) {
  const existing = report?.retention;
  const [query, setQuery] = useState<RetentionQuery>(
    () =>
      existing ?? {
        start: { event: '' },
        return: initialCohort?.source.retention_follow_up?.return_step ??
          initialCohort?.source.funnel.steps[initialCohort.source.step] ?? { event: '' },
        period: 'week',
        periods: 4,
        unit: 'customer',
        cohort_id: initialCohort?.id,
      }
  );
  const [rangeDays, setRangeDays] = useState(report?.range_days || defaultLookback);
  const [baselineId, setBaselineId] = useState('');
  const [run, setRun] = useState<RetentionEditorRun | null>(() =>
    existing ? { query: existing, rangeDays, at: Date.now() } : null
  );
  const eventsId = useId();
  const flagsId = useId();
  const result = useRetention(scope, run?.comparison ? null : run);
  const comparison = useRetentionComparison(
    scope,
    run?.comparison ? { ...run, baselineCohortId: run.comparison.baselineCohortId } : null
  );
  const active = run?.comparison ? comparison : result;
  const cohortList = useSavedAccountCohorts(scope, query.unit !== 'subject');
  const liveList = useLiveAnalyticsCohorts(scope, query.unit !== 'subject');
  const liveCohorts = liveList.data?.cohorts ?? [];
  const cohorts = cohortList.data?.cohorts ?? [];
  const selectedCohort = cohorts.find((cohort) => cohort.id === query.cohort_id);
  const baseline = cohorts.find((cohort) => cohort.id === baselineId);
  const canCompare = selectedCohort && baseline && selectedCohort.id !== baseline.id;
  const showBaseline = !query.cohort && (cohorts.length > 1 || baselineId !== '');
  const showSave =
    !baselineId && result.isSuccess && run?.query === query && run.rangeDays === rangeDays;
  const reportDays = result.data
    ? Math.min(
        rangeDays,
        Math.ceil(
          (Date.parse(result.data.retention.until) - Date.parse(result.data.retention.from)) /
            86_400_000
        )
      )
    : rangeDays;

  return (
    <section className={reportPanel} aria-label="Retention">
      <h2 className="font-semibold">
        {report?.name || (query.unit === 'subject' ? 'User retention' : 'Account retention')}
      </h2>
      {report && <RetentionRegressionAlert scope={scope} report={report} />}
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (baselineId && !canCompare) return;
          const next = { query, rangeDays, at: Date.now() };
          setRun(
            canCompare
              ? {
                  ...next,
                  query: { ...query, by: undefined },
                  comparison: {
                    primaryName: selectedCohort.name,
                    baselineName: baseline.name,
                    baselineCohortId: baseline.id,
                  },
                }
              : next
          );
        }}
      >
        <datalist id={eventsId}>
          {eventNames.map((event) => (
            <option key={event} value={event} />
          ))}
        </datalist>
        <div className="grid gap-3 sm:grid-cols-2">
          {(
            [
              { key: 'start', label: 'First event', placeholder: 'first_api_request' },
              { key: 'return', label: 'Return event', placeholder: 'successful_api_request' },
            ] as const
          ).map((field) => (
            <label key={field.key} className={reportField}>
              {field.label}
              <Input
                list={eventsId}
                value={query[field.key].event}
                required
                maxLength={64}
                pattern={eventNamePattern}
                placeholder={field.placeholder}
                onChange={(event) => {
                  const name = event.target.value;
                  setQuery((current) => ({ ...current, [field.key]: { event: name } }));
                }}
              />
              {Object.entries(query[field.key].where ?? {}).map(([key, value]) => (
                <span key={key} className="break-all text-xs text-muted-foreground">
                  Matching {key} = {value}
                </span>
              ))}
            </label>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <label className={reportField}>
            Count
            <Select
              value={query.unit ?? 'customer'}
              onChange={(event) => {
                const unit = event.target.value === 'subject' ? 'subject' : 'customer';
                if (unit === 'subject') setBaselineId('');
                setQuery((current) => ({
                  ...current,
                  unit,
                  cohort_id: unit === 'subject' ? undefined : current.cohort_id,
                  cohort: unit === 'subject' ? undefined : current.cohort,
                  comparison_cohort: unit === 'subject' ? undefined : current.comparison_cohort,
                }));
              }}
            >
              <option value="customer">Accounts</option>
              <option value="subject">Users</option>
            </Select>
          </label>
          <label className={reportField}>
            Interval
            <Select
              value={query.period ?? 'day'}
              onChange={(event) => {
                const period = event.target.value === 'week' ? 'week' : 'day';
                setQuery((current) => ({ ...current, period }));
              }}
            >
              <option value="week">Weekly</option>
              <option value="day">Daily</option>
            </Select>
          </label>
          <label className={reportField}>
            Periods to track
            <Input
              type="number"
              min={1}
              max={12}
              required
              value={query.periods === 0 ? '' : (query.periods ?? 7)}
              onChange={(event) => {
                const value = event.target.value;
                setQuery((current) => ({ ...current, periods: Number(value) }));
              }}
            />
          </label>
          <label className={reportField}>
            Lookback
            <Select
              value={rangeDays}
              onChange={(event) => setRangeDays(Number(event.target.value))}
            >
              {[...new Set([7, 14, defaultLookback, 30, 60, 90, rangeDays])]
                .sort((a, b) => a - b)
                .map((days) => (
                  <option key={days} value={days}>
                    {days} {days === 1 ? 'day' : 'days'}
                  </option>
                ))}
            </Select>
          </label>
        </div>
        {query.unit !== 'subject' && (
          <div className="flex flex-col gap-2">
            <div className={showBaseline || query.cohort ? 'grid gap-3 sm:grid-cols-2' : undefined}>
              <div className="flex min-w-0 flex-col gap-2">
                <label className={reportField}>
                  Account cohort
                  <Select
                    value={query.cohort ? 'live:' + query.cohort : (query.cohort_id ?? '')}
                    onChange={(event) => {
                      const value = event.target.value;
                      const live = value.startsWith('live:') ? value.slice('live:'.length) : '';
                      if (!value || live || value === baselineId) setBaselineId('');
                      setQuery((current) => ({
                        ...current,
                        cohort_id: live ? undefined : value || undefined,
                        cohort: live || undefined,
                        comparison_cohort:
                          live && live !== current.comparison_cohort
                            ? current.comparison_cohort
                            : undefined,
                        by: live ? undefined : current.by,
                      }));
                    }}
                  >
                    <option value="">All accounts</option>
                    {query.cohort_id && !selectedCohort && (
                      <option value={query.cohort_id}>
                        {cohortList.isPending
                          ? 'Loading saved cohort…'
                          : 'Saved cohort unavailable'}
                      </option>
                    )}
                    {(liveCohorts.length > 0 || query.cohort) && (
                      <optgroup label="Live cohorts">
                        {query.cohort && !liveCohorts.some(({ key }) => key === query.cohort) && (
                          <option value={'live:' + query.cohort}>
                            {liveCohortName(query.cohort)}
                          </option>
                        )}
                        {liveCohorts.map(({ key }) => (
                          <option key={key} value={'live:' + key}>
                            {liveCohortName(key)}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {cohorts.length > 0 && (
                      <optgroup label="Saved snapshots">
                        {cohorts.map((cohort) => (
                          <option key={cohort.id} value={cohort.id}>
                            {cohort.name}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </Select>
                </label>
                {selectedCohort && (
                  <SavedAccountCohortDetails cohort={selectedCohort} scope={scope} />
                )}
              </div>
              {query.cohort && (
                <label className={reportField}>
                  Compare cohorts
                  <Select
                    value={query.comparison_cohort ?? ''}
                    onChange={(event) => {
                      const value = event.target.value;
                      setQuery((current) => ({
                        ...current,
                        comparison_cohort: value || undefined,
                      }));
                    }}
                  >
                    <option value="">No comparison</option>
                    {query.comparison_cohort &&
                      !liveCohorts.some(({ key }) => key === query.comparison_cohort) && (
                        <option value={query.comparison_cohort}>
                          {liveCohortName(query.comparison_cohort)}
                        </option>
                      )}
                    {liveCohorts
                      .filter(({ key }) => key !== query.cohort)
                      .map(({ key }) => (
                        <option key={key} value={key}>
                          {liveCohortName(key)}
                        </option>
                      ))}
                  </Select>
                </label>
              )}
              {showBaseline && (
                <div className="flex min-w-0 flex-col gap-2">
                  <label className={reportField}>
                    Compare with
                    <Select
                      value={baselineId}
                      disabled={!selectedCohort && !baselineId}
                      onChange={(event) => setBaselineId(event.target.value)}
                    >
                      <option value="">
                        {selectedCohort ? 'No comparison' : 'Select an account cohort first'}
                      </option>
                      {baselineId && !baseline && (
                        <option value={baselineId}>Saved cohort unavailable</option>
                      )}
                      {cohorts
                        .filter((cohort) => cohort.id !== query.cohort_id)
                        .map((cohort) => (
                          <option key={cohort.id} value={cohort.id}>
                            {cohort.name}
                          </option>
                        ))}
                    </Select>
                  </label>
                  {baseline && <SavedAccountCohortDetails cohort={baseline} scope={scope} />}
                </div>
              )}
            </div>
            {cohortList.isError && (
              <ErrorState error={cohortList.error} onRetry={() => void cohortList.refetch()} />
            )}
            {(selectedCohort || query.cohort) && (
              <p className="text-xs text-muted-foreground">
                Accounts enter this report when they send the first event within the lookback.
              </p>
            )}
          </div>
        )}
        {!baselineId && !query.cohort && (
          <label className={reportField}>
            Feature flag (optional)
            <Input
              list={flagsId}
              value={query.by?.startsWith(flagPrefix) ? query.by.slice(flagPrefix.length) : ''}
              maxLength={64}
              pattern={flagKeyPattern}
              placeholder="checkout-flow"
              onChange={(event) => {
                const flag = event.target.value;
                setQuery((current) => ({ ...current, by: flag ? flagPrefix + flag : undefined }));
              }}
            />
            {query.by?.startsWith('property:') && (
              <span className="text-xs text-muted-foreground">
                Grouped by {query.by.slice('property:'.length)}
              </span>
            )}
            <datalist id={flagsId}>
              {flagKeys.map((flag) => (
                <option key={flag} value={flag} />
              ))}
            </datalist>
          </label>
        )}
        <Button
          type="submit"
          className="w-fit"
          disabled={active.isFetching || Boolean(baselineId && !canCompare)}
        >
          {baselineId || query.comparison_cohort ? 'Compare retention' : 'Run retention'}
        </Button>
      </form>
      {run && active.isPending && <LoadingState message="Running retention report…" />}
      {active.isError && <ErrorState error={active.error} onRetry={() => void active.refetch()} />}
      {result.data?.retention.comparison && run && (
        <RetentionComparisonResults
          key={run.at}
          comparison={result.data.retention.comparison}
          requestedFrom={result.data.requestedFrom}
          drilldown={{ scope, query: run.query }}
        />
      )}
      {result.data && !result.data.retention.comparison && run && !run.comparison && (
        <RetentionResults key={run.at} scope={scope} query={run.query} {...result.data} />
      )}
      {comparison.data && run?.comparison && (
        <RetentionComparisonResults
          key={run.at}
          drilldown={{ scope, query: run.query }}
          groups={run.comparison}
          {...comparison.data}
        />
      )}
      {showSave && savingAvailable && reportDays < rangeDays && (
        <p className="text-xs text-muted-foreground">
          Saved reports will use the available {reportDays}-day lookback.
        </p>
      )}
      {savingAvailable && (
        <SaveProductReport
          scope={scope}
          definition={
            showSave ? { kind: 'retention', retention: query, range_days: reportDays } : null
          }
          placeholder={report?.name || 'API activation retention'}
          onSave={(saved) => onReport(saved.key)}
        />
      )}
    </section>
  );
}

type RetentionRow = RetentionResult['cohorts'][number];
type CellScope = Pick<RetentionAccountsRequest, 'cohort_start' | 'breakdown'>;
type RetentionCell = CellScope & {
  period: number;
  title: string;
  eligible: number;
  returned: number;
};

const cohortTitle = (row: RetentionRow) =>
  row.start ? utcDate.format(new Date(row.start)) : 'All cohorts';
const breakdownTitle = (row: RetentionRow) =>
  row.value === '(none)' ? 'No value' : row.value || 'Empty value';

function RetentionResults({
  scope,
  query,
  retention: data,
  requestedFrom,
}: {
  scope: Scope;
  query: RetentionQuery;
  retention: RetentionResult;
  requestedFrom: string;
}) {
  const [cell, setCell] = useState<RetentionCell | null>(null);
  const unit = data.unit === 'subject' ? 'Users' : 'Accounts';
  const interval = data.period === 'week' ? 'Week' : 'Day';
  const cohorts = [...data.cohorts].reverse();
  const drillable = data.unit === 'customer';

  function openCell(row: RetentionRow, index: number, rowTitle: string, filter: CellScope) {
    const period = index + 1;
    setCell({
      ...filter,
      period,
      title: `${rowTitle} · ${interval} ${period}`,
      eligible: row.eligible[index],
      returned: row.returned[index],
    });
  }

  return (
    <div className="flex min-w-0 flex-col gap-3 border-t border-border pt-4" aria-live="polite">
      <p className="text-xs text-muted-foreground">
        {utcDate.format(new Date(data.from))} – {utcDate.format(new Date(data.until))} UTC
      </p>
      {Date.parse(data.from) > Date.parse(requestedFrom) + 1000 && (
        <p className="text-sm text-muted-foreground">
          Lookback shortened to match available event history.
        </p>
      )}
      {data.truncated && (
        <p role="status" className="text-sm text-muted-foreground">
          {data.cohort?.truncated
            ? 'Partial result. The cohort reached its membership limit.'
            : 'Partial result. Select a shorter lookback for complete counts.'}
        </p>
      )}
      {data.cohort && <TrendCohortCaption cohort={data.cohort} />}
      {data.overall.units === 0 ? (
        <p className="text-sm text-muted-foreground">
          No {unit.toLowerCase()} performed the first event in the selected period.
        </p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            Cohorts use UTC {interval.toLowerCase()}s. A period is pending until it ends for that
            cohort.
          </p>
          <RetentionTable
            title="Retention by cohort"
            rowLabel="Cohort starting"
            unit={unit}
            interval={interval}
            periods={data.periods}
            rows={[{ ...data.overall, value: 'All cohorts' }, ...cohorts]}
            rowTitle={cohortTitle}
            onSelectCell={
              drillable
                ? (row, index) =>
                    openCell(row, index, cohortTitle(row), { cohort_start: row.start })
                : undefined
            }
            label={(row) =>
              row.start ? (
                <time dateTime={row.start}>{utcDate.format(new Date(row.start))}</time>
              ) : (
                row.value
              )
            }
          />
          {!!data.breakdowns?.length && (
            <RetentionTable
              title={
                data.by?.startsWith(flagPrefix)
                  ? 'Retention by flag variant'
                  : 'Retention by property'
              }
              rowLabel={data.by?.startsWith(flagPrefix) ? 'Variant' : 'Value'}
              unit={unit}
              interval={interval}
              periods={data.periods}
              rows={data.breakdowns}
              rowTitle={breakdownTitle}
              onSelectCell={
                drillable
                  ? (row, index) =>
                      openCell(row, index, breakdownTitle(row), { breakdown: row.value ?? '' })
                  : undefined
              }
              label={breakdownTitle}
            />
          )}
        </>
      )}
      {cell && (
        <RetentionAccountDrawer
          scope={scope}
          title={cell.title}
          eligible={cell.eligible}
          returned={cell.returned}
          request={{
            retention: { ...query, from: data.from, until: data.until },
            period: cell.period,
            cohort_start: cell.cohort_start,
            breakdown: cell.breakdown,
            ...(data.cohort
              ? { as_of: data.as_of, cohort_refreshed_at: data.cohort.refreshed_at }
              : {}),
          }}
          onClose={() => setCell(null)}
        />
      )}
    </div>
  );
}

function RetentionTable({
  title,
  rowLabel,
  unit,
  interval,
  periods,
  rows,
  rowTitle,
  onSelectCell,
  label,
}: {
  title: string;
  rowLabel: string;
  unit: string;
  interval: string;
  periods: number;
  rows: RetentionRow[];
  rowTitle: (row: RetentionRow) => string;
  onSelectCell?: (row: RetentionRow, index: number) => void;
  label: (row: RetentionRow) => ReactNode;
}) {
  const columns = Array.from({ length: periods }, (_, index) => index);
  return (
    <div
      className="max-h-[30rem] overflow-auto"
      role="region"
      aria-label={title + ' results'}
      tabIndex={0}
    >
      <table className="w-full text-left text-sm tabular-nums">
        <caption className="pb-2 text-left font-medium">{title}</caption>
        <thead className="sticky top-0 bg-card">
          <tr className="border-b border-border text-muted-foreground">
            <th className="whitespace-nowrap py-2 pr-3" scope="col">
              {rowLabel}
            </th>
            <th className="py-2 pr-3 text-right" scope="col">
              {unit}
            </th>
            {columns.map((index) => (
              <th
                key={index}
                className="min-w-24 whitespace-nowrap px-2 py-2 text-center"
                scope="col"
              >
                {interval} {index + 1}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.start ?? row.value} className="border-b border-border">
              <th className="whitespace-nowrap py-2 pr-3 font-medium" scope="row">
                {label(row)}
              </th>
              <td className="py-2 pr-3 text-right">{count.format(row.units)}</td>
              {columns.map((index) => {
                const eligible = row.eligible[index] ?? 0;
                const rate = row.rates[index];
                const showAccounts = onSelectCell && (() => onSelectCell(row, index));
                const Cell = showAccounts ? 'button' : 'span';
                return (
                  <td key={index} className="px-1 py-1 text-center">
                    {eligible > 0 && rate !== undefined ? (
                      <Cell
                        type={showAccounts ? 'button' : undefined}
                        onClick={showAccounts}
                        aria-label={
                          showAccounts
                            ? `View accounts for ${rowTitle(row)}, ${interval.toLowerCase()} ${index + 1}`
                            : undefined
                        }
                        className={
                          'flex w-full flex-col items-center rounded-md px-1 py-1 ' +
                          (showAccounts
                            ? 'hover:ring-1 hover:ring-brand focus-visible:outline-2 focus-visible:outline-brand'
                            : '')
                        }
                        style={{
                          backgroundColor:
                            'color-mix(in oklch, var(--brand) ' +
                            (5 + 23 * rate) +
                            '%, transparent)',
                        }}
                      >
                        <span className="font-medium">{percent.format(rate)}</span>
                        <span className="text-xs text-muted-foreground">
                          {count.format(row.returned[index])} of {count.format(eligible)}
                        </span>
                      </Cell>
                    ) : (
                      <span className="text-xs text-muted-foreground">Pending</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
