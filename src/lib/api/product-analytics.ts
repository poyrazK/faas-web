import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from './client';
import { ApiError } from './errors';
import { retryPolicy } from './queries';
import type { components } from './schema';

export type FunnelQuery = components['schemas']['InsightFunnelRequest'];
export type EventSeries = components['schemas']['InsightEventSeries'];
export type SavedInsightResult = components['schemas']['SavedInsightResult'];
export type AnalyticsDashboard = components['schemas']['AnalyticsDashboard'];
export type AnalyticsDashboardCard = components['schemas']['AnalyticsDashboardCard'];
export type DashboardFixRetention = components['schemas']['AnalyticsDashboardFixRetention'];
export type DashboardRetentionFollowUp =
  components['schemas']['AnalyticsDashboardRetentionFollowUp'];
export type DashboardRetentionRecoveryTrend =
  components['schemas']['AnalyticsDashboardRetentionRecoveryTrend'];
export type RetentionFollowUpSelection = Pick<
  DashboardRetentionFollowUp,
  'cohort_id' | 'baseline_cohort_id'
>;
export type EventAccountsRequest = components['schemas']['InsightEventAccountsRequest'];
export type EventFilters = NonNullable<EventAccountsRequest['where']>;
export type EventAccount = components['schemas']['InsightEventAccount'];
export type AccountActivityEvent = components['schemas']['InsightAccountActivityEvent'];
export type AccountActivityWindow = Pick<
  components['schemas']['InsightAccountActivityPage'],
  'from' | 'until'
>;
export type EventPathsRequest = components['schemas']['InsightEventPathsRequest'];
export type EventPathBranch = components['schemas']['InsightEventPathBranch'];
export type EventPathsResult = components['schemas']['InsightEventPaths'];
export type EventPathAccountsRequest = components['schemas']['InsightEventPathAccountsRequest'];
export type EventPathAccount = components['schemas']['InsightEventPathAccount'];
export type FunnelResult = components['schemas']['InsightFunnel'];
export type FunnelPeriodComparison = components['schemas']['InsightFunnelPeriodComparison'];
export type FunnelReleaseComparisonEvidence =
  components['schemas']['FunnelReleaseComparisonEvidence'];
export type FunnelAlertSnapshot = components['schemas']['FunnelAlertSnapshot'];
export type FunnelAlertHistoryEntry = components['schemas']['FunnelAlertHistoryEntry'];
export type RetentionAlertSnapshot = components['schemas']['RetentionAlertSnapshot'];
export type FunnelPeriodSegments = components['schemas']['InsightFunnelPeriodSegments'];
export type FunnelAccountsRequest = components['schemas']['InsightFunnelAccountsRequest'];
export type FunnelAccount = components['schemas']['InsightFunnelAccount'];
export type FunnelDropOffQuery = Pick<
  components['schemas']['InsightFunnelDropOffRequest'],
  'funnel' | 'step'
>;
export type ReleaseFunnelDropOffQuery = components['schemas']['ReleaseFunnelDropOffRequest'];
export type ReleaseFunnelDropOffComparison =
  components['schemas']['ReleaseFunnelDropOffComparison'];
export type ReleaseRecovery = components['schemas']['ReleaseRecovery'];
export type ReleaseRecoveryDetail = components['schemas']['ReleaseRecoveryDetail'];
export type ReleaseRetentionCapture = components['schemas']['ReleaseRetentionCapture'];
export type ReleaseRetentionTarget = components['schemas']['ReleaseRetentionTarget'];
export type ReleaseRetentionAssessment = components['schemas']['ReleaseRetentionAssessment'];
export type ReleaseRecoveryValidation = components['schemas']['ReleaseRecoveryValidation'];
export type FixRetentionComparison = components['schemas']['ReleaseRecoveryValidationRetention'];
export type FixRetentionEvidence = components['schemas']['ReleaseRecoveryRetentionEvidence'];
export type FixRetentionSnapshot = components['schemas']['ReleaseRecoveryRetentionSnapshot'];
export type FixRetentionDays = FixRetentionEvidence['follow_up_days'];
export type FixRetentionSource = {
  review: string;
  recovery: string;
  activation: string;
  segment: number;
  savedDays?: FixRetentionDays;
};
export type ReleaseRecoveryValidationTarget =
  components['schemas']['ReleaseRecoveryValidationTarget'];
export type ReleaseRecoveryOutcome = 'recovered' | 'remaining';
export type ReleaseFunnelDropOffAccountQuery = Omit<
  components['schemas']['ReleaseFunnelDropOffAccountsRequest'],
  'after'
>;
export type RetentionQuery = components['schemas']['InsightRetentionRequest'];
export type RetentionResult = components['schemas']['InsightRetention'];
export type RetentionComparisonResult = components['schemas']['InsightRetentionComparison'];
export type RetentionAccountsRequest = components['schemas']['InsightRetentionAccountsRequest'];
export type RetentionAccount = components['schemas']['InsightRetentionAccount'];
export type SavedAccountCohort = components['schemas']['InsightSavedAccountCohort'];
export type LiveAnalyticsCohort = components['schemas']['InsightCohort'];
export type LiveAnalyticsCohortRequest = components['schemas']['InsightCohortRequest'];
export type RequestHealth = components['schemas']['InsightRequests'];
export type SavedInsight = components['schemas']['SavedInsight'];
export type SavedInsightAlert = components['schemas']['SavedInsightAlert'];
type SavedInsightRequest = components['schemas']['SavedInsightRequest'];
export type TrendSettings = components['schemas']['InsightTrendSettings'];
export type EventTrendMetric = Extract<TrendSettings['metric'], 'events' | 'units'>;
export type CohortComparisonMetric = Extract<TrendSettings['metric'], 'units' | 'cohort_percent'>;
export type EventPairMetric = Extract<TrendSettings['metric'], 'events' | 'units' | 'event_ratio'>;
export type TrendComparison = components['schemas']['InsightTrendComparison'];
export type TrendPeriodComparison = components['schemas']['InsightTrendPeriodComparison'];
export type TrendPeriodSeries = components['schemas']['InsightTrendPeriodSeries'];
export type ReleaseActivation = components['schemas']['ProjectReleaseActivation'];
export type TrendReleaseRequest = components['schemas']['InsightTrendReleaseRequest'];
export type TrendReleaseResult = components['schemas']['InsightTrendReleaseComparison'];
export type RetentionReleaseEvidence = components['schemas']['RetentionReleaseEvidence'];
export type FunnelReleaseMonitor = components['schemas']['FunnelReleaseMonitor'];
type FunnelReleaseMonitorSettings = components['schemas']['FunnelReleaseMonitorSettings'];
type ReleaseReviewRequest = components['schemas']['AnalyticsReleaseReviewRequest'];

export type Scope = { accountId: string; slug: string; environment: string; organization?: string };
export type Comparison = {
  query: FunnelQuery;
  rangeDays: number;
  flag: string;
  at: number;
  comparePrevious?: boolean;
  segmentProperty?: string;
};
export type RetentionRun = { query: RetentionQuery; rangeDays: number; at: number };
export type ProductReportDefinition = { range_days: number } & (
  | { kind: 'funnel'; funnel: FunnelQuery }
  | { kind: 'retention'; retention: RetentionQuery }
  | {
      kind: 'events';
      events: {
        event: string;
        interval: 'day' | 'week';
        trend: TrendSettings;
        where?: EventFilters;
      };
    }
);
export type ProductReportType = ProductReportDefinition['kind'];

