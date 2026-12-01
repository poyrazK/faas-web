import { useQuery } from '@tanstack/react-query';
import { api, unwrap } from './client';
import { ACTIVE_OCCURRENCE, type CronOccurrence } from './cron-occurrences';
import type { components } from './schema';
import { retryPolicy } from './queries';

import { resourceId } from '@/lib/resource-id';

export function canonicalCronReceiptId(id?: string | null) {
  return resourceId(id)?.replaceAll('-', '').toLowerCase() ?? id;
}

export function sameCronReceiptId(a?: string | null, b?: string | null) {
  return Boolean(a && b && canonicalCronReceiptId(a) === canonicalCronReceiptId(b));
}

export function occurrenceRunId(occurrence: CronOccurrence) {
  return occurrence.app_task_id || occurrence.invocation_id || undefined;
}

/** The API only lists occurrences. Keep the join exact and bound its cost;
 * an unmatched record never proves a run was manual. */
export function useCronReceiptOccurrence(
  cronId: string,
  { occurrenceId, runId }: { occurrenceId?: string; runId?: string }
) {
  return useQuery({
    queryKey: ['crons', cronId, 'receipt-occurrence', occurrenceId ?? '', runId ?? ''],
    enabled: Boolean(cronId && (occurrenceId || runId)),
    retry: retryPolicy,
    queryFn: async ({ signal }) => {
      let before: string | undefined;
      const seen = new Set<string>();
      for (let i = 0; i < 5; i++) {
        const page = await unwrap(
          api.GET('/v1/crons/{id}/occurrences', {
            params: { path: { id: cronId }, query: { limit: 100, ...(before ? { before } : {}) } },
            signal,
          })
        );
        const found = page.occurrences.find(
          (row) =>
            (!occurrenceId || sameCronReceiptId(row.id, occurrenceId)) &&
            (!runId || sameCronReceiptId(occurrenceRunId(row), runId))
        );
        if (found) return found;
        if (!page.next_before || seen.has(page.next_before)) return null;
        before = page.next_before;
        seen.add(before);
      }
      return null;
    },
    refetchInterval: ({ state }) =>
      state.data && ACTIVE_OCCURRENCE.has(state.data.status) ? 5_000 : false,
  });
}

const ACTIVE_TASK = new Set(['queued', 'restoring', 'running']);

export function useCronCommandReceipt(cronId: string, taskId: string | undefined, appId: string) {
  return useQuery({
    queryKey: ['crons', cronId, 'command-receipt', taskId, appId],
    enabled: Boolean(cronId && taskId),
    retry: retryPolicy,
    queryFn: async ({ signal }) => {
      const task = await unwrap(
        api.GET('/v1/crons/{id}/runs/{run_id}', {
          params: { path: { id: cronId, run_id: taskId! } },
          signal,
        })
      );
      if (
        !sameCronReceiptId(task.id, taskId) ||
        !sameCronReceiptId(task.app_id, appId) ||
        task.kind !== 'cron'
      )
        throw new Error('This command receipt does not match the selected cron run.');
      return task;
    },
    refetchInterval: ({ state }) =>
      state.data && (ACTIVE_TASK.has(state.data.status) || state.data.retry_at) ? 4_000 : false,
  });
}

export type CronRun = components['schemas']['CronRun'];
