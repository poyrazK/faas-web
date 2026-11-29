import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/lib/auth';
import { useActiveOrg, useWorkspaceBound } from '@/lib/workspace';
import { api, unwrap } from './client';
import type { components } from './schema';

export type RouteMonitorIncident = components['schemas']['RouteMonitorIncident'];
export type RouteMonitorFinding = components['schemas']['RouteMonitorFinding'];

export function useRouteMonitorIncidents(slug: string) {
  const org = useActiveOrg();
  return useQuery({
    queryKey: ['apps', slug, 'route-monitor', org, 'incidents'],
    queryFn: ({ signal }) =>
      unwrap(
        api.GET('/v1/apps/{slug}/route-monitor/incidents', {
          headers: { 'X-Active-Org': org ?? '' },
          params: { path: { slug }, query: { limit: 5 } },
          signal,
        })
      ),
    retry: false,
  });
}

export function useRouteMonitorIncident(slug: string, incident: string) {
  const org = useActiveOrg();
  return useQuery({
    queryKey: ['apps', slug, 'route-monitor', org, 'incident', incident],
    queryFn: ({ signal }) =>
      unwrap(
        api.GET('/v1/apps/{slug}/route-monitor/incidents/{incident}', {
          headers: { 'X-Active-Org': org ?? '' },
          params: { path: { slug, incident } },
          signal,
        })
      ),
    retry: false,
  });
}

export type RouteMonitorRegressionShadow = components['schemas']['RouteMonitorRegressionShadow'];

export function useRouteMonitorRegressionShadow(slug: string) {
  const org = useActiveOrg();
  return useQuery({
    queryKey: ['apps', slug, 'route-monitor', org, 'report'],
    queryFn: ({ signal }) =>
      unwrap(
        api.GET('/v1/apps/{slug}/route-monitor/report', {
          headers: { 'X-Active-Org': org ?? '' },
          params: { path: { slug } },
          signal,
        })
      ),
    select: (report) => report.regression_shadow,
    refetchInterval: 60_000,
    retry: false,
  });
}

export type RouteMonitorRegressionIncident =
  components['schemas']['RouteMonitorRegressionIncident'];
export type WorkspaceRouteRegression = components['schemas']['WorkspaceRouteRegression'];

export type WorkspaceRouteRegressionOutcome = NonNullable<WorkspaceRouteRegression['outcome']>;
export type WorkspaceRouteRegressionFilters = {
  app?: string;
  route?: string;
  release?: string;
  affected_release?: string;
  outcome?: WorkspaceRouteRegressionOutcome;
  offset?: number;
};

export function useWorkspaceRouteRegressions(
  project: string | null,
  filters?: WorkspaceRouteRegressionFilters
) {
  const { account } = useAuth();
  const org = useActiveOrg();
  const bound = useWorkspaceBound(account?.id);
  return useQuery({
    queryKey: ['analytics', 'route-regressions', account?.id, org, project, filters],
    enabled: Boolean(account?.id && bound),
    queryFn: ({ signal }) =>
      unwrap(
        api.GET('/v1/analytics/route-regressions', {
          headers: { 'X-Active-Org': org ?? '' },
          params: {
            query: {
              project: project ?? undefined,
              ...(filters && { view: 'history', ...filters }),
            },
          },
          signal,
        })
      ),
    refetchInterval: 60_000,
    retry: false,
  });
}

export function useSavedRouteRegression(slug: string, incident: string, customerDetails = false) {
  const org = useActiveOrg();
  return useQuery({
    queryKey: [
      'apps',
      slug,
      'route-monitor',
      org,
      'regression-evidence',
      incident,
      customerDetails,
    ],
    queryFn: ({ signal }) =>
      unwrap(
        api.GET('/v1/apps/{slug}/route-monitor/regressions/{incident}', {
          headers: { 'X-Active-Org': org ?? '' },
          params: {
            path: { slug, incident },
            query: customerDetails ? { customer_details: true } : undefined,
          },
          signal,
        })
      ),
    refetchInterval: (query) => {
      const evidence = query.state.data;
      if (!evidence) return false;
      if (evidence.rollback) {
        return evidence.rollback.status === 'waiting' || evidence.rollback.follow_up_pending
          ? 60_000
          : false;
      }
      const latest = (evidence.updates.at(-1) ?? evidence.first).incident;
      if (latest.status !== 'open') return false;
      if (!evidence.superseded_at) return 60_000;
      const afterCutover = Date.now() - Date.parse(evidence.superseded_at);
      return evidence.superseded_by_deployment_id && afterCutover < 5_400_000 ? 60_000 : false;
    },
    retry: false,
  });
}
