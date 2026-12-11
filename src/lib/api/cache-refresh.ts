import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from './client';
import { ApiError } from './errors';
import type { components } from './schema';

export type CacheRefreshReceipt = components['schemas']['CacheRefreshReceipt'];
export type CacheDeployPlan = components['schemas']['CacheDeployPlan'];
type RefreshRequest = components['schemas']['CacheRefreshRequest'];
type WakeRefillPause = components['schemas']['CacheWakeRefillPause'];

export function cacheRefreshInProgress(state?: CacheRefreshReceipt['state']) {
  return (
    state === 'queued' ||
    state === 'waiting_for_app' ||
    state === 'refreshing' ||
    state === 'publishing'
  );
}

export function submitCacheRefresh(
  slug: string,
  id: string,
  body: RefreshRequest,
  idempotencyKey: string
) {
  return unwrap(
    api.POST('/v1/apps/{slug}/edge-rules/{id}/cache-refresh', {
      params: { path: { slug, id } },
      headers: { 'Idempotency-Key': idempotencyKey },
      body,
    })
  );
}

export function useCacheDeployPlan(slug: string, accountId: string, watch = false) {
  const client = useQueryClient();
  const key = ['apps', slug, 'cache-refresh-plan', accountId];
  const params = { path: { slug } };
  const plan = useQuery({
    queryKey: key,
    queryFn: ({ signal }) =>
      unwrap(api.GET('/v1/apps/{slug}/cache-refresh-plan', { params, signal })),
    enabled: Boolean(slug && accountId),
    refetchInterval: watch ? 15_000 : false,
    retry: false,
  });
  const save = useMutation({
    mutationFn: (body: CacheDeployPlan) =>
      unwrap(api.PUT('/v1/apps/{slug}/cache-refresh-plan', { params, body })),
    onSuccess: (value) => client.setQueryData(key, value),
  });
  const pause = useMutation({
    mutationFn: (body: WakeRefillPause) =>
      unwrap(api.PATCH('/v1/apps/{slug}/cache-refresh-plan', { params, body })),
    onSuccess: (value) => {
      client.setQueryData(key, value);
      void client.invalidateQueries({ queryKey: key });
    },
  });
  return { plan, save, pause };
}

export function useCacheWakeRefillImpact(
  slug: string,
  accountId: string,
  ruleId: string,
  pausedAt?: string
) {
  return useQuery({
    queryKey: ['apps', slug, 'wake-refill-impact', accountId, ruleId, pausedAt],
    queryFn: async ({ signal }) => {
      const response = await unwrap(
        api.GET('/v1/apps/{slug}/cache-refresh-plan', {
          params: { path: { slug }, query: { refill_impact_rule_id: ruleId } },
          signal,
        })
      );
      return response.wake_refill_impact ?? null;
    },
    retry: false,
  });
}

export function useCacheStagingProgress(slug: string, deployment: string, attemptId?: string) {
  return useQuery({
    queryKey: ['apps', slug, 'deployments', deployment, 'cache-staging', attemptId],
    enabled: Boolean(attemptId),
    queryFn: ({ signal }) =>
      unwrap(
        api.GET('/v1/apps/{slug}/deployments/{deployment}/cache-preflight/edge-readiness', {
          params: { path: { slug, deployment }, query: { attempt_id: attemptId ?? '' } },
          signal,
        })
      ),
    refetchInterval: attemptId ? 1000 : false,
    retry: false,
  });
}

export const deploymentCachePromotionKey = (deployment: string) =>
  ['deployments', deployment, 'cache-refresh-promotion'] as const;

