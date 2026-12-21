import { useMutation } from '@tanstack/react-query';
import { api, unwrap } from './client';
import type { components } from './schema';

export type CacheCheckMethod = NonNullable<components['schemas']['CacheCheckRequest']['method']>;
export type CacheCheckResult = components['schemas']['CacheCheckResult'];
export type CacheInspectResult = components['schemas']['CacheInspectResult'];

export function cachedVersionComparison(result: CacheInspectResult, expected?: string) {
  if (!expected || (result.state !== 'fresh' && result.state !== 'stale')) return undefined;
  if (!result.content_version) return 'unknown';
  return result.content_version === expected ? 'match' : 'mismatch';
}

export function useCheckEdgeRuleCache(slug: string, id: string) {
  return useMutation({
    mutationFn: (body: components['schemas']['CacheCheckRequest']) =>
      unwrap(
        api.POST('/v1/apps/{slug}/edge-rules/{id}/cache-check', {
          params: { path: { slug, id } },
          body,
        })
      ),
  });
}

export function useInspectEdgeRuleCache(slug: string, id: string) {
  return useMutation({
    mutationFn: (body: components['schemas']['CacheInspectRequest']) =>
      unwrap(
        api.POST('/v1/apps/{slug}/edge-rules/{id}/cache-inspect', {
          params: { path: { slug, id } },
          body,
        })
      ),
  });
}