const lookback = (rangeDays: number, at: number) => ({
  from: new Date(at - rangeDays * 86_400_000).toISOString(),
  until: new Date(at).toISOString(),
});
const path = ({ slug, environment, organization }: Scope) =>
  organization ? { slug, environment, organization } : { slug, environment };
const prefix = (scope: Scope) =>
  scope.organization
    ? '/v1/orgs/{organization}/projects/{slug}/environments/{environment}'
    : '/v1/projects/{slug}/environments/{environment}';

const keys = ({ accountId, slug, environment, organization }: Scope) =>
  ['product-analytics', accountId, organization ?? null, slug, environment] as const;

export function compareAnalyticsTimestamps(left: string, right: string) {
  const milliseconds = Date.parse(left) - Date.parse(right);
  if (milliseconds !== 0) return milliseconds;
  const remainder = (stamp: string) => stamp.match(/\.(\d{4,9})(?:Z|[+-]\d\d:\d\d)$/)?.[1];
  const belowMillisecond = (stamp: string) =>
    Number(remainder(stamp)?.slice(3).padEnd(6, '0') ?? 0);
  return belowMillisecond(left) - belowMillisecond(right);
}

function getReleaseActivationPage(
  scope: Scope,
  limit: number,
  before: string | undefined,
  signal: AbortSignal
) {
  return unwrap(
    api.GET(`${prefix(scope)}/release-sets/activations`, {
      params: { path: path(scope), query: { before, limit } },
      signal,
    })
  );
}

export function useFunnelReleaseActivations(scope: Scope) {
  return useInfiniteQuery({
    queryKey: [...keys(scope), 'funnel-release-activations'],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => getReleaseActivationPage(scope, 25, pageParam, signal),
    getNextPageParam: (page) => page.next_before,
    staleTime: 60_000,
    retry: retryPolicy,
  });
}

export function useTrendReleaseActivations(scope: Scope, range?: { from: string; until: string }) {
  return useQuery({
    queryKey: [...keys(scope), 'release-activations', range],
    enabled: Boolean(range),
    staleTime: 60_000,
    retry: retryPolicy,
    queryFn: async ({ signal }) => {
      if (!range) return [];
      const activations = new Map<string, ReleaseActivation>();
      const cursors = new Set<string>();
      let before: string | undefined;
      do {
        signal.throwIfAborted();
        const page = await getReleaseActivationPage(scope, 100, before, signal);
        const items = page.items ?? [];
        for (const item of items) {
          if (
            compareAnalyticsTimestamps(item.recorded_at, range.from) >= 0 &&
            compareAnalyticsTimestamps(item.recorded_at, range.until) < 0
          ) {
            activations.set(item.id, item);
          }
        }
        const oldest = items.at(-1);
        if (oldest && compareAnalyticsTimestamps(oldest.recorded_at, range.from) < 0) break;
        before = page.next_before;
        if (before) {
          if (cursors.has(before)) throw new Error('Release history returned a repeated page.');
          cursors.add(before);
        }
      } while (before);
      return [...activations.values()];
    },
  });
}

export function useTrendReleaseSet(scope: Scope, release: string) {
  return useQuery({
    queryKey: [...keys(scope), 'release-set', release],
    staleTime: 60_000,
    retry: retryPolicy,
    queryFn: ({ signal }) =>
      unwrap(
        api.GET(`${prefix(scope)}/release-sets/{release}`, {
          params: { path: { ...path(scope), release } },
          signal,
        })
      ),
  });
}

export function useTrendReleaseComparison(
  scope: Scope,
  request: TrendReleaseRequest,
  ready: boolean
) {
  return useQuery({
    queryKey: [...keys(scope), 'release-comparison', request],
    enabled: ready,
    staleTime: 60_000,
    retry: retryPolicy,
    queryFn: ({ signal }) =>
      unwrap(
        api.POST(`${prefix(scope)}/insights/events/release-comparison`, {
          params: { path: path(scope) },
          body: request,
          signal,
        })
      ),
  });
}

export function useProductEvents(scope: Scope) {
  return useQuery({
    queryKey: [...keys(scope), 'event-catalog'],
    queryFn: ({ signal }) =>
      unwrap(
        api.GET(`${prefix(scope)}/insights/event-catalog`, {
          params: { path: path(scope) },
          signal,
        })
      ),
    retry: retryPolicy,
  });
}

export function useAccountActivity(
  scope: Scope,
  customer: string,
  { from, until }: AccountActivityWindow,
  event?: string
) {
  return useInfiniteQuery({
    queryKey: [...keys(scope), 'account-activity', customer, from, until, event],
    initialPageParam: '',
    refetchOnWindowFocus: false,
    retry: retryPolicy,
    queryFn: ({ pageParam, signal }) =>
      unwrap(
        api.GET(`${prefix(scope)}/insights/accounts/{customer}/activity`, {
          params: {
            path: { ...path(scope), customer },
            query: { from, until, event, cursor: pageParam || undefined },
          },
          signal,
        })
      ),
    getNextPageParam: (last) => last.next_cursor || undefined,
  });
}

export function useEventTrend(
  scope: Scope,
  event: string,
  interval: 'day' | 'week',
  rangeDays: number,
  {
    property,
    values,
    freshOnMount,
    cohort,
    cohortVersion,
    where,
  }: {
    property?: string;
    values?: string[];
    freshOnMount?: boolean;
    cohort?: string;
    cohortVersion?: string;
    where?: EventFilters;
  } = {}
) {
  const seriesKey = [
    ...keys(scope),
    'event-trend',
    event,
    interval,
    rangeDays,
    property,
    cohort,
    cohortVersion,
    where,
  ] as const;
  return useQuery<{ series: EventSeries; requestedFrom: string }>({
    queryKey: [...seriesKey, values],
    enabled: event !== '' && property !== '',
    refetchOnMount: freshOnMount ? 'always' : true,
    placeholderData: (previous, query) =>
      property && seriesKey.every((part, index) => query?.queryKey[index] === part)
        ? previous
        : undefined,
    queryFn: async ({ signal }) => {
      const range = lookback(rangeDays, Date.now());
      const series = await unwrap(
        api.GET(`${prefix(scope)}/insights/events`, {
          params: {
            path: path(scope),
            query: {
              event,
              interval,
              align: 'calendar',
              unit: 'customer',
              ...(where
                ? { where: Object.entries(where).map(([key, value]) => key + ':' + value) }
                : {}),
              ...(cohort ? { cohort } : {}),
              ...(property
                ? { property, ...(values?.length ? { property_value: values } : {}) }
                : { include_properties: true }),
              ...range,
            },
          },
          signal,
        })
      );
      return { series, requestedFrom: range.from };
    },
    retry: retryPolicy,
  });
}

