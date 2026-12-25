import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  keys,
  useApps,
  useAppsMetrics,
  useDeployments,
  useLatestAppDeployments,
  useRollback,
  type Deployment as ApiDeployment,
  type MetricsRange,
} from './api/queries';
import { slugIndex, toDeployment, toWorkflow } from './api/adapters';
import { useCreateWorkspaceApp } from './api/workspace-apps';
import { useAuth } from './auth';
import { isPaidPlan } from './plan';
import { organicDeploymentHistory } from './organic-analytics';
import { firstDeployLive } from './onboarding-events';
import { isDeploymentTerminal } from './deployment-status';
import { NOW, type Deployment, type Runtime, type Workflow } from './mock-data';

/**
 * The workspace, backed by the real API.
 *
 * This was an in-memory fixture store. It now reads `/v1/apps`,
 * `/v1/apps/metrics`, and `/v1/deployments` through TanStack Query and projects
 * them onto the view models the console already renders (see `api/adapters.ts`).
 *
 * The hook surface is deliberately close to what it replaced, so the pages that
 * consume it kept working — but two things genuinely changed and callers have to
 * deal with them:
 *
 * - **`loading` and `error` are real.** There is a network in the way now.
 * - **`addWorkflow` and `redeploy` are async and can fail.** They were
 *   fire-and-forget against local state; they are HTTP writes now, and the
 *   caller has to await them and show what happened.
 */

export type NewWorkflowInput = {
  name: string;
  memoryMb: number;
  visibility?: 'public' | 'internal';
  /**
   * The shared workspace the app is attributed to, as shown to the person
   * creating it (`useWorkspaceTarget`); null or absent creates it personally.
   */
  org?: string | null;
  projectId?: string;
} & ({ type: 'app'; runtime?: never } | { type?: 'function'; runtime: Runtime });

interface DataValue {
  workflows: Workflow[];
  deployments: Deployment[];
  loading: boolean;
  error: Error | null;
  getWorkflow: (id: string) => Workflow | undefined;
  deploymentsFor: (id: string) => Deployment[];
  workflowsForProject: (projectId: string) => Workflow[];
  addWorkflow: (input: NewWorkflowInput) => Promise<Workflow>;
  /** Rolls the app back to its previous deployment. */
  /** Resolves with the new deployment the rollback queued. */
  redeploy: (id: string) => Promise<{ id: string }>;
  /** Refetches apps, metrics, and deployments. */
  refresh: () => void;
}

const DataContext = createContext<DataValue | null>(null);

/** Matches the console's default dashboard window. */
const DEFAULT_RANGE: MetricsRange = '24h';

