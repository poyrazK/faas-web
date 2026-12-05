import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from './client';
import type { components } from './schema';

export type CacheSavedCheck = components['schemas']['CacheSavedCheck'];
type CacheSavedCheckRequest = components['schemas']['CacheSavedCheckRequest'];

const savedChecksKey = (slug: string, accountId: string) =>
  ['apps', slug, 'cache-saved-checks', accountId] as const;

export function useCacheSavedChecks(slug: string, accountId: string) {
  return useQuery({
    queryKey: savedChecksKey(slug, accountId),
    queryFn: ({ signal }) =>
      unwrap(api.GET('/v1/apps/{slug}/cache-saved-checks', { params: { path: { slug } }, signal })),
    retry: false,
  });
}

export function useCreateCacheSavedCheck(slug: string, accountId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: CacheSavedCheckRequest) =>
      unwrap(api.POST('/v1/apps/{slug}/cache-saved-checks', { params: { path: { slug } }, body })),
    onSuccess: () => client.invalidateQueries({ queryKey: savedChecksKey(slug, accountId) }),
  });
}

export function useSaveCacheCheckFromReceipt(slug: string, ruleId: string, accountId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      receiptId,
      body,
    }: {
      receiptId: string;
      body: components['schemas']['CacheRefreshSaveCheckRequest'];
    }) =>
      unwrap(
        api.POST('/v1/apps/{slug}/edge-rules/{id}/cache-refresh/{receipt_id}/save-check', {
          params: { path: { slug, id: ruleId, receipt_id: receiptId } },
          body,
        })
      ),
    onSuccess: (result) => {
      if (!result.confirmation_required) {
        return client.invalidateQueries({ queryKey: savedChecksKey(slug, accountId) });
      }
    },
  });
}

export function useRunCacheSavedCheck(slug: string, accountId: string) {
  const client = useQueryClient();
  const key = savedChecksKey(slug, accountId);
  return useMutation({
    mutationFn: ({ id, allGateways }: { id: string; allGateways?: boolean }) =>
      unwrap(
        api.POST('/v1/apps/{slug}/cache-saved-checks/{check_id}/run', {
          params: {
            path: { slug, check_id: id },
            ...(allGateways && { query: { all_gateways: true } }),
          },
        })
      ),
    onSuccess: (latest) => {
      client.setQueryData<CacheSavedCheck[]>(key, (checks) =>
        checks?.map((check) => (check.id === latest.id ? latest : check))
      );
      return client.invalidateQueries({ queryKey: key });
    },
  });
}

export function useSetCacheSavedCheckVersion(slug: string, accountId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, version }: { id: string; version: string }) =>
      unwrap(
        api.PATCH('/v1/apps/{slug}/cache-saved-checks/{check_id}', {
          params: { path: { slug, check_id: id } },
          body: { expected_content_version: version },
        })
      ),
    onSuccess: () => client.invalidateQueries({ queryKey: savedChecksKey(slug, accountId) }),
  });
}

export function useRemoveCacheSavedCheck(slug: string, accountId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(
        api.DELETE('/v1/apps/{slug}/cache-saved-checks/{check_id}', {
          params: { path: { slug, check_id: id } },
        })
      ),
    onSuccess: () => client.invalidateQueries({ queryKey: savedChecksKey(slug, accountId) }),
  });
}