export function useTrendCohortComparison(
  scope: Scope,
  {
    event,
    interval,
    rangeDays,
    cohort,
    comparisonCohort,
    cohortVersion,
    comparisonVersion,
    freshOnMount,
    where,
  }: {
    event: string;
    interval: 'day' | 'week';
    rangeDays: number;
    cohort: string;
    comparisonCohort: string;
    cohortVersion?: string;
    where?: EventFilters;
    comparisonVersion?: string;
    freshOnMount: boolean;
  }
) {
  return useQuery({
    queryKey: [
      ...keys(scope),
      'trend-cohort-comparison',
      event,
      interval,
      rangeDays,
      cohort,
      comparisonCohort,
      cohortVersion,
      comparisonVersion,
      where,
    ],
    enabled: Boolean(event && cohort && comparisonCohort && cohort !== comparisonCohort),
    refetchOnMount: freshOnMount ? 'always' : true,
    queryFn: async ({ signal }) => {
      const range = lookback(rangeDays, Date.now());
      const comparison = await unwrap(
        api.POST(`${prefix(scope)}/insights/events/compare`, {
          params: { path: path(scope) },
          body: {
            event,
            interval,
            cohort,
            comparison_cohort: comparisonCohort,
            ...(where ? { where } : {}),
            ...range,
          },
          signal,
        })
      );
      return { comparison, requestedFrom: range.from };
    },
    retry: retryPolicy,
  });
}

export function useTrendEventPair(
  scope: Scope,
  {
    event,
    comparisonEvent,
    interval,
    rangeDays,
    cohort,
    cohortVersion,
    freshOnMount,
    where,
  }: {
    event: string;
    comparisonEvent: string;
    interval: 'day' | 'week';
    rangeDays: number;
    cohort: string;
    cohortVersion?: string;
    where?: EventFilters;
    freshOnMount: boolean;
  }
) {
  return useQuery({
    queryKey: [
      ...keys(scope),
      'trend-event-pair',
      event,
      comparisonEvent,
      interval,
      rangeDays,
      cohort,
      cohortVersion,
      where,
    ],
    enabled: Boolean(event && comparisonEvent && event !== comparisonEvent),
    refetchOnMount: freshOnMount ? 'always' : true,
    queryFn: async ({ signal }) => {
      const range = lookback(rangeDays, Date.now());
      const comparison = await unwrap(
        api.POST(`${prefix(scope)}/insights/events/pair`, {
          params: { path: path(scope) },
          body: {
            event,
            comparison_event: comparisonEvent,
            interval,
            ...(where ? { where } : {}),
            ...(cohort ? { cohort } : {}),
            ...range,
          },
          signal,
        })
      );
      return { comparison, requestedFrom: range.from };
    },
    retry: retryPolicy,
  });
}

function nextTrendPeriodDelay(interval: 'day' | 'week') {
  const now = Date.now();
  const next = new Date(now);
  const days = interval === 'day' ? 1 : (8 - next.getUTCDay()) % 7 || 7;
  next.setUTCDate(next.getUTCDate() + days);
  next.setUTCHours(0, 0, 0, 0);
  return next.getTime() - now + 1000;
}

export function useTrendPeriods(
  scope: Scope,
  {
    event,
    comparisonEvent,
    interval,
    rangeDays,
    cohort,
    cohortVersion,
    where,
  }: {
    event: string;
    comparisonEvent: string;
    interval: 'day' | 'week';
    rangeDays: number;
    cohort: string;
    cohortVersion?: string;
    where?: EventFilters;
  }
) {
  return useQuery({
    queryKey: [
      ...keys(scope),
      'trend-periods',
      event,
      comparisonEvent,
      interval,
      rangeDays,
      cohort,
      cohortVersion,
      where,
    ],
    enabled: Boolean(event),
    refetchOnMount: 'always',
    refetchInterval: () => nextTrendPeriodDelay(interval),
    queryFn: async ({ signal }) =>
      unwrap(
        api.POST(`${prefix(scope)}/insights/events/periods`, {
          params: { path: path(scope) },
          body: {
            event,
            interval,
            ...(where ? { where } : {}),
            range_days: rangeDays,
            ...(cohort ? { cohort } : {}),
            ...(comparisonEvent ? { comparison_event: comparisonEvent } : {}),
          },
          signal,
        })
      ),
    retry: retryPolicy,
  });
}

const liveCohortKey = (scope: Scope) => [...keys(scope), 'live-cohorts'] as const;

export function liveCohortRefreshing(cohort: LiveAnalyticsCohort) {
  return cohort.refreshed_at
    ? Date.parse(cohort.refresh_requested_at) > Date.parse(cohort.refreshed_at)
    : !cohort.refresh_error;
}

export function useLiveAnalyticsCohorts(scope: Scope, enabled = true) {
  return useQuery({
    queryKey: liveCohortKey(scope),
    enabled,
    queryFn: ({ signal }) =>
      unwrap(api.GET(`${prefix(scope)}/cohorts`, { params: { path: path(scope) }, signal })),
    refetchInterval: ({ state }) =>
      state.data?.cohorts?.some(liveCohortRefreshing) ? 3_000 : 60_000,
    retry: retryPolicy,
  });
}

export function useSaveLiveAnalyticsCohort(scope: Scope) {
  const cache = useQueryClient();
  const queryKey = liveCohortKey(scope);
  return useMutation({
    mutationFn: (input: LiveAnalyticsCohortRequest | { key: string; refresh: true }) =>
      'refresh' in input
        ? unwrap(
            api.POST(`${prefix(scope)}/cohorts/{key}/refresh`, {
              params: { path: { ...path(scope), key: input.key } },
            })
          )
        : unwrap(
            api.POST(`${prefix(scope)}/cohorts`, { params: { path: path(scope) }, body: input })
          ),
    onSuccess: (cohort) => {
      cache.setQueryData<components['schemas']['InsightCohortList']>(queryKey, (current) => ({
        cohorts: [...(current?.cohorts ?? []).filter(({ key }) => key !== cohort.key), cohort],
      }));
      void cache.invalidateQueries({ queryKey });
    },
  });
}

export function useSavedInsights(scope: Scope, enabled: boolean, freshOnMount = false) {
  return useQuery({
    queryKey: [...keys(scope), 'saved'],
    queryFn: ({ signal }) =>
      unwrap(
        api.GET(`${prefix(scope)}/insights/saved`, {
          params: { path: path(scope) },
          signal,
        })
      ),
    enabled,
    refetchOnMount: freshOnMount ? 'always' : true,
    refetchInterval: (query) =>
      query.state.data?.insights.some((report) => report.alert) ? 60_000 : false,
    retry: retryPolicy,
  });
}

export function useSavedInsightChannels(scope: Scope) {
  return useQuery({
    queryKey: [...keys(scope), 'notification-channels'],
    queryFn: ({ signal }) =>
      unwrap(
        api.GET(`${prefix(scope)}/insights/notification-channels`, {
          params: { path: path(scope) },
          signal,
        })
      ),
    retry: retryPolicy,
  });
}

const funnelReleaseMonitorKeys = (scope: Scope) =>
  [...keys(scope), 'funnel-release-monitor'] as const;

export function useFunnelReleaseMonitor(scope: Scope) {
  return useQuery({
    queryKey: funnelReleaseMonitorKeys(scope),
    queryFn: ({ signal }) =>
      unwrap(
        api.GET(`${prefix(scope)}/insights/funnel-release-monitor`, {
          params: { path: path(scope) },
          signal,
        })
      ),
    retry: retryPolicy,
  });
}

export function useUpdateFunnelReleaseMonitor(scope: Scope) {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (body: FunnelReleaseMonitorSettings | null) =>
      body
        ? unwrap(
            api.PUT(`${prefix(scope)}/insights/funnel-release-monitor`, {
              params: { path: path(scope) },
              body,
            })
          )
        : unwrap(
            api.DELETE(`${prefix(scope)}/insights/funnel-release-monitor`, {
              params: { path: path(scope) },
            })
          ).then(() => ({ monitor: null })),
    onSuccess: (result) => cache.setQueryData(funnelReleaseMonitorKeys(scope), result),
  });
}

