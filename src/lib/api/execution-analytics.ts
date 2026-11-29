import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/lib/auth';
import { useActiveOrg, useWorkspaceBound } from '@/lib/workspace';
import { api, unwrap } from './client';
import type { ObservationRange } from './release-analytics';
import type { components, paths } from './schema';

export type RequestExecutionCohort = components['schemas']['RequestExecutionCohort'];
export type RequestExecutionPaths = components['schemas']['RequestExecutionPathsResponse'];
type ExecutionQuery = NonNullable<
  paths['/v1/apps/{slug}/analytics/execution-paths']['get']['parameters']['query']
>;

export function useAppExecutionPaths(
  slug: string,
  range: ObservationRange | undefined,
  budget: number,
  route?: string,
  method?: ExecutionQuery['method'],
  deployment?: string,
  matchedMinutes?: string[]
) {
  const org = useActiveOrg();
  return useQuery({
    queryKey: [
      'apps',
      slug,
      'execution-paths',
      org,
      range?.from,
      range?.until,
      budget,
      route,
      method,
      deployment,
      matchedMinutes,
    ],
    enabled: Boolean(slug && range),
    queryFn: ({ signal }) =>
      unwrap(
        api.GET('/v1/apps/{slug}/analytics/execution-paths', {
          headers: { 'X-Active-Org': org ?? '' },
          params: {
            path: { slug },
            query: {
              since: range?.from,
              until: range?.until,
              budget_ms: budget,
              route,
              method,
              deployment_id: deployment,
              matched_minute: matchedMinutes,
            },
          },
          signal,
        })
      ),
    retry: false,
  });
}

export type ExecutionPathHistory = components['schemas']['ExecutionPathHistoryResponse'];
export type ExecutionPathHistoryWindow = components['schemas']['ExecutionPathHistoryWindow'];
export type ExecutionPathHistoryStats = components['schemas']['ExecutionPathHistoryStats'];

export function useAppExecutionPathHistory(
  slug: string,
  route: string,
  method: NonNullable<ExecutionQuery['method']>,
  budget: number,
  until?: string
) {
  const org = useActiveOrg();
  return useQuery({
    queryKey: ['apps', slug, 'execution-path-history', org, route, method, budget, until],
    queryFn: ({ signal }) =>
      unwrap(
        api.GET('/v1/apps/{slug}/analytics/execution-path-history', {
          headers: { 'X-Active-Org': org ?? '' },
          params: { path: { slug }, query: { route, method, budget_ms: budget, until } },
          signal,
        })
      ),
    retry: false,
    staleTime: 60_000,
  });
}

export type SlowRoutesResponse = components['schemas']['SlowRoutesResponse'];
export type RegressionImpactResponse = components['schemas']['RegressionImpactResponse'];

export function useSlowRoutes(
  window: '1h' | '6h' | 'regression_impact',
  budget: number,
  project: string | null
) {
  const { account } = useAuth();
  const org = useActiveOrg();
  const bound = useWorkspaceBound(account?.id);
  return useQuery({
    queryKey: ['analytics', 'slow-routes', account?.id, org, project, window, budget],
    enabled: Boolean(account?.id && bound),
    queryFn: ({ signal }) =>
      unwrap(
        api.GET('/v1/analytics/slow-routes', {
          headers: { 'X-Active-Org': org ?? '' },
          params: {
            query: {
              ...(window === 'regression_impact' ? { view: window } : { since: window }),
              budget_ms: budget,
              project: project ?? undefined,
            },
          },
          signal,
        })
      ),
    retry: false,
    refetchOnWindowFocus: false,
  });
}
