import { useMutation } from '@tanstack/react-query';
import { api, unwrap } from './client';
import type { components } from './schema';

export type CacheCheckMethod = NonNullable<components['schemas']['CacheCheckRequest']['method']>;
export type CacheCheckResult = components['schemas']['CacheCheckResult'];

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