export function useSavedFunnelAlertHistory(scope: Scope, report: string) {
  return useInfiniteQuery({
    queryKey: [...keys(scope), 'funnel-alert-history', report],
    initialPageParam: '',
    queryFn: ({ signal, pageParam }) =>
      unwrap(
        api.GET(`${prefix(scope)}/insights/saved/{key}/alert-history`, {
          params: {
            path: { ...path(scope), key: report },
            query: pageParam ? { before: pageParam } : undefined,
          },
          signal,
        })
      ),
    getNextPageParam: (page) => page.next_cursor,
    retry: retryPolicy,
    refetchInterval: (query) => ((query.state.data?.pages.length ?? 0) <= 1 ? 60_000 : false),
  });
}

export function useSavedFunnelAlert(scope: Scope, report: string, alertId: string) {
  return useQuery({
    queryKey: [...keys(scope), 'funnel-alert-snapshot', report, alertId],
    queryFn: ({ signal }) =>
      unwrap(
        api.GET(`${prefix(scope)}/insights/saved/{key}/alert-history/{alert_id}`, {
          params: { path: { ...path(scope), key: report, alert_id: alertId } },
          signal,
        })
      ),
    retry: retryPolicy,
  });
}

const savedRetentionAlertKey = (scope: Scope, report: string, alertId: string) =>
  [...keys(scope), 'retention-alert-snapshot', report, alertId] as const;

export function useSavedRetentionAlert(
  scope: Scope,
  report: string,
  alertId: string,
  { watchCloseouts = false } = {}
) {
  return useQuery({
    queryKey: savedRetentionAlertKey(scope, report, alertId),
    queryFn: ({ signal }) =>
      unwrap(
        api.GET(`${prefix(scope)}/insights/saved/{key}/retention-alert-history/{alert_id}`, {
          params: { path: { ...path(scope), key: report, alert_id: alertId } },
          signal,
        })
      ),
    retry: retryPolicy,
    staleTime: 60_000,
    refetchInterval: (query) =>
      watchCloseouts || query.state.data?.follow_ups?.some((followUp) => !followUp.result)
        ? 60_000
        : false,
  });
}

export function useSavedRetentionMissedAccounts(
  scope: Scope,
  report: string,
  alertId: string,
  segment: number
) {
  return useInfiniteQuery({
    queryKey: [...keys(scope), 'retention-alert-missed-accounts', report, alertId, segment],
    initialPageParam: '',
    refetchOnWindowFocus: false,
    retry: retryPolicy,
    queryFn: ({ pageParam, signal }) =>
      unwrap(
        api.GET(
          `${prefix(scope)}/insights/saved/{key}/retention-alert-history/{alert_id}/segments/{segment}/missed-accounts`,
          {
            params: {
              path: { ...path(scope), key: report, alert_id: alertId, segment },
              query: pageParam ? { after: pageParam } : undefined,
            },
            signal,
          }
        )
      ),
    getNextPageParam: (page) => page.next_cursor,
  });
}

export function useSaveRetentionFollowUpCohort(
  scope: Scope,
  report: string,
  alertId: string,
  segment: number
) {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (body: components['schemas']['SaveRetentionFollowUpRequest']) =>
      unwrap(
        api.POST(
          `${prefix(scope)}/insights/saved/{key}/retention-alert-history/{alert_id}/segments/{segment}/follow-up-cohort`,
          { params: { path: { ...path(scope), key: report, alert_id: alertId, segment } }, body }
        )
      ),
    onSuccess: () =>
      Promise.all([
        cache.invalidateQueries({ queryKey: [...keys(scope), 'saved-account-cohorts'] }),
        cache.invalidateQueries({ queryKey: savedRetentionAlertKey(scope, report, alertId) }),
      ]),
  });
}

export function useRetentionFollowUp(scope: Scope, cohortId: string) {
  return useQuery({
    queryKey: [...keys(scope), 'retention-follow-up', cohortId],
    queryFn: ({ signal }) =>
      unwrap(
        api.GET(`${prefix(scope)}/insights/saved-cohorts/{cohort_id}/retention-follow-up`, {
          params: { path: { ...path(scope), cohort_id: cohortId } },
          signal,
        })
      ),
    retry: retryPolicy,
    refetchInterval: (query) =>
      query.state.data && !query.state.data.finalized_at ? 60_000 : false,
  });
}

export function useFunnelAlertReleaseComparison(
  scope: Scope,
  report: string,
  alertId: string,
  activation: string
) {
  return useQuery({
    queryKey: [...keys(scope), 'funnel-alert-release-comparison', report, alertId, activation],
    queryFn: ({ signal }) =>
      unwrap(
        api.GET(
          `${prefix(scope)}/insights/saved/{key}/alert-history/{alert_id}/release-comparison/{activation}`,
          {
            params: { path: { ...path(scope), key: report, alert_id: alertId, activation } },
            signal,
          }
        )
      ),
    staleTime: 60_000,
    retry: retryPolicy,
  });
}

export function useSavedFunnelReleaseComparison(
  scope: Scope,
  report: SavedInsight,
  activation: string,
  segmentProperty: string,
  attempt: number
) {
  return useQuery({
    queryKey: [
      ...keys(scope),
      'saved-funnel-release-comparison',
      report.key,
      report.updated_at,
      activation,
      segmentProperty,
      attempt,
    ],
    enabled: Boolean(activation),
    queryFn: ({ signal }) =>
      unwrap(
        api.GET(`${prefix(scope)}/insights/saved/{key}/release-comparison/{activation}`, {
          params: {
            path: { ...path(scope), key: report.key, activation },
            query: segmentProperty ? { segment_property: segmentProperty } : undefined,
          },
          signal,
        })
      ),
    staleTime: 0,
    refetchOnWindowFocus: false,
    retry: retryPolicy,
  });
}

export function useEventAccounts(scope: Scope, request: Omit<EventAccountsRequest, 'after'>) {
  return useInfiniteQuery({
    queryKey: [...keys(scope), 'event-accounts', request],
    initialPageParam: '',
    refetchOnWindowFocus: false,
    retry: retryPolicy,
    queryFn: ({ pageParam, signal }) =>
      unwrap(
        api.POST(`${prefix(scope)}/insights/events/accounts`, {
          params: { path: path(scope) },
          body: { ...request, ...(pageParam ? { after: pageParam } : {}) },
          signal,
        })
      ),
    getNextPageParam: (page) => page.next_cursor,
  });
}

export function useEventPaths(scope: Scope, request: EventPathsRequest | null) {
  return useQuery({
    queryKey: [...keys(scope), 'event-paths', request],
    enabled: request !== null,
    refetchOnWindowFocus: false,
    retry: retryPolicy,
    queryFn: ({ signal }) => {
      if (!request) throw new Error('Choose a starting event.');
      return unwrap(
        api.POST(`${prefix(scope)}/insights/paths`, {
          params: { path: path(scope) },
          body: request,
          signal,
        })
      );
    },
  });
}

