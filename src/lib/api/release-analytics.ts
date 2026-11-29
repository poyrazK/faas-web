import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { api, unwrap } from './client';
import type { components, operations } from './schema';
import { useActiveOrg } from '@/lib/workspace';

export type AppReleaseChange = components['schemas']['AppChangeEvent'];
export type ReleaseObservation = components['schemas']['RouteHealthWindowEvidence'];

export type ObservationRange = { from: string; until: string };

type InvestigationQuery = operations['getRouteHealthInvestigation']['parameters']['query'];

export function useRouteLatencyInvestigation(
  slug: string,
  deployment: string,
  method: InvestigationQuery['method'],
  path: string
) {
  const org = useActiveOrg();
  return useQuery({
    queryKey: [
      'apps',
      slug,
      'route-health',
      deployment,
      'latency-investigation',
      org,
      method,
      path,
    ],
    retry: false,
    queryFn: ({ signal }) =>
      unwrap(
        api.GET('/v1/apps/{slug}/route-health/deployments/{deployment}/investigation', {
          headers: { 'X-Active-Org': org ?? '' },
          params: { path: { slug, deployment }, query: { method, path, signal: 'latency' } },
          signal,
        })
      ),
  });
}

export function useAppReleaseActivity(slug: string, range?: ObservationRange) {
  const org = useActiveOrg();
  return useQuery({
    queryKey: ['apps', slug, 'release-activity', org, range?.from, range?.until],
    enabled: Boolean(slug && range),
    retry: false,
    queryFn: ({ signal }) =>
      unwrap(
        api.GET('/v1/apps/{slug}/changes', {
          headers: { 'X-Active-Org': org ?? '' },
          params: { path: { slug }, query: { since: range?.from, until: range?.until } },
          signal,
        })
      ),
  });
}

export function useReleaseDecisions(slug: string, deployment: string) {
  const org = useActiveOrg();
  return useInfiniteQuery({
    queryKey: ['apps', slug, 'route-health', deployment, 'release-analytics', org],
    enabled: Boolean(slug && deployment),
    initialPageParam: undefined as string | undefined,
    staleTime: 15_000,
    retry: false,
    queryFn: ({ pageParam, signal }) =>
      unwrap(
        api.GET('/v1/apps/{slug}/route-health/deployments/{deployment}/history', {
          headers: { 'X-Active-Org': org ?? '' },
          params: { path: { slug, deployment }, query: { limit: 10, before: pageParam } },
          signal,
        })
      ),
    getNextPageParam: (page: components['schemas']['RouteHealthHistoryPage']) => page.next_cursor,
  });
}

export function useReleaseEfficiency(slug: string, deployment: string) {
  const org = useActiveOrg();
  return useQuery<components['schemas']['ReleaseEfficiencyResponse']>({
    queryKey: ['apps', slug, 'release-efficiency', deployment, org],
    retry: false,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === 'settling' ||
        status === 'incomplete_telemetry' ||
        status === 'metering_incomplete'
        ? 60_000
        : false;
    },
    queryFn: ({ signal }) =>
      unwrap(
        api.GET('/v1/apps/{slug}/deployments/{id}/efficiency', {
          headers: { 'X-Active-Org': org ?? '' },
          params: { path: { slug, id: deployment } },
          signal,
        })
      ),
  });
}
