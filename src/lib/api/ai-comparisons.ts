import { api, unwrap } from './client';
import type { components } from './schema';

type S = components['schemas'];
export type Comparison = S['AIComparison'];
export type ComparisonInput = S['AIComparisonRequest'];
export type ModelRoute = S['OutboundAIRoute'];
export type CanarySettings = S['PutOutboundAIRouteCanaryRequest'];
export type CanaryStatus = S['OutboundAIRouteCanaryStatus'];

// Keep fixtures and answers out of the shared query and mutation caches.
export function compare(route: string, body: ComparisonInput) {
  return unwrap(
    api.POST('/v1/outbound/ai-routes/{route}/comparisons', { params: { path: { route } }, body })
  );
}
export function comparisonStatus(route: string, comparison: string, signal: AbortSignal) {
  return unwrap(
    api.GET('/v1/outbound/ai-routes/{route}/comparisons/{comparison}', {
      params: { path: { route, comparison } },
      signal,
    })
  );
}
export function canaryStatus(route: string, signal: AbortSignal) {
  return unwrap(
    api.GET('/v1/outbound/ai-routes/{route}/canary', { params: { path: { route } }, signal })
  );
}
export async function changeCanary(route: string, action: CanarySettings | 'stop' | 'promote') {
  const params = { path: { route } };
  if (action === 'stop')
    return unwrap(api.DELETE('/v1/outbound/ai-routes/{route}/canary', { params }));
  if (action === 'promote')
    return unwrap(api.POST('/v1/outbound/ai-routes/{route}/canary/promote', { params }));
  return unwrap(api.PUT('/v1/outbound/ai-routes/{route}/canary', { params, body: action }));
}