export function useEventPathAccounts(
  scope: Scope,
  request: Omit<EventPathAccountsRequest, 'after'>
) {
  return useInfiniteQuery({
    queryKey: [...keys(scope), 'event-path-accounts', request],
    initialPageParam: '',
    refetchOnWindowFocus: false,
    retry: retryPolicy,
    queryFn: ({ pageParam, signal }) =>
      unwrap(
        api.POST(`${prefix(scope)}/insights/paths/accounts`, {
          params: { path: path(scope) },
          body: { ...request, ...(pageParam ? { after: pageParam } : {}) },
          signal,
        })
      ),
    getNextPageParam: (page) => page.next_cursor,
  });
}

export function useAnalyticsFlags(scope: Scope, enabled: boolean) {
  return useQuery({
    queryKey: [...keys(scope), 'flags'],
    queryFn: ({ signal }) =>
      unwrap(
        api.GET(`${prefix(scope)}/flags`, {
          params: { path: path(scope) },
          signal,
        })
      ),
    enabled,
    retry: retryPolicy,
  });
}

export function useAnalyticsFlagVersions(scope: Scope, enabled: boolean) {
  return useQuery({
    queryKey: [...keys(scope), 'flag-versions'],
    queryFn: ({ signal }) =>
      unwrap(
        api.GET(`${prefix(scope)}/flags/versions`, {
          params: { path: path(scope) },
          signal,
        })
      ),
    enabled,
    retry: retryPolicy,
  });
}

export function useFunnelComparison(scope: Scope, comparison: Comparison | null) {
  return useQuery({
    queryKey: [...keys(scope), 'funnel', comparison],
    enabled: comparison !== null,
    refetchOnWindowFocus: false,
    retry: retryPolicy,
    queryFn: async ({ signal }) => {
      if (!comparison) throw new Error('Choose events for the funnel.');
      const { query, rangeDays, flag, at: now } = comparison;
      const requested = lookback(rangeDays, now);
      const healthRequest = flag
        ? unwrap(
            api.GET(`${prefix(scope)}/insights/requests`, {
              params: { path: path(scope), query: { flag, ...requested } },
              signal,
            })
          ).then(
            (data) => ({ data }),
            (error: unknown) => ({ error })
          )
        : undefined;
      const health = await healthRequest;
      const range =
        health && 'data' in health
          ? { from: health.data.from, until: health.data.until }
          : requested;
      const funnel = await unwrap(
        api.POST(`${prefix(scope)}/insights/funnel`, {
          params: { path: path(scope) },
          body: { ...query, ...range },
          signal,
        })
      );
      return { funnel, health, requestedFrom: requested.from };
    },
  });
}

export function useFunnelPeriods(scope: Scope, comparison: Comparison | null) {
  return useQuery({
    queryKey: [...keys(scope), 'funnel-periods', comparison],
    enabled: comparison !== null,
    refetchOnWindowFocus: false,
    retry: retryPolicy,
    queryFn: ({ signal }) => {
      if (!comparison) throw new Error('Choose events for the funnel.');
      return unwrap(
        api.POST(`${prefix(scope)}/insights/funnel/periods`, {
          params: { path: path(scope) },
          body: {
            funnel: comparison.query,
            range_days: comparison.rangeDays,
            ...(comparison.segmentProperty && { segment_property: comparison.segmentProperty }),
          },
          signal,
        })
      );
    },
  });
}

export function useRetention(scope: Scope, run: RetentionRun | null) {
  return useQuery({
    queryKey: [...keys(scope), 'retention', run],
    enabled: run !== null,
    refetchOnWindowFocus: false,
    retry: retryPolicy,
    queryFn: async ({ signal }) => {
      if (!run) throw new Error('Choose events for the retention report.');
      const range = lookback(run.rangeDays, run.at);
      const retention = await unwrap(
        api.POST(`${prefix(scope)}/insights/retention`, {
          params: { path: path(scope) },
          body: { ...run.query, ...range },
          signal,
        })
      );
      return { retention, requestedFrom: range.from };
    },
  });
}

export function useRetentionComparison(
  scope: Scope,
  run: (RetentionRun & { baselineCohortId: string }) | null
) {
  return useQuery({
    queryKey: [...keys(scope), 'retention-comparison', run],
    enabled: run !== null,
    refetchOnWindowFocus: false,
    retry: retryPolicy,
    queryFn: async ({ signal }) => {
      if (!run) throw new Error('Choose two account cohorts to compare.');
      const range = lookback(run.rangeDays, run.at);
      const comparison = await unwrap(
        api.POST(`${prefix(scope)}/insights/retention/compare`, {
          params: { path: path(scope) },
          body: {
            retention: { ...run.query, ...range },
            baseline_cohort_id: run.baselineCohortId,
          },
          signal,
        })
      );
      return { comparison, requestedFrom: range.from };
    },
  });
}

export function useFunnelAccounts(scope: Scope, request: Omit<FunnelAccountsRequest, 'after'>) {
  return useInfiniteQuery({
    queryKey: [...keys(scope), 'funnel-accounts', request],
    initialPageParam: '',
    refetchOnWindowFocus: false,
    retry: retryPolicy,
    queryFn: ({ pageParam, signal }) =>
      unwrap(
        api.POST(`${prefix(scope)}/insights/funnel/accounts`, {
          params: { path: path(scope) },
          body: { ...request, ...(pageParam ? { after: pageParam } : {}) },
          signal,
        })
      ),
    getNextPageParam: (page) => page.next_cursor,
  });
}

export function useFunnelDropOff(scope: Scope, request: FunnelDropOffQuery) {
  return useQuery({
    queryKey: [...keys(scope), 'funnel-drop-off', request],
    refetchOnWindowFocus: false,
    retry: retryPolicy,
    queryFn: ({ signal }) =>
      unwrap(
        api.POST(`${prefix(scope)}/insights/funnel/drop-off`, {
          params: { path: path(scope) },
          body: request,
          signal,
        })
      ),
  });
}

export function useFunnelDropOffAccounts(scope: Scope, request: FunnelDropOffQuery, event: string) {
  return useInfiniteQuery({
    queryKey: [...keys(scope), 'funnel-drop-off-accounts', request, event],
    initialPageParam: '',
    refetchOnWindowFocus: false,
    retry: retryPolicy,
    queryFn: async ({ pageParam, signal }) => {
      const result = await unwrap(
        api.POST(`${prefix(scope)}/insights/funnel/drop-off`, {
          params: { path: path(scope) },
          body: {
            ...request,
            accounts_for: event,
            ...(pageParam ? { after: pageParam } : {}),
          },
          signal,
        })
      );
      if (!result.account_page) throw new Error('The drop-off account list is unavailable.');
      return result.account_page;
    },
    getNextPageParam: (page) => page.next_cursor,
  });
}

export function useSavedAccountCohorts(scope: Scope, enabled: boolean, watchFollowUps = false) {
  return useQuery({
    queryKey: [...keys(scope), 'saved-account-cohorts'],
    queryFn: ({ signal }) =>
      unwrap(
        api.GET(`${prefix(scope)}/insights/saved-cohorts`, {
          params: { path: path(scope) },
          signal,
        })
      ),
    enabled,
    retry: retryPolicy,
    refetchInterval: ({ state }) =>
      watchFollowUps &&
      state.data?.cohorts.some(
        (cohort) => cohort.source.retention_follow_up && !cohort.retention_follow_up_result
      )
        ? 60_000
        : false,
  });
}

