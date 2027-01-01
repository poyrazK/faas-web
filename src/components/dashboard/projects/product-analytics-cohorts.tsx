import { useId, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ErrorState, LoadingState } from '@/components/dashboard/primitives';
import { PlanGated } from '@/components/dashboard/plan-gated';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/field';
import { errorMessage } from '@/lib/api/errors';
import {
  liveCohortRefreshing,
  useLiveAnalyticsCohorts,
  useProductEvents,
  useSaveLiveAnalyticsCohort,
  type LiveAnalyticsCohort,
  type Scope,
} from '@/lib/api/product-analytics';
import { eventNamePattern, reportField, reportPanel } from './product-report-controls';
import { liveCohortName } from './trend-cohort-caption';

const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const count = new Intl.NumberFormat();

function cohortKey(name: string) {
  const slug = name
    .normalize('NFKD')
    .replace(/\p{Mark}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return (slug && /^[0-9]/.test(slug) ? 'cohort-' + slug : slug).slice(0, 64).replace(/-$/g, '');
}

function ruleSummary(cohort: LiveAnalyticsCohort) {
  const window =
    'in the last ' + cohort.within_days + (cohort.within_days === 1 ? ' day' : ' days');
  if (cohort.kind === 'funnel') {
    const steps = cohort.steps?.map(({ event }) => event).join(' → ');
    return 'Completed ' + (steps || 'the funnel') + ' ' + window;
  }
  const filters = Object.entries(cohort.where ?? {}).map(
    ([key, value]) => key + ' = ' + (value || 'Empty value')
  );
  const filteredEvent = [cohort.event, ...filters].filter(Boolean).join(' · ');
  return cohort.kind === 'did_not'
    ? 'Did not perform ' + filteredEvent + ' ' + window
    : 'Performed ' +
        filteredEvent +
        ' at least ' +
        (cohort.min_count ?? 1) +
        ((cohort.min_count ?? 1) === 1 ? ' time ' : ' times ') +
        window;
}

export function ProductAnalyticsCohorts({ scope }: { scope: Scope }) {
  const cohorts = useLiveAnalyticsCohorts(scope);
  const refresh = useSaveLiveAnalyticsCohort(scope);
  if (cohorts.isPending) return <LoadingState message="Loading cohorts…" />;
  if (cohorts.isError && !cohorts.data) {
    return (
      <PlanGated error={cohorts.error} feature="Product analytics">
        <ErrorState error={cohorts.error} onRetry={() => void cohorts.refetch()} />
      </PlanGated>
    );
  }
  const rows = [...(cohorts.data?.cohorts ?? [])].sort((a, b) => a.key.localeCompare(b.key));
  return (
    <div className="flex min-w-0 flex-col gap-5">
      <CreateCohort scope={scope} />
      <section className={reportPanel} aria-label="Live cohorts">
        <header className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-semibold">Live cohorts</h2>
          <span className="text-xs text-muted-foreground">Membership refreshes hourly</span>
        </header>
        {cohorts.isError && (
          <p role="alert" className="text-sm text-status-critical">
            {errorMessage(cohorts.error)}
          </p>
        )}
        {rows.length ? (
          <ul className="divide-y divide-border">
            {rows.map((cohort) => (
              <li
                key={cohort.key}
                className="flex min-w-0 flex-wrap items-start justify-between gap-3 py-4 first:pt-1 last:pb-1"
              >
                <div className="min-w-0 space-y-1">
                  <h3 className="break-words font-medium">{liveCohortName(cohort.key)}</h3>
                  <p className="break-words text-sm text-muted-foreground">{ruleSummary(cohort)}</p>
                  {cohort.refreshed_at && (
                    <p className="text-xs text-muted-foreground">
                      {count.format(cohort.members)} {cohort.members === 1 ? 'account' : 'accounts'}
                      {cohort.truncated && ' · Membership limit reached'}
                      {cohort.refresh_error ? ' · Last attempt ' : ' · Last refreshed '}
                      <time dateTime={cohort.refreshed_at}>
                        {date.format(new Date(cohort.refreshed_at))}
                      </time>
                    </p>
                  )}
                  {liveCohortRefreshing(cohort) && (
                    <p role="status" className="text-xs text-muted-foreground">
                      {cohort.refreshed_at ? 'Refresh requested…' : 'Waiting for first refresh…'}
                    </p>
                  )}
                  {cohort.refresh_error && (
                    <p role="alert" className="break-words text-sm text-status-critical">
                      {cohort.refresh_error}
                    </p>
                  )}
                  {refresh.isError && refresh.variables?.key === cohort.key && (
                    <p role="alert" className="text-sm text-status-critical">
                      {errorMessage(refresh.error)}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={refresh.isPending || liveCohortRefreshing(cohort)}
                    aria-label={'Refresh ' + liveCohortName(cohort.key)}
                    onClick={() => refresh.mutate({ key: cohort.key, refresh: true })}
                  >
                    Refresh
                  </Button>
                  {cohort.refreshed_at && !cohort.refresh_error && (
                    <Button size="sm" variant="outline" asChild>
                      <Link
                        to="/dashboard/projects/$projectSlug"
                        params={{ projectSlug: scope.slug }}
                        aria-label={'Use ' + liveCohortName(cohort.key) + ' in Trends'}
                        search={(current) => ({
                          ...current,
                          tab: 'analytics',
                          analyticsView: 'trends',
                          analyticsCohort: cohort.key,
                          env: scope.environment === 'production' ? undefined : scope.environment,
                          report: undefined,
                          analyticsOrg: undefined,
                          analyticsAccount: undefined,
                        })}
                      >
                        Use in Trends
                      </Link>
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No live cohorts in this environment.</p>
        )}
      </section>
    </div>
  );
}

function CreateCohort({ scope }: { scope: Scope }) {
  const eventListId = useId();
  const catalog = useProductEvents(scope);
  const create = useSaveLiveAnalyticsCohort(scope);
  const [name, setName] = useState('');
  const [event, setEvent] = useState('');
  const [kind, setKind] = useState<'did' | 'did_not'>('did');
  const [withinDays, setWithinDays] = useState('28');
  const [minCount, setMinCount] = useState('1');
  const key = cohortKey(name);
  return (
    <section className={reportPanel} aria-label="Create a live cohort">
      <h2 className="font-semibold">Create a live cohort</h2>
      <form
        className="space-y-3"
        onSubmit={(submit) => {
          submit.preventDefault();
          if (!key || create.isPending) return;
          create.mutate(
            {
              key,
              kind,
              event,
              within_days: Number(withinDays),
              ...(kind === 'did' ? { min_count: Number(minCount) } : {}),
            },
            { onSuccess: () => setName('') }
          );
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={reportField}>
            Cohort name
            <Input
              required
              maxLength={80}
              placeholder="Frequent exporters"
              value={name}
              onChange={(change) => setName(change.target.value)}
            />
          </label>
          <label className={reportField}>
            Event
            <Input
              required
              maxLength={64}
              pattern={eventNamePattern}
              list={eventListId}
              placeholder="export_completed"
              value={event}
              onChange={(change) => setEvent(change.target.value)}
            />
            <datalist id={eventListId}>
              {catalog.data?.events.map(({ name }) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className={reportField}>
            Behavior
            <Select
              value={kind}
              onChange={(change) => setKind(change.target.value === 'did_not' ? 'did_not' : 'did')}
            >
              <option value="did">Performed the event</option>
              <option value="did_not">Did not perform the event</option>
            </Select>
          </label>
          <label className={reportField}>
            Lookback in days
            <Input
              type="number"
              required
              min={1}
              max={90}
              value={withinDays}
              onChange={(change) => setWithinDays(change.target.value)}
            />
          </label>
          {kind === 'did' && (
            <label className={reportField}>
              Minimum event count
              <Input
                type="number"
                required
                min={1}
                max={1_000}
                value={minCount}
                onChange={(change) => setMinCount(change.target.value)}
              />
            </label>
          )}
        </div>
        {kind === 'did_not' && (
          <p className="text-xs text-muted-foreground">
            Accounts must have tracked activity in the last 30 days to qualify.
          </p>
        )}
        {name.trim() && !key && (
          <p className="text-xs text-status-critical" role="status">
            Use at least one letter A–Z or a number in the cohort name.
          </p>
        )}
        <Button size="sm" type="submit" busy={create.isPending} disabled={!key || !event}>
          Create cohort
        </Button>
        {create.isError && (
          <p className="text-sm text-status-critical" role="alert">
            {errorMessage(create.error)}
          </p>
        )}
      </form>
    </section>
  );
}