export function useDeploymentCacheRefresh(
  slug: string,
  deployment: string,
  accountId: string,
  pollFrom?: string,
  receiptId?: string
) {
  const client = useQueryClient();
  const latestKey = ['apps', slug, 'deployments', deployment, 'cache-refresh', accountId];
  const key = receiptId ? [...latestKey, receiptId] : latestKey;
  const receipt = useQuery({
    queryKey: key,
    enabled: Boolean(slug && deployment && accountId),
    queryFn: async ({ signal }) => {
      try {
        return await unwrap(
          api.GET('/v1/apps/{slug}/deployments/{deployment}/cache-refresh', {
            params: {
              path: { slug, deployment },
              query: receiptId ? { receipt_id: receiptId } : undefined,
            },
            signal,
          })
        );
      } catch (error) {
        if (error instanceof ApiError && [402, 403, 404].includes(error.status)) return null;
        throw error;
      }
    },
    refetchInterval: ({ state }) => {
      if (cacheRefreshInProgress(state.data?.state)) return 2500;
      if (state.data?.first_minute?.state === 'collecting') return 5000;
      if (state.data?.retry_available) return 15_000;
      const expiresAt = state.data?.undo?.expires_at;
      if (expiresAt) {
        const remaining = Date.parse(expiresAt) - Date.now();
        return remaining > 0 ? Math.min(remaining, 15_000) : false;
      }
      if (!receiptId && !state.data) {
        const promotion = client.getQueryData<number>(deploymentCachePromotionKey(deployment));
        const since = promotion ?? (pollFrom ? Date.parse(pollFrom) : 0);
        if (Date.now() - since < 15 * 60_000) return 5000;
      }
      return false;
    },
    retry: false,
  });
  async function showAttempt(value: CacheRefreshReceipt) {
    await client.cancelQueries({ queryKey: latestKey, exact: true });
    client.setQueryData(latestKey, value);
    if (receiptId) void client.invalidateQueries({ queryKey: key, exact: true });
    void client.invalidateQueries({ queryKey: ['apps', slug, 'edge-rules', 'cache-refresh'] });
  }
  const undo = useMutation({
    mutationFn: ({ ruleId, receiptId }: { ruleId: string; receiptId: string }) =>
      submitCacheRefresh(slug, ruleId, { undo_receipt_id: receiptId }, crypto.randomUUID()),
    onSuccess: showAttempt,
    onError: () => void client.invalidateQueries({ queryKey: key, exact: true }),
  });
  const retry = useMutation({
    mutationFn: (failedReceiptId: string) =>
      unwrap(
        api.POST('/v1/apps/{slug}/deployments/{deployment}/cache-refresh', {
          params: { path: { slug, deployment } },
          headers: { 'Idempotency-Key': crypto.randomUUID() },
          body: { receipt_id: failedReceiptId },
        })
      ),
    onSuccess: showAttempt,
    onError: () => void client.invalidateQueries({ queryKey: key, exact: true }),
  });
  return { receipt, undo, retry };
}

export function useRecheckCacheRefresh(slug: string, ruleId: string) {
  return useMutation({
    mutationFn: ({ receiptId, path }: { receiptId: string; path: string }) =>
      unwrap(
        api.POST('/v1/apps/{slug}/edge-rules/{id}/cache-refresh/{receipt_id}/recheck', {
          params: { path: { slug, id: ruleId, receipt_id: receiptId } },
          body: { path },
        })
      ),
  });
}

export function useRecheckAllCacheRefreshRoutes(slug: string, ruleId: string) {
  return useMutation({
    mutationFn: (receiptId: string) =>
      unwrap(
        api.POST('/v1/apps/{slug}/edge-rules/{id}/cache-refresh/{receipt_id}/recheck-all', {
          params: { path: { slug, id: ruleId, receipt_id: receiptId } },
        })
      ),
  });
}

export function useCacheRefresh(slug: string, ruleId: string, accountId: string) {
  const client = useQueryClient();
  const receipts = ['apps', slug, 'edge-rules', 'cache-refresh', accountId];
  const key = [...receipts, ruleId];
  const params = { path: { slug, id: ruleId } };

  const receipt = useQuery({
    queryKey: key,
    queryFn: async ({ signal }) => {
      try {
        return await unwrap(
          api.GET('/v1/apps/{slug}/edge-rules/{id}/cache-refresh', { params, signal })
        );
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      }
    },
    refetchInterval: ({ state }) => {
      if (cacheRefreshInProgress(state.data?.state)) return 2500;
      const expiresAt = state.data?.undo?.expires_at;
      const remaining = expiresAt ? Date.parse(expiresAt) - Date.now() : 0;
      return remaining > 0 ? Math.min(remaining, 15_000) : false;
    },
    retry: false,
  });

  const refresh = useMutation({
    mutationFn: ({ body, idempotencyKey }: { body: RefreshRequest; idempotencyKey: string }) =>
      submitCacheRefresh(slug, ruleId, body, idempotencyKey),
    onSuccess: async (accepted) => {
      await client.cancelQueries({ queryKey: key, exact: true });
      client.setQueryData(key, accepted);
      void client.invalidateQueries({ queryKey: receipts });
    },
    onError: () => void client.invalidateQueries({ queryKey: key, exact: true }),
  });

  return { receipt, refresh };
}