export function useSaveAccountCohort(scope: Scope) {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (body: components['schemas']['InsightSavedAccountCohortRequest']) =>
      unwrap(
        api.POST(`${prefix(scope)}/insights/saved-cohorts`, {
          params: { path: path(scope) },
          body,
        })
      ),
    onSuccess: () =>
      cache.invalidateQueries({ queryKey: [...keys(scope), 'saved-account-cohorts'] }),
  });
}

export function useRetentionAccounts(
  scope: Scope,
  request: Omit<RetentionAccountsRequest, 'after'>,
  reviewId?: string
) {
  return useInfiniteQuery({
    queryKey: [...keys(scope), 'retention-accounts', reviewId ?? null, request],
    initialPageParam: '',
    refetchOnWindowFocus: false,
    retry: retryPolicy,
    queryFn: ({ pageParam, signal }) => {
      const cursor = pageParam ? { after: pageParam } : {};
      if (reviewId) {
        return unwrap(
          api.POST(`${prefix(scope)}/insights/release-reviews/{review}/retention/accounts`, {
            params: { path: { ...path(scope), review: reviewId } },
            body: { breakdown: request.breakdown ?? '', outcome: request.outcome, ...cursor },
            signal,
          })
        );
      }
      return unwrap(
        api.POST(`${prefix(scope)}/insights/retention/accounts`, {
          params: { path: path(scope) },
          body: { ...request, ...cursor },
          signal,
        })
      );
    },
    getNextPageParam: (page) => page.next_cursor,
    select: (data) => ({
      ...data,
      pages: data.pages.map((page) => ({
        ...page,
        total: request.outcome === 'returned' ? page.returned : page.eligible - page.returned,
      })),
    }),
  });
}

export function useSaveInsight(scope: Scope) {
  const cache = useQueryClient();
  const queryKey = [...keys(scope), 'saved'];
  return useMutation({
    mutationFn: (input: SavedInsightRequest | { body: SavedInsightRequest; updatedAt: string }) =>
      'body' in input
        ? unwrap(
            api.PUT(`${prefix(scope)}/insights/saved/{key}`, {
              params: {
                path: { ...path(scope), key: input.body.key },
                query: { expected_updated_at: input.updatedAt },
              },
              body: input.body,
            })
          )
        : unwrap(
            api.POST(`${prefix(scope)}/insights/saved`, {
              params: { path: path(scope) },
              body: input,
            })
          ),
    onSuccess: (report) => {
      cache.setQueryData<components['schemas']['SavedInsightList']>(queryKey, (current) => ({
        insights: [...(current?.insights ?? []).filter((item) => item.key !== report.key), report],
      }));
      void cache.invalidateQueries({ queryKey });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === 'saved_insight_changed') {
        void cache.invalidateQueries({ queryKey });
      }
    },
  });
}

const dashboardKey = (scope: Scope) => [...keys(scope), 'dashboards'] as const;
const savedRunKey = (scope: Scope) => [...keys(scope), 'saved-run'] as const;
export const analyticsDashboardCardLimit = 12;

export function dashboardCards(board: AnalyticsDashboard): AnalyticsDashboardCard[] {
  return board.cards ?? board.report_keys.map((report_key) => ({ report_key }));
}

export function dashboardCardKey(card: AnalyticsDashboardCard) {
  if ('fix_retention' in card) {
    const { review, recovery, activation, segment, follow_up_days } = card.fix_retention;
    return `fix-retention/${review}/${recovery}/${activation}/${segment}/${follow_up_days}`;
  }
  if ('retention_follow_up' in card) {
    const { report_key, alert_id, cohort_id, baseline_cohort_id } = card.retention_follow_up;
    return `retention-follow-up/${report_key}/${alert_id}/${cohort_id}/${baseline_cohort_id}`;
  }
  if ('retention_recovery_trend' in card) {
    const { report_key, alert_id, cohort_id } = card.retention_recovery_trend;
    return `retention-recovery-trend/${report_key}/${alert_id}/${cohort_id}`;
  }
  return card.report_key;
}

export function useAnalyticsDashboards(scope: Scope) {
  return useQuery({
    queryKey: dashboardKey(scope),
    queryFn: ({ signal }) =>
      unwrap(
        api.GET(`${prefix(scope)}/insights/dashboards`, { params: { path: path(scope) }, signal })
      ),
    retry: retryPolicy,
    refetchOnMount: 'always',
  });
}

type DashboardUpdate = { dashboard: string; revision: number } & (
  { report_keys: string[] } | { cards: AnalyticsDashboardCard[] }
);

export function useSaveAnalyticsDashboard(scope: Scope) {
  const cache = useQueryClient();
  const queryKey = dashboardKey(scope);
  return useMutation({
    mutationFn: (input: { name: string } | DashboardUpdate) => {
      if ('dashboard' in input) {
        const { dashboard, ...body } = input;
        return unwrap(
          api.PUT(`${prefix(scope)}/insights/dashboards/{dashboard}`, {
            params: { path: { ...path(scope), dashboard } },
            body,
          })
        );
      }
      return unwrap(
        api.POST(`${prefix(scope)}/insights/dashboards`, {
          params: { path: path(scope) },
          body: { name: input.name },
        })
      );
    },
    onSuccess: (board) => {
      cache.setQueryData<components['schemas']['AnalyticsDashboardList']>(queryKey, (current) => ({
        dashboards: [...(current?.dashboards ?? []).filter(({ id }) => id !== board.id), board],
      }));
      void cache.invalidateQueries({ queryKey });
    },
    onError: () => {
      void cache.invalidateQueries({ queryKey });
    },
  });
}

export function useDashboardReport(scope: Scope, key: string) {
  return useQuery<SavedInsightResult>({
    queryKey: [...savedRunKey(scope), key],
    queryFn: async ({ signal }) => {
      const report = await unwrap(
        api.GET(`${prefix(scope)}/insights/saved/{key}/run`, {
          params: { path: { ...path(scope), key } },
          signal,
        })
      );
      if (typeof report === 'string')
        throw new Error('The saved report returned an unexpected format.');
      return report;
    },
    refetchOnMount: 'always',
    refetchInterval: ({ state }) => {
      const interval = state.data?.period_comparison?.current.events.interval;
      return interval ? nextTrendPeriodDelay(interval === 'week' ? 'week' : 'day') : false;
    },
    retry: retryPolicy,
  });
}

export function useRefreshAnalyticsDashboard(scope: Scope) {
  const cache = useQueryClient();
  const queryKey = (card: AnalyticsDashboardCard) => {
    if ('fix_retention' in card) {
      return retentionSnapshotKey(scope, card.fix_retention, card.fix_retention.follow_up_days);
    }
    if ('report_key' in card) return [...savedRunKey(scope), card.report_key];
    const ref =
      'retention_follow_up' in card ? card.retention_follow_up : card.retention_recovery_trend;
    return savedRetentionAlertKey(scope, ref.report_key, ref.alert_id);
  };
  return (cards: AnalyticsDashboardCard[]) =>
    Promise.all(
      cards.map((card) => cache.invalidateQueries({ queryKey: queryKey(card), exact: true }))
    );
}

const releaseReviewKeys = (scope: Scope) => [...keys(scope), 'release-reviews'] as const;

export function useReleaseReviews(scope: Scope) {
  return useQuery({
    queryKey: releaseReviewKeys(scope),
    queryFn: ({ signal }) =>
      unwrap(
        api.GET(`${prefix(scope)}/insights/release-reviews`, {
          params: { path: path(scope) },
          signal,
        })
      ),
    retry: retryPolicy,
  });
}

