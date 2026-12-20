import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from './client';
import type { components } from './schema';

type S = components['schemas'];
export type HostedRun = S['HostedAgentRun'];
export type ToolRequest = S['HostedAgentApproval'];
export type Decision = S['HostedAgentDecision'];

// These endpoints belong to the personal account. Connected MCP clients
// and organization agent connections have separate credentials and caches.
const root = ['hosted-agent-runs'] as const;
const detail = (id: string) => [...root, 'run', id] as const;
const requests = (id: string) => [...detail(id), 'approvals'] as const;
const lists = [...root, 'list'] as const;

export function active(run: HostedRun) {
  return !run.finished_at && ['queued', 'starting', 'running', 'delivering'].includes(run.state);
}

export function useHostedRuns(inbox: boolean) {
  return useInfiniteQuery({
    queryKey: [...lists, inbox],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ signal, pageParam }) =>
      unwrap(
        api.GET('/v1/agent-runs', {
          params: {
            query: { before: pageParam, limit: 20, state: inbox ? 'awaiting_approval' : undefined },
          },
          signal,
        })
      ),
    getNextPageParam: (page) => page.next_before || undefined,
    staleTime: 0,
    refetchInterval: inbox ? 10_000 : 20_000,
  });
}

export function useHostedRun(id: string) {
  return useQuery({
    queryKey: detail(id),
    queryFn: ({ signal }) =>
      unwrap(api.GET('/v1/agent-runs/{id}', { params: { path: { id } }, signal })),
    refetchInterval: (q) => (q.state.data && active(q.state.data) ? 5_000 : false),
    staleTime: 0,
  });
}

export function useToolRequests(run: HostedRun) {
  const id = run.id;
  return useQuery({
    queryKey: [...requests(id), active(run)],
    queryFn: ({ signal }) =>
      unwrap(api.GET('/v1/agent-runs/{id}/approvals', { params: { path: { id } }, signal })),
    refetchInterval: active(run) ? 5_000 : false,
    staleTime: 0,
  });
}

export function useHostedOutputs(id: string) {
  return useQuery({
    queryKey: [...detail(id), 'outputs'],
    queryFn: ({ signal }) =>
      unwrap(api.GET('/v1/agent-runs/{id}/outputs', { params: { path: { id } }, signal })),
    gcTime: 0,
  });
}

export function useRunAction(id: string) {
  const cache = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: async (action: { cancel: true } | { request: ToolRequest; body: Decision }) => {
      if ('cancel' in action) {
        const run = await unwrap(api.DELETE('/v1/agent-runs/{id}', { params: { path: { id } } }));
        await cache.cancelQueries({ queryKey: detail(id), exact: true });
        cache.setQueryData(detail(id), run);
        return run;
      }
      const { request, body } = action;
      if (
        request.run_id !== id ||
        request.state !== 'pending' ||
        !(Date.parse(request.expires_at) > Date.now())
      ) {
        throw new Error('This request is no longer available.');
      }
      const result = await unwrap(
        api.POST('/v1/agent-runs/{id}/approvals/{approval_id}', {
          params: { path: { id, approval_id: request.id } },
          body,
        })
      );
      await cache.cancelQueries({ queryKey: requests(id) });
      cache.setQueriesData<S['HostedAgentApprovalList']>(
        { queryKey: requests(id) },
        (prev) =>
          prev && {
            items: prev.items.map((item) => (item.id === result.id ? result : item)),
          }
      );
      return result;
    },
    // Conflicts and lost replies also need the authoritative state. Never
    // replay an approval automatically on an ambiguous response.
    onSettled: async () => {
      await Promise.all([
        cache.invalidateQueries({ queryKey: detail(id) }),
        cache.invalidateQueries({ queryKey: lists }),
      ]);
    },
  });
}
