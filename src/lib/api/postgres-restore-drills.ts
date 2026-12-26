import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from './client';
import type { components } from './schema';

export type RestoreDrillRun = components['schemas']['ManagedPostgresRestoreDrillRun'];
export type RestoreDrillPlan = components['schemas']['ManagedPostgresRestoreDrillPlan'];
export type StartRestoreDrill = components['schemas']['StartManagedPostgresRestoreDrillRequest'];
type DrillInputs = Omit<StartRestoreDrill, 'run_id' | 'point_in_time'> & { point_in_time?: string };
type Target = { id: string; org: string | null };

// The company route must never fall back to the personal workspace.
const drillKey = ({ id, org }: Target) => ['postgres', org ?? 'personal', 'restore-drills', id];
const canonical = (id: string) => id.replaceAll('-', '').toLowerCase();
const sameId = (a: string, b: string) =>
  typeof a === 'string' && typeof b === 'string' && canonical(a) === canonical(b);

export function useRestoreDrillHistory(target: Target, enabled: boolean) {
  const { id, org } = target;
  return useQuery({
    queryKey: [...drillKey(target), 'history'],
    enabled,
    retry: false,
    queryFn: async ({ signal }) => {
      const query = { limit: 5 };
      const list = org
        ? await unwrap(
            api.GET('/v1/orgs/{organization}/postgres/databases/{id}/restore-drill-runs', {
              params: { path: { organization: org, id }, query },
              signal,
            })
          )
        : await unwrap(
            api.GET('/v1/postgres/databases/{id}/restore-drill-runs', {
              params: { path: { id }, query },
              signal,
            })
          );
      if (
        !sameId(list.source_database_id, id) ||
        (list.items ?? []).some((run) => !sameId(run.source_database_id, id))
      )
        throw new Error('The drill history did not match this database.');
      return list;
    },
    refetchInterval: ({ state }) =>
      state.data?.items?.some((run) => run.step !== 'complete') ? 3_000 : false,
  });
}

export function usePlanRestoreDrill({ id, org }: Target) {
  return useMutation({
    retry: false,
    mutationFn: async (query: DrillInputs) => {
      const plan = org
        ? await unwrap(
            api.GET('/v1/orgs/{organization}/postgres/databases/{id}/restore-drill-runs/plan', {
              params: { path: { organization: org, id }, query },
            })
          )
        : await unwrap(
            api.GET('/v1/postgres/databases/{id}/restore-drill-runs/plan', {
              params: { path: { id }, query },
            })
          );
      if (!sameId(plan.source_database_id, id))
        throw new Error('The restore plan did not match this database.');
      return plan;
    },
  });
}

export function useStartRestoreDrill(target: Target) {
  const { id, org } = target;
  const client = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: async (body: StartRestoreDrill) => {
      const headers = { 'Idempotency-Key': body.run_id };
      const run = org
        ? await unwrap(
            api.POST('/v1/orgs/{organization}/postgres/databases/{id}/restore-drill-runs', {
              params: { path: { organization: org, id } },
              body,
              headers,
            })
          )
        : await unwrap(
            api.POST('/v1/postgres/databases/{id}/restore-drill-runs', {
              params: { path: { id } },
              body,
              headers,
            })
          );
      if (!sameId(run.source_database_id, id) || !sameId(run.run_id, body.run_id))
        throw new Error('The receipt did not match this drill request.');
      return run;
    },
    onSuccess: (run, body) => {
      client.setQueryData<RestoreDrillRun>(
        [...drillKey(target), 'run', body.run_id],
        (current) => current ?? run
      );
    },
    onSettled: () => void client.invalidateQueries({ queryKey: [...drillKey(target), 'history'] }),
  });
}

export function useRestoreDrillStatus(target: Target, runId: string | undefined, enabled: boolean) {
  const { id, org } = target;
  return useQuery({
    queryKey: [...drillKey(target), 'run', runId],
    enabled: enabled && Boolean(runId),
    retry: false,
    queryFn: async ({ signal }) => {
      if (!runId) throw new Error('No restore drill selected.');
      const run = org
        ? await unwrap(
            api.GET('/v1/orgs/{organization}/postgres/databases/{id}/restore-drill-runs/{run_id}', {
              params: { path: { organization: org, id, run_id: runId } },
              signal,
            })
          )
        : await unwrap(
            api.GET('/v1/postgres/databases/{id}/restore-drill-runs/{run_id}', {
              params: { path: { id, run_id: runId } },
              signal,
            })
          );
      if (!sameId(run.source_database_id, id) || !sameId(run.run_id, runId))
        throw new Error('The status did not match this drill request.');
      return run;
    },
    refetchInterval: ({ state }) => (state.data && state.data.step !== 'complete' ? 3_000 : false),
  });
}