export function useReleaseReview(scope: Scope, review: string) {
  return useQuery({
    queryKey: [...releaseReviewKeys(scope), review],
    queryFn: ({ signal }) =>
      unwrap(
        api.GET(`${prefix(scope)}/insights/release-reviews/{review}`, {
          params: { path: { ...path(scope), review } },
          signal,
        })
      ),
    staleTime: Infinity,
    retry: retryPolicy,
  });
}

export function useReleaseFunnelDropOff(
  scope: Scope,
  review: string,
  request: ReleaseFunnelDropOffQuery
) {
  return useQuery({
    queryKey: [...releaseReviewKeys(scope), review, 'funnel-drop-off', request],
    refetchOnWindowFocus: false,
    retry: retryPolicy,
    queryFn: ({ signal }) =>
      unwrap(
        api.POST(`${prefix(scope)}/insights/release-reviews/{review}/funnel/drop-off`, {
          params: { path: { ...path(scope), review } },
          body: request,
          signal,
        })
      ),
  });
}

export function useReleaseFunnelDropOffAccounts(
  scope: Scope,
  review: string,
  request: ReleaseFunnelDropOffAccountQuery
) {
  return useInfiniteQuery({
    queryKey: [...releaseReviewKeys(scope), review, 'funnel-drop-off-accounts', request],
    initialPageParam: '',
    refetchOnWindowFocus: false,
    retry: retryPolicy,
    queryFn: ({ pageParam, signal }) =>
      unwrap(
        api.POST(`${prefix(scope)}/insights/release-reviews/{review}/funnel/drop-off/accounts`, {
          params: { path: { ...path(scope), review } },
          body: { ...request, ...(pageParam ? { after: pageParam } : {}) },
          signal,
        })
      ),
    getNextPageParam: (page) => page.next_cursor,
  });
}

const releaseRecoveryKeys = (scope: Scope, review: string) =>
  [...releaseReviewKeys(scope), review, 'recoveries'] as const;

export function useReleaseRecoveries(scope: Scope, review: string) {
  return useQuery({
    queryKey: releaseRecoveryKeys(scope, review),
    queryFn: ({ signal }) =>
      unwrap(
        api.GET(`${prefix(scope)}/insights/release-reviews/{review}/recoveries`, {
          params: { path: { ...path(scope), review } },
          signal,
        })
      ),
    retry: retryPolicy,
  });
}

export function useReleaseRecovery(scope: Scope, review: string, recovery: string) {
  return useQuery({
    queryKey: [...releaseRecoveryKeys(scope, review), recovery],
    queryFn: ({ signal }) =>
      unwrap(
        api.GET(`${prefix(scope)}/insights/release-reviews/{review}/recoveries/{recovery}`, {
          params: { path: { ...path(scope), review, recovery } },
          signal,
        })
      ),
    refetchInterval: ({ state }) => {
      const {
        progress,
        validation_schedule: validation,
        retention_captures: captures,
      } = state.data ?? {};
      if (progress && progress.status !== 'expired' && !progress.finalized_at) return 60_000;
      const dates = (captures ?? [])
        .filter((capture) => capture.status === 'scheduled')
        .map((capture) => Date.parse(capture.ready_at));
      if (validation?.status === 'scheduled') {
        dates.push(validation.ready_at ? Date.parse(validation.ready_at) : Date.now());
      }
      if (!dates.length) return false;
      const untilReady = Math.min(...dates) - Date.now();
      return Math.max(60_000, Math.min(300_000, untilReady));
    },
    retry: retryPolicy,
  });
}

export function useReleaseRecoveryValidationSetup(
  scope: Scope,
  review: string,
  recovery: string,
  activation: string
) {
  return useQuery({
    queryKey: [...releaseRecoveryKeys(scope, review), recovery, 'validation-setup', activation],
    queryFn: ({ signal }) =>
      unwrap(
        api.GET(`${prefix(scope)}/insights/release-reviews/{review}/recoveries/{recovery}`, {
          params: {
            path: { ...path(scope), review, recovery },
            query: { validation_activation_id: activation },
          },
          signal,
        })
      ),
    select: (detail) => detail.validation_setup,
    enabled: Boolean(activation),
    retry: retryPolicy,
  });
}

export function useReleaseRecoveryAccounts(
  scope: Scope,
  review: string,
  recovery: string,
  activation: string,
  observedUntil: string,
  outcome: ReleaseRecoveryOutcome
) {
  return useInfiniteQuery({
    queryKey: [
      ...releaseRecoveryKeys(scope, review),
      recovery,
      'accounts',
      activation,
      observedUntil,
      outcome,
    ],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) =>
      unwrap(
        api.GET(
          `${prefix(scope)}/insights/release-reviews/{review}/recoveries/{recovery}/accounts`,
          {
            params: {
              path: { ...path(scope), review, recovery },
              query: {
                activation_id: activation,
                observed_until: observedUntil,
                outcome,
                after: pageParam,
              },
            },
            signal,
          }
        )
      ),
    getNextPageParam: (page) => page.next_cursor,
    refetchOnWindowFocus: false,
    retry: retryPolicy,
  });
}

export function useReleaseRecoveryValidationAccounts(
  scope: Scope,
  review: string,
  recovery: string,
  activation: string,
  segment: number
) {
  return useInfiniteQuery({
    queryKey: [
      ...releaseRecoveryKeys(scope, review),
      recovery,
      'validation-accounts',
      activation,
      segment,
    ],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) =>
      unwrap(
        api.GET(
          `${prefix(scope)}/insights/release-reviews/{review}/recoveries/{recovery}/validation/accounts`,
          {
            params: {
              path: { ...path(scope), review, recovery },
              query: { activation_id: activation, segment_index: segment, after: pageParam },
            },
            signal,
          }
        )
      ),
    getNextPageParam: (page) => page.next_cursor,
    gcTime: 0,
    refetchOnWindowFocus: false,
    retry: retryPolicy,
  });
}

export function useSaveReleaseRecoveryValidationCohort(
  scope: Scope,
  review: string,
  recovery: string,
  activation: string,
  segment: number
) {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (name: string) =>
      unwrap(
        api.POST(
          `${prefix(scope)}/insights/release-reviews/{review}/recoveries/{recovery}/validation/accounts/cohort`,
          {
            params: { path: { ...path(scope), review, recovery } },
            body: { name, activation_id: activation, segment_index: segment },
          }
        )
      ),
    onSuccess: () =>
      cache.invalidateQueries({ queryKey: [...keys(scope), 'saved-account-cohorts'] }),
  });
}

export function useReleaseRecoveryValidationRetention(
  scope: Scope,
  { review, recovery, activation, segment }: FixRetentionSource,
  days: FixRetentionComparison['follow_up_days']
) {
  return useInfiniteQuery({
    queryKey: [
      ...releaseRecoveryKeys(scope, review),
      recovery,
      'validation-retention',
      activation,
      segment,
      days,
    ],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) =>
      unwrap(
        api.GET(
          `${prefix(scope)}/insights/release-reviews/{review}/recoveries/{recovery}/validation/retention`,
          {
            params: {
              path: { ...path(scope), review, recovery },
              query: {
                activation_id: activation,
                segment_index: segment,
                follow_up_days: days,
                ...(pageParam ? { after: pageParam } : {}),
              },
            },
            signal,
          }
        )
      ),
    getNextPageParam: (lastPage) => lastPage.next_overlap_cursor,
    refetchOnWindowFocus: false,
    retry: retryPolicy,
  });
}