export function DataProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();

  const appsQuery = useApps();
  const deploymentsQuery = useDeployments(50, {
    // A deployment is the durable source of truth for both the app page and
    // the global history. Keep the list current while a build is moving, then
    // stop polling once every visible row has reached a terminal state.
    refetchInterval: (query) => {
      const items = query.state.data?.items ?? [];
      return items.some((deployment) => !isDeploymentTerminal(deployment.status)) ? 2_500 : false;
    },
  });
  // Metrics are a separate query on purpose: a degraded Prometheus zeroes this
  // response without taking the app list down with it, and the list is what the
  // console is actually for.
  const { account, loading, user } = useAuth();
  const paidAccess = isPaidPlan(account?.plan);
  const metricsQuery = useAppsMetrics(DEFAULT_RANGE, { enabled: paidAccess });

  const createApp = useCreateWorkspaceApp();
  const rollback = useRollback();

  const apps = useMemo(() => appsQuery.data ?? [], [appsQuery.data]);
  const latestAppDeployments = useLatestAppDeployments();

  // Also catch a first live release seen after leaving the wizard, including
  // a CLI deployment. Reuse the console's own history without any extra polls.
  useEffect(() => {
    if (
      !import.meta.env.PROD ||
      loading ||
      !account?.created_at ||
      !user?.email ||
      account.email.toLowerCase() !== user.email.toLowerCase() ||
      !appsQuery.isSuccess ||
      !deploymentsQuery.isSuccess
    )
      return;
    organicDeploymentHistory(account, apps, deploymentsQuery.data.items ?? []);
    firstDeployLive(account, apps, deploymentsQuery.data.items ?? []);
  }, [
    account,
    loading,
    user,
    apps,
    appsQuery.isSuccess,
    deploymentsQuery.isSuccess,
    deploymentsQuery.data,
  ]);

  // The account-wide list remains the source for global history, but its first
  // 50 rows cannot identify every app's latest deployment. The batch response
  // is therefore authoritative for workflow state, version, and deploy time.
  const latestByAppId = useMemo(() => {
    const byApp = new Map<string, ApiDeployment>();
    for (const deployment of latestAppDeployments.data?.items ?? []) {
      byApp.set(deployment.app_id, deployment);
    }
    return byApp;
  }, [latestAppDeployments.data]);

  const workflows = useMemo(
    () =>
      apps.map((app) =>
        toWorkflow(app, paidAccess ? metricsQuery.data : undefined, latestByAppId.get(app.id))
      ),
    [apps, paidAccess, metricsQuery.data, latestByAppId]
  );

  const deployments = useMemo(() => {
    const bySlug = slugIndex(apps);
    return (deploymentsQuery.data?.items ?? []).map((d) => toDeployment(d, bySlug));
  }, [apps, deploymentsQuery.data]);

  // A failed refresh keeps the last good lists on screen; only a list that was
  // never read is an error.
  const appsError = appsQuery.data ? null : appsQuery.error;
  const deploymentsError = deploymentsQuery.data ? null : deploymentsQuery.error;

  const value = useMemo<DataValue>(
    () => ({
      workflows,
      deployments,
      // Metrics are excluded: the list should paint as soon as the apps land
      // rather than waiting on a Prometheus round-trip that may be degraded.
      loading: appsQuery.isPending || deploymentsQuery.isPending || latestAppDeployments.isPending,
      error:
        appsError ??
        deploymentsError ??
        (latestAppDeployments.data ? null : latestAppDeployments.error) ??
        null,
      getWorkflow: (id) => workflows.find((f) => f.id === id),
      deploymentsFor: (id) => deployments.filter((d) => d.workflowId === id),
      workflowsForProject: (projectId) => workflows.filter((f) => f.projectId === projectId),

      addWorkflow: async (input) => {
        const app = await createApp.mutateAsync({
          org: input.org ?? null,
          body: {
            slug: input.name,
            ...(input.projectId ? { project_id: input.projectId } : {}),
            type: input.type ?? 'function',
            ...(input.type === 'app' ? {} : { runtime: input.runtime }),
            ram_mb: input.memoryMb,
            // Keep resource and request-policy defaults explicit for both creation paths.
            cpu_millicores: 1000,
            head_wakes: false,
            crawler_policy: 'wake',
            visibility: input.visibility ?? 'public',
          },
        });
        return toWorkflow(app);
      },

      // The console's "redeploy" is a rollback to the previous deployment.
      // Creating a *new* deployment needs an image or a source ref, which is
      // the CLI's and GitHub integration's job, not a button in a dashboard.
      redeploy: (id) => rollback.mutateAsync(id),

      refresh: () => {
        void qc.invalidateQueries({ queryKey: keys.apps });
        void qc.invalidateQueries({ queryKey: keys.deployments });
      },
    }),
    [
      workflows,
      deployments,
      appsQuery.isPending,
      appsError,
      deploymentsQuery.isPending,
      deploymentsError,
      latestAppDeployments.isPending,
      latestAppDeployments.data,
      latestAppDeployments.error,
      createApp,
      rollback,
      qc,
    ]
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside <DataProvider>');
  return ctx;
}

export { NOW };