const retentionSnapshotPath = (scope: Scope) =>
  `${prefix(scope)}/insights/release-reviews/{review}/recoveries/{recovery}/validation/retention/snapshot` as const;

const retentionSnapshotParams = (
  scope: Scope,
  source: FixRetentionSource,
  days: FixRetentionDays
) => ({
  path: { ...path(scope), review: source.review, recovery: source.recovery },
  query: { activation_id: source.activation, segment_index: source.segment, follow_up_days: days },
});

const retentionSnapshotKey = (scope: Scope, source: FixRetentionSource, days: FixRetentionDays) =>
  [
    ...releaseRecoveryKeys(scope, source.review),
    source.recovery,
    'retention-snapshot',
    source.activation,
    source.segment,
    days,
  ] as const;

export function useFixRetentionSnapshot(
  scope: Scope,
  source: FixRetentionSource,
  days: FixRetentionDays
) {
  return useQuery({
    queryKey: retentionSnapshotKey(scope, source, days),
    queryFn: ({ signal }) =>
      unwrap(
        api.GET(retentionSnapshotPath(scope), {
          params: retentionSnapshotParams(scope, source, days),
          signal,
        })
      ),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    retry: retryPolicy,
  });
}

export function useSaveFixRetentionSnapshot(scope: Scope, source: FixRetentionSource) {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: ({
      days,
      ...body
    }: components['schemas']['SaveReleaseRecoveryRetentionSnapshotRequest'] & {
      days: FixRetentionDays;
    }) =>
      unwrap(
        api.PUT(retentionSnapshotPath(scope), {
          params: retentionSnapshotParams(scope, source, days),
          body,
        })
      ),
    onSuccess: (snapshot, { days }) => {
      void cache.invalidateQueries({
        queryKey: releaseRecoveryKeys(scope, source.review),
        refetchType: 'none',
      });
      cache.setQueryData(retentionSnapshotKey(scope, source, days), snapshot);
    },
  });
}

export function useScheduleFixRetentionCapture(scope: Scope, source: FixRetentionSource) {
  const cache = useQueryClient();
  const detailKey = [...releaseRecoveryKeys(scope, source.review), source.recovery];
  return useMutation({
    mutationFn: ({ days, target }: { days: FixRetentionDays; target?: ReleaseRetentionTarget }) =>
      unwrap(
        api.PUT(
          `${prefix(scope)}/insights/release-reviews/{review}/recoveries/{recovery}/validation/retention/schedule`,
          {
            params: retentionSnapshotParams(scope, source, days),
            ...(target && { body: { target } }),
          }
        )
      ),
    onSuccess: (capture) => {
      cache.setQueryData<ReleaseRecoveryDetail>(
        detailKey,
        (current) =>
          current && {
            ...current,
            retention_captures: [
              ...(current.retention_captures ?? []).filter(
                (existing) =>
                  existing.activation_id !== capture.activation_id ||
                  existing.segment_index !== capture.segment_index ||
                  existing.follow_up_days !== capture.follow_up_days
              ),
              capture,
            ],
          }
      );
      void cache.invalidateQueries({ queryKey: detailKey, exact: true });
    },
  });
}

export function useCreateReleaseRecovery(scope: Scope, review: string) {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (body: components['schemas']['CreateReleaseRecoveryRequest']) =>
      unwrap(
        api.POST(`${prefix(scope)}/insights/release-reviews/{review}/recoveries`, {
          params: { path: { ...path(scope), review } },
          body,
        })
      ),
    onSuccess: () => {
      void cache.invalidateQueries({ queryKey: releaseRecoveryKeys(scope, review), exact: true });
      void cache.invalidateQueries({ queryKey: [...keys(scope), 'saved-account-cohorts'] });
    },
  });
}

export function useValidateReleaseRecoveryFix(scope: Scope, review: string, recovery: string) {
  const cache = useQueryClient();
  const detailKey = [...releaseRecoveryKeys(scope, review), recovery];
  return useMutation({
    mutationFn: (activation: string) =>
      unwrap(
        api.POST(
          `${prefix(scope)}/insights/release-reviews/{review}/recoveries/{recovery}/validation`,
          {
            params: { path: { ...path(scope), review, recovery } },
            body: { activation_id: activation },
          }
        )
      ),
    onSuccess: (result, activation) => {
      if ('ready_at' in result) return;
      cache.setQueryData<ReleaseRecoveryDetail>(detailKey, (current) =>
        current?.fix?.id === activation
          ? { ...current, validation: result, validation_schedule: { status: 'ready' } }
          : current
      );
      void cache.invalidateQueries({ queryKey: detailKey, exact: true });
      void cache.invalidateQueries({ queryKey: releaseRecoveryKeys(scope, review), exact: true });
      void cache.invalidateQueries({ queryKey: [...detailKey, 'validation-setup', activation] });
    },
  });
}

export function useSetReleaseRecoveryFix(scope: Scope, review: string, recovery: string) {
  const cache = useQueryClient();
  const detailKey = [...releaseRecoveryKeys(scope, review), recovery];
  return useMutation({
    mutationFn: (body: components['schemas']['SetReleaseRecoveryFixRequest']) =>
      unwrap(
        api.PUT(`${prefix(scope)}/insights/release-reviews/{review}/recoveries/{recovery}/fix`, {
          params: { path: { ...path(scope), review, recovery } },
          body,
        })
      ),
    onSuccess: async (result, { activation_id }) => {
      cache.setQueryData(detailKey, result);
      void cache.invalidateQueries({ queryKey: releaseRecoveryKeys(scope, review), exact: true });
      void cache.invalidateQueries({ queryKey: [...detailKey, 'validation-setup', activation_id] });
      await cache.invalidateQueries({ queryKey: detailKey, exact: true });
    },
  });
}

export function useCreateReleaseReview(scope: Scope) {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (body: ReleaseReviewRequest) =>
      unwrap(
        api.POST(`${prefix(scope)}/insights/release-reviews`, {
          params: { path: path(scope) },
          body,
        })
      ),
    onSuccess: (review) => {
      cache.setQueryData([...releaseReviewKeys(scope), review.id], review);
      void cache.invalidateQueries({ queryKey: releaseReviewKeys(scope), exact: true });
    },
  });
}

export function useSaveFunnelReleaseComparison(
  scope: Scope,
  report: string,
  activation: string,
  alertId?: string
) {
  const cache = useQueryClient();
  const params = { ...path(scope), key: report, activation };
  return useMutation({
    mutationFn: (token: string) => {
      if (alertId) {
        return unwrap(
          api.POST(
            `${prefix(scope)}/insights/saved/{key}/alert-history/{alert_id}/release-comparison/{activation}`,
            { params: { path: { ...params, alert_id: alertId } }, body: { save_token: token } }
          )
        );
      }
      return unwrap(
        api.POST(`${prefix(scope)}/insights/saved/{key}/release-comparison/{activation}`, {
          params: { path: params },
          body: { save_token: token },
        })
      );
    },
    onSuccess: (review) => {
      cache.setQueryData([...releaseReviewKeys(scope), review.id], review);
      void cache.invalidateQueries({ queryKey: releaseReviewKeys(scope), exact: true });
    },
  });
}
