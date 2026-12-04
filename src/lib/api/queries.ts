import {
  useInfiniteQuery,
  useMutation,
  useQueries,
  useQuery,
  queryOptions,
  useQueryClient,
  type QueryClient,
  type QueryFilters,
  type UseQueryOptions,
} from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { api, issueCSRF, unwrap } from './client';
import { ApiError } from './errors';
import { isDeploymentTerminal } from '../deployment-status';
import type { components, paths } from './schema';
import { checkoutReferralKey } from './referrals';
import type { InvocationEnvelope } from './async-invocations';
import { useWorkspaceTarget } from './workspace-apps';
import { postgresDatabasesSettling, postgresKey } from './postgres';
import { uploadTarball, type DeployOptions } from './uploads';

/**
 * Query hooks over the REST surface.
 *
 * Keys are arrays whose first element names the resource, so a mutation can
 * invalidate a whole family (`['apps']`) without enumerating every variant.
 *
 * Nothing here retries a 4xx: a 401, 403, 404, or 422 is a settled answer, and
 * retrying it only delays the error the user needs to see. 429 and 5xx are the
 * retryable cases and `ApiError.isRetryable` is the single place that decides.
 */

export type App = components['schemas']['AppResponse'];
export type Deployment = components['schemas']['DeploymentResponse'];
export type AppMetrics = components['schemas']['AppMetricsResponse'];
export type MetricsRange = AppMetrics['range'];
export type AppSLOWindow = components['schemas']['AppSLOResponse']['window'];
export type MFAEnrollment = components['schemas']['MFAEnrollResponse'];
export type DeploymentSummary = components['schemas']['DeploymentSummaryResponse'];

export const keys = {
  account: ['account'] as const,
  apps: ['apps'] as const,
  app: (slug: string) => ['apps', slug] as const,
  appsMetrics: (range: MetricsRange) => ['apps', 'metrics', range] as const,
  appMetrics: (slug: string, range: MetricsRange) => ['apps', slug, 'metrics', range] as const,
  appSlo: (slug: string, window: AppSLOWindow) => ['apps', slug, 'slo', window] as const,
  accountSlo: (window: AppSLOWindow) => ['account', 'slo', window] as const,
  deployments: ['deployments'] as const,
  appDeployments: (slug: string) => ['apps', slug, 'deployments'] as const,
  latestDeploymentsByApp: ['deployments', 'latest-by-app'] as const,
  deploymentSummary: (slug: string, id: string) =>
    ['apps', slug, 'deployments', id, 'summary'] as const,
  domains: ['domains'] as const,
  triggers: ['triggers'] as const,
  trigger: (id: string) => ['triggers', id] as const,
  jobs: ['jobs'] as const,
  crons: ['crons'] as const,
  keys: ['keys'] as const,
  invoices: ['invoices'] as const,
  usage: ['usage'] as const,
  usageSummary: ['usage', 'summary'] as const,
  instances: ['instances'] as const,
  invocations: ['invocations'] as const,
  auditLog: ['audit-log'] as const,
  appSecrets: (slug: string) => ['apps', slug, 'secrets'] as const,
  appEnv: (slug: string) => ['apps', slug, 'env'] as const,
  /** Config history and guard (ADR-1451); every env or secret write moves both. */
  appConfig: (slug: string) => ['apps', slug, 'config'] as const,
  appAlerts: (slug: string) => ['apps', slug, 'alerts'] as const,
  appRegistryCredentials: (slug: string) => ['apps', slug, 'registry-credentials'] as const,
  appGitHub: (slug: string) => ['apps', slug, 'github'] as const,
};

/** Shared policy: never retry a settled 4xx, retry the rest twice. */
export function retryPolicy(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError && !error.isRetryable) return false;
  return failureCount < 2;
}

/**
 * The optimistic-write pattern, once: cancel in-flight reads so they cannot
 * overwrite the prediction, snapshot, apply `update` to every cached entry
 * matching `filters`, and hand `onError` a rollback. `onSettled` must still
 * invalidate — the server stays the source of truth.
 *
 * Only mutations whose outcome the client can predict exactly use this: a
 * toggle flips, a deleted row disappears. Creates stay pessimistic, because
 * the server mints ids and defaults the client cannot invent.
 */
async function applyOptimistic<T>(
  qc: QueryClient,
  filters: QueryFilters,
  update: (old: T) => T
): Promise<() => void> {
  await qc.cancelQueries(filters);
  const previous = qc.getQueriesData<T>(filters);
  qc.setQueriesData<T>(filters, (old) => (old === undefined ? old : update(old)));
  return () => {
    for (const [key, data] of previous) qc.setQueryData(key, data);
  };
}

type Options<T> = Omit<UseQueryOptions<T, Error>, 'queryKey' | 'queryFn'>;

/* ------------------------------------------------------------------ *
 * GitHub installation — the repos it can actually see
 * ------------------------------------------------------------------ */

/** The repos the GitHub App installation can reach — so pickers can list
 * real repos instead of trusting a typed owner/name. */
export function useInstallRepos(installationId: number | null, accountId?: string) {
  return useQuery({
    queryKey: ['install', 'repos', accountId, installationId],
    queryFn: () =>
      unwrap(
        api.POST('/v1/install/repos/list', {
          body: { installation_id: installationId ?? 0, repo_full_name: '', production_branch: '' },
        })
      ),
    enabled: installationId !== null && installationId > 0,
    staleTime: 5 * 60_000,
  });
}

type BindRepoInput = {
  installationId: number;
  repo: string;
  branch?: string;
  /**
   * Branch → deployment scope. Left out, apid keeps the project's mappings;
   * `{}` clears them (faas handlers_install_github.go:327, :347-350).
   */
  deployBranches?: Record<string, string>;
};

/**
 * Persist the (account, app, installation, repo, branch) binding. Leave
 * `branch` out to let apid use the repository's default branch
 * (`production_branch` is optional on `install/bind`).
 */
async function bindRepo(slug: string, input: BindRepoInput) {
  const csrf_token = await issueCSRF('bind_app_to_repo');
  return unwrap(
    api.POST('/v1/apps/{slug}/install/bind', {
      params: { path: { slug } },
      body: {
        csrf_token,
        installation_id: input.installationId,
        repo_full_name: input.repo,
        ...(input.branch ? { production_branch: input.branch } : {}),
        ...(input.deployBranches ? { deploy_branches: input.deployBranches } : {}),
      },
    })
  );
}

export function useBindRepo(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: BindRepoInput) => bindRepo(slug, input),
    // Both reads of the binding (the deploy dialog's and the GitHub panel's)
    // show the new one without a reload.
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: [...keys.app(slug), 'repo-binding'] }),
        qc.invalidateQueries({ queryKey: keys.appGitHub(slug) }),
      ]),
  });
}

/** The app's current repository binding (cookie session; no credentials). */
export function useAppRepoBinding(slug: string, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: [...keys.app(slug), 'repo-binding'],
    queryFn: () => unwrap(api.GET('/v1/apps/{slug}/install/bind', { params: { path: { slug } } })),
    enabled: Boolean(slug) && (options.enabled ?? true),
  });
}

/** Slug-in-variables variant for a wizard that creates the app first. */
export function useBindRepoFor() {
  return useMutation({
    mutationFn: ({ slug, ...input }: { slug: string } & BindRepoInput) => bindRepo(slug, input),
  });
}

/* ------------------------------------------------------------------ *
 * Organisations — identity, seats, ownership, org-scoped keys
 * ------------------------------------------------------------------ */

export function useCreateOrg() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: components['schemas']['CreateOrgRequest']) =>
      unwrap(api.POST('/v1/orgs', { body })),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['orgs'] }),
  });
}

export function useOrg(slug: string) {
  return useQuery({
    queryKey: ['orgs', slug],
    queryFn: () => unwrap(api.GET('/v1/orgs/{slug}', { params: { path: { slug } } })),
    enabled: Boolean(slug),
  });
}

export function usePatchOrg(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: components['schemas']['PatchOrgRequest']) =>
      unwrap(api.PATCH('/v1/orgs/{slug}', { params: { path: { slug } }, body })),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['orgs'] }),
  });
}

export function useDeleteOrg() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (slug: string) =>
      unwrap(api.DELETE('/v1/orgs/{slug}', { params: { path: { slug } } })),
    onSuccess: async (_data, slug) => {
      qc.setQueryData<components['schemas']['OrgListResponse']>(['orgs'], (data) =>
        data ? { orgs: data.orgs.filter((org) => org.slug !== slug) } : data
      );
      qc.removeQueries({ queryKey: ['orgs', slug] });
      await qc.invalidateQueries({ queryKey: ['orgs'] });
    },
  });
}

export function useSeatUsage(slug: string) {
  return useQuery({
    queryKey: ['orgs', slug, 'seats'],
    queryFn: () => unwrap(api.GET('/v1/orgs/{slug}/seat_usage', { params: { path: { slug } } })),
    enabled: Boolean(slug),
  });
}

export function useTransferOwnership(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (newOwnerAccountId: string) =>
      unwrap(
        api.POST('/v1/orgs/{slug}/transfer_ownership', {
          params: { path: { slug } },
          body: { new_owner_account_id: newOwnerAccountId },
        })
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['orgs'] }),
  });
}

export function useOrgKeys(slug: string) {
  return useQuery({
    queryKey: ['orgs', slug, 'keys'],
    queryFn: () => unwrap(api.GET('/v1/orgs/{slug}/keys', { params: { path: { slug } } })),
    enabled: Boolean(slug),
  });
}

export function useCreateOrgKey(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    // One-time credentials must leave the mutation cache on reset/unmount.
    gcTime: 0,
    mutationFn: (body: components['schemas']['CreateOrgAPIKeyRequest']) =>
      unwrap(api.POST('/v1/orgs/{slug}/keys', { params: { path: { slug } }, body })),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['orgs', slug, 'keys'] }),
  });
}

export function useDeleteOrgKey(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE('/v1/orgs/{slug}/keys/{id}', { params: { path: { slug, id } } })),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['orgs', slug, 'keys'] }),
  });
}

export function useRotateOrgKey(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    gcTime: 0,
    mutationFn: (id: string) =>
      unwrap(
        api.POST('/v1/orgs/{slug}/keys/{id}/rotate', {
          params: { path: { slug, id } },
          body: {},
        })
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['orgs', slug, 'keys'] }),
  });
}

/* ------------------------------------------------------------------ *
 * Invitations — peek and accept by token
 * ------------------------------------------------------------------ */

export function useInvitation(token: string) {
  return useQuery({
    queryKey: ['invitations', token],
    queryFn: () => unwrap(api.GET('/v1/invitations/{token}', { params: { path: { token } } })),
    enabled: Boolean(token),
    retry: false,
  });
}

export function useAcceptInvitation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (token: string) =>
      unwrap(api.POST('/v1/invitations/{token}/accept', { params: { path: { token } } })),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['orgs'] }),
  });
}

/* ------------------------------------------------------------------ *
 * Billing & account controls
 * ------------------------------------------------------------------ */

/** Read the saved monthly overage ceiling without conflating zero and no cap. */
export function useOverageCap(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: [...keys.account, 'overage-cap'],
    queryFn: () => unwrap(api.GET('/v1/account/overage-cap', {})),
    enabled: options?.enabled ?? true,
  });
}

/** Set a monthly overage ceiling; zero forbids overage and null clears the cap. */
export function useSetOverageCap() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (capCents: number | null) =>
      unwrap(api.POST('/v1/account/overage-cap', { body: { overage_cap_cents: capCents } })),
    // keys.account prefixes the cap, its history and the forecast.
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.account }),
  });
}

/**
 * Projected charges for the current period, per meter. `available` and
 * `reason` are per meter; a forecast that cannot be made says why.
 */
export function useBillingForecast() {
  return useQuery({
    queryKey: [...keys.account, 'billing-forecast'],
    queryFn: () => unwrap(api.GET('/v1/billing/forecast', {})),
    retry: retryPolicy,
    staleTime: 60_000,
  });
}

/** Spend cap changes and cap-reached notices, newest first, from the audit log. */
export function useSpendCapHistory() {
  return useQuery({
    queryKey: [...keys.account, 'overage-history'],
    queryFn: () =>
      unwrap(
        api.GET('/v1/audit-events', { params: { query: { kind_prefix: 'overage.', limit: 20 } } })
      ),
    retry: retryPolicy,
  });
}

/** Cancel at period end — the account stays active until then. */
export function useCancelBilling() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(api.POST('/v1/billing/cancel', {})),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.account }),
  });
}

/** Retry the latest unpaid invoice/transaction. */
export function useRetryBilling() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(api.POST('/v1/billing/retry', {})),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.account }),
  });
}

/** The full GDPR export bundle, as JSON the caller hands to the browser. */
export function useAccountExport() {
  return useMutation({
    mutationFn: () => unwrap(api.GET('/v1/account/export', {})),
  });
}

/** Stage account deletion; data remains restorable for the API's 30-day grace period. */
export function useDeleteAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(api.DELETE('/v1/account', {})),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.account }),
  });
}

/** Bring a deleted_pending account back inside the 30-day window. */
export function useRestoreAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(api.POST('/v1/account/restore', {})),
    onSuccess: () => qc.invalidateQueries(),
  });
}

/** Key-rotation grace window: how long the old key keeps working. */
export function useGraceWindow() {
  return useQuery({
    queryKey: ['account', 'grace-window'],
    queryFn: () => unwrap(api.GET('/v1/account/keys/grace_window_days', {})),
  });
}

export function useSetGraceWindow() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (days: number | null) =>
      unwrap(api.PATCH('/v1/account/keys/grace_window_days', { body: { days } })),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['account', 'grace-window'] }),
  });
}

/** Egress-allowlist extra budget: entries beyond the plan cap. */
export function useEgressExtra() {
  return useQuery({
    queryKey: ['account', 'egress-extra'],
    queryFn: () => unwrap(api.GET('/v1/account/egress_allowlist_extra', {})),
  });
}

export function useSetEgressExtra() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (extra: number) =>
      unwrap(api.PATCH('/v1/account/egress_allowlist_extra', { body: { extra } })),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['account', 'egress-extra'] }),
  });
}

/** Per-app monthly usage rows — the detail under the account roll-up. */
export function usePerAppUsage(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['usage', 'per-app'],
    queryFn: () => unwrap(api.GET('/v1/usage', {})),
    refetchInterval: 30_000,
    enabled: options?.enabled ?? true,
  });
}

/* ------------------------------------------------------------------ *
 * Supply chain & secrets hygiene
 * ------------------------------------------------------------------ */

/** Toggle signed-deploy enforcement for an app. Admin + MFA server-side —
 * the MFA provider handles the step-up when it is demanded. */
export function useSetAppSecurity(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (require_signed: boolean) =>
      unwrap(
        api.PATCH('/v1/apps/{slug}/security', {
          params: { path: { slug } },
          body: { require_signed },
        })
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.app(slug) });
      void qc.invalidateQueries({ queryKey: keys.apps });
    },
  });
}

export function useTrustedSigners(slug: string) {
  return useQuery({
    queryKey: ['apps', slug, 'trusted-signers'],
    queryFn: () =>
      unwrap(api.GET('/v1/apps/{slug}/trusted_signers', { params: { path: { slug } } })),
    enabled: Boolean(slug),
  });
}

export function usePutTrustedSigner(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { name: string; publicKeyPem: string }) =>
      unwrap(
        api.PUT('/v1/apps/{slug}/trusted_signers/{name}', {
          params: { path: { slug, name: input.name } },
          body: { public_key_pem: input.publicKeyPem },
        })
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['apps', slug, 'trusted-signers'] }),
  });
}

export function useDeleteTrustedSigner(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) =>
      unwrap(
        api.DELETE('/v1/apps/{slug}/trusted_signers/{name}', {
          params: { path: { slug, name } },
        })
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['apps', slug, 'trusted-signers'] }),
  });
}

/** Re-seal a secret under the current host identity — the value crosses the
 * wire once, exactly like create, and is never echoed back. */
export function useRotateSecret(slug: string, scope?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { key: string; value: string }) =>
      unwrap(
        api.POST('/v1/apps/{slug}/secrets/{key}/rotate', {
          params: scoped({ slug, key: input.key }, scope),
          body: { value: input.value },
        })
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: appValuesKey('secrets', slug, scope) }),
  });
}

/** Every sealed secret across the account — the hygiene inventory. */
export function useAccountSecrets() {
  return useQuery({
    queryKey: ['secrets'],
    queryFn: () => unwrap(api.GET('/v1/secrets', {})),
  });
}

/* ------------------------------------------------------------------ *
 * Scheduling — delayed one-shot tasks, and the fate of a fired cron
 * ------------------------------------------------------------------ */

export type DelayedTask = components['schemas']['DelayedTaskResponse'];

/** Every delayed-task query — the per-app lists and the by-id reads — so a
 * write can refresh them all without knowing which ones are mounted. */
const delayedTasksKey = ['delayed-tasks'] as const;

/**
 * Schedule a one-shot task, at a time or after a delay — apid takes exactly
 * one of `scheduled_at` and `delay_seconds` (handlers_invocations.go:787).
 */
export function useScheduleDelayedTask(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      input: (
        | { scheduledAt: string; delaySeconds?: undefined }
        | { delaySeconds: number; scheduledAt?: undefined }
      ) & {
        payload: Record<string, unknown>;
        /** The request the task makes; apid defaults to POST /. */
        method?: string;
        path?: string;
        headers?: Record<string, unknown>;
        /** Work identity, destinations, retry curve and retention. */
        envelope?: InvocationEnvelope;
        /** apid answers a repeat within 24 h with the first task instead of a second. */
        idempotencyKey?: string;
      }
    ) => {
      const request = {
        ...(input.method ? { method: input.method } : {}),
        ...(input.path ? { path: input.path } : {}),
        ...(input.headers ? { headers: input.headers } : {}),
        payload: input.payload,
        ...input.envelope,
      };
      return unwrap(
        api.POST('/v1/apps/{slug}/delayed-tasks', {
          params: {
            path: { slug },
            ...(input.idempotencyKey
              ? { header: { 'Idempotency-Key': input.idempotencyKey } }
              : {}),
          },
          body:
            input.delaySeconds !== undefined
              ? { delay_seconds: input.delaySeconds, ...request }
              : { scheduled_at: input.scheduledAt, ...request },
        })
      );
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: delayedTasksKey }),
  });
}

const POLL_FAST = 5_000;
const POLL_CEILING = 60_000;
/** How long past its time a pending task still counts as about to run. */
const OVERDUE_GRACE = 3 * 60_000;

/**
 * When to re-read delayed tasks, or `false` to stop. TanStack evaluates a
 * `refetchInterval` function only after the query updates, so returning
 * `false` for a task that is not yet due would never wake again: a pending
 * task always keeps a timer, set to its due time (5 s floor, 60 s ceiling).
 * Dispatching work and tasks just past their time read every 5 s; a task
 * long overdue (the scheduler is behind) backs off to the ceiling.
 */
export function delayedTaskPollInterval(
  tasks: readonly DelayedTask[],
  now = Date.now()
): number | false {
  if (tasks.some((t) => t.state === 'dispatching')) return POLL_FAST;
  let next: number | false = false;
  for (const t of tasks) {
    if (t.state !== 'pending') continue;
    const until = Date.parse(t.scheduled_at) - now;
    const wait = Number.isNaN(until)
      ? POLL_CEILING
      : until > 0
        ? Math.min(Math.max(until, POLL_FAST), POLL_CEILING)
        : -until < OVERDUE_GRACE
          ? POLL_FAST
          : POLL_CEILING;
    next = next === false ? wait : Math.min(next, wait);
  }
  return next;
}

/**
 * One app's delayed tasks, newest first, paged by the API's `next_before`
 * cursor (faas handlers_invocations.go:812). The rows carry state, schedule,
 * target and attempts — never the payload or headers, which the API does not
 * return. Polls on `delayedTaskPollInterval`, so a row does not sit at
 * "pending" after it has fired.
 */
export function useDelayedTasks(slug: string, limit = 20) {
  return useInfiniteQuery({
    queryKey: [...delayedTasksKey, 'app', slug, limit],
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET('/v1/apps/{slug}/delayed-tasks', {
          params: {
            path: { slug },
            query: { limit, ...(pageParam ? { before: pageParam } : {}) },
          },
        })
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.next_before ?? undefined,
    enabled: Boolean(slug),
    retry: retryPolicy,
    refetchInterval: (query) =>
      query.state.error
        ? false
        : delayedTaskPollInterval(query.state.data?.pages.flatMap((page) => page.tasks) ?? []),
  });
}

/** One delayed task in full, read by id — the list row's detail. */
export function useDelayedTask(id: string, options?: { poll?: boolean }) {
  return useQuery({
    queryKey: [...delayedTasksKey, id],
    queryFn: () => unwrap(api.GET('/v1/delayed-tasks/{id}', { params: { path: { id } } })),
    enabled: Boolean(id),
    refetchInterval: options?.poll
      ? (query) =>
          query.state.error || !query.state.data
            ? false
            : delayedTaskPollInterval([query.state.data])
      : undefined,
  });
}

export function useCancelDelayedTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE('/v1/delayed-tasks/{id}', { params: { path: { id } } })),
    onSuccess: () => void qc.invalidateQueries({ queryKey: delayedTasksKey }),
  });
}

/** The state of one fire-now request — polled after "Run now" until it
 * settles, so the button's toast can report what actually happened. */
export function useFireNowRequest(requestId: string) {
  return useQuery({
    queryKey: ['cron-fire-now', requestId],
    queryFn: () =>
      unwrap(
        api.GET('/v1/cron-fire-now-requests/{request_id}', {
          params: { path: { request_id: requestId } },
        })
      ),
    enabled: Boolean(requestId),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status && status !== 'pending' && status !== 'running' ? false : 2_000;
    },
  });
}

/* ------------------------------------------------------------------ *
 * Observability — error groups, wake anatomy, build provenance, deploy
 * preview, auth audit trail
 * ------------------------------------------------------------------ */

/** Automatic error grouping for one app (ADR-096): fingerprints with
 * counts, routes, and a sample message. */
export function useAppErrors(slug: string) {
  return useQuery({
    queryKey: ['apps', slug, 'errors'],
    queryFn: () =>
      unwrap(api.GET('/v1/apps/{slug}/errors/summary', { params: { path: { slug } } })),
    enabled: Boolean(slug),
  });
}

/** Recent requests behind one fingerprint. */
export function useAppErrorRequests(slug: string, fingerprint: string) {
  return useQuery({
    queryKey: ['apps', slug, 'errors', fingerprint],
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/errors/{fingerprint}', {
          params: { path: { slug, fingerprint } },
        })
      ),
    enabled: Boolean(slug && fingerprint),
  });
}

/** The oldest sample for a fingerprint — message plus redacted headers. */
export function useAppErrorSample(slug: string, fingerprint: string) {
  return useQuery({
    queryKey: ['apps', slug, 'errors', fingerprint, 'first'],
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/errors/{fingerprint}/first', {
          params: { path: { slug, fingerprint } },
        })
      ),
    enabled: Boolean(slug && fingerprint),
  });
}

/**
 * Frame-by-frame anatomy of one wake attempt, oldest first. The endpoint has
 * no cursor parameter: `next_cursor` is an RFC 3339 timestamp passed back as
 * `since`, so later pages hold later frames. `since` is inclusive, so the
 * boundary frame repeats; callers de-duplicate.
 */
export function useWakeTimeline(slug: string, wakeId: string) {
  return useInfiniteQuery({
    queryKey: ['apps', slug, 'wakes', wakeId],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET('/v1/apps/{slug}/wakes/{wake_id}/timeline', {
          params: {
            path: { slug, wake_id: wakeId },
            query: { limit: 1000, ...(pageParam ? { since: pageParam } : {}) },
          },
        })
      ),
    getNextPageParam: (last) => last.next_cursor || undefined,
    enabled: Boolean(slug && wakeId),
  });
}

/** Read-only preview of what a config change would do — the CLI's
 * `deploy --diff`, wired to the console's config form. A mutation shape
 * because it POSTs a proposed config, but it writes nothing. */
export function useAppDiff(slug: string) {
  return useMutation({
    mutationFn: (app_config: Record<string, unknown>) =>
      unwrap(
        api.POST('/v1/apps/{slug}/diff', { params: { path: { slug } }, body: { app_config } })
      ),
  });
}

/** One build's record — status, timings, failure class. */
function buildOptions(id: string) {
  return queryOptions({
    queryKey: ['builds', id],
    queryFn: () => unwrap(api.GET('/v1/builds/{id}', { params: { path: { id } } })),
    enabled: Boolean(id),
    refetchInterval: (query) =>
      query.state.data?.status === 'queued' || query.state.data?.status === 'running'
        ? 2_500
        : false,
  });
}

export function useBuild(id: string) {
  return useQuery(buildOptions(id));
}

/** Resolve deployment-linked builds outside the independently paged build feed. */
export function useBuildRecords(ids: string[]) {
  return useQueries({ queries: [...new Set(ids)].map(buildOptions) });
}

/** The build's provenance: toolchain versions, digests, source identity. */
export function useBuildProvenance(id: string) {
  return useQuery({
    queryKey: ['builds', id, 'provenance'],
    queryFn: () => unwrap(api.GET('/v1/builds/{id}/provenance', { params: { path: { id } } })),
    enabled: Boolean(id),
    retry: false,
  });
}

/** Per-deploy image-layer secret scan. */
export function useDeploymentSecretScan(id: string) {
  return useQuery({
    queryKey: ['deployments', id, 'secret-scan'],
    queryFn: () =>
      unwrap(api.GET('/v1/deployments/{id}/secret-scan', { params: { path: { id } } })),
    enabled: Boolean(id),
  });
}

/** The account's auth audit trail — sign-ins, key mints, MFA events. */
export function useAuthAuditEvents() {
  return useQuery({
    queryKey: ['audit-events'],
    queryFn: () => unwrap(api.GET('/v1/audit-events', {})),
  });
}

/* ------------------------------------------------------------------ *
 * Project import — scan a repo tarball into a deploy plan, then apply it
 * ------------------------------------------------------------------ */

export type ProjectPlan = components['schemas']['PlanResponse'];

/** Multipart body shared by scan and apply. */
function projectForm(input: { file: File; slug?: string; branch?: string }): FormData {
  const fd = new FormData();
  fd.append('source', input.file);
  if (input.slug?.trim()) fd.append('project_slug', input.slug.trim());
  if (input.branch?.trim()) fd.append('production_branch', input.branch.trim());
  return fd;
}

/** Dry-run: upload the tarball, get the plan (workloads, managed services,
 * crons, quota verdict, and the plan_token apply echoes back). */
export function useProjectScan() {
  return useMutation({
    mutationFn: (input: { file: File; slug?: string; branch?: string }) =>
      unwrap(
        api.POST('/v1/projects/scan', {
          // The generated body is an object shape, but this operation uses
          // multipart. A real FormData lets fetch set its boundary; undefined
          // skips serialization entirely in openapi-fetch.
          body: projectForm(input) as never,
        })
      ),
  });
}

/** How long the repository/ref pair must hold still before it is scanned. */
export const SOURCE_REF_SCAN_DEBOUNCE_MS = 600;

/**
 * How long a repository read without an installation must hold still. Each
 * such read counts against the account's hourly public-read limit, and every
 * prefix of a typed owner/name is itself a valid name.
 */
export const PUBLIC_SOURCE_REF_SCAN_DEBOUNCE_MS = 1500;

/**
 * Read-only scan of a repository at a ref
 * (`POST /v1/projects/scan/source-ref`), for the new-app wizard.
 *
 * Debounced so typing a ref does not fan out a scan per keystroke; keyed by
 * installation, repo and ref so a pair scanned once is answered from cache
 * for the session; and the signal is handed to fetch, so a pair the user has
 * moved away from is aborted rather than left to finish. It never retries.
 * With an installation it is advisory: a failed scan just means no hint.
 * Without one (`installId` null) apid may read a public repository
 * (ADR-20261126164847), and a plan is the wizard's proof that the deploy can
 * read it too; such a read waits longer, since each one is counted.
 */
export function useSourceRefScan({
  repo,
  ref,
  installId,
  projectSlug,
  enabled,
}: {
  repo: string;
  ref: string;
  installId: number | null;
  projectSlug: string;
  enabled: boolean;
}) {
  const debounceMs = installId ? SOURCE_REF_SCAN_DEBOUNCE_MS : PUBLIC_SOURCE_REF_SCAN_DEBOUNCE_MS;
  const wanted = enabled ? `${installId ?? ''}:${repo}@${ref}` : '';
  const [settled, setSettled] = useState(wanted);
  useEffect(() => {
    if (wanted === settled) return;
    const timer = setTimeout(() => setSettled(wanted), debounceMs);
    return () => clearTimeout(timer);
  }, [wanted, settled, debounceMs]);
  const ready = enabled && settled === wanted;
  const query = useQuery({
    queryKey: ['projects', 'scan', 'source-ref', installId, repo, ref],
    queryFn: ({ signal }) =>
      unwrap(
        api.POST('/v1/projects/scan/source-ref', {
          body: {
            repo,
            ref,
            project_slug: projectSlug,
            ...(installId ? { install_id: installId } : {}),
          },
          signal,
        })
      ),
    enabled: ready,
    staleTime: Infinity,
    gcTime: 30 * 60_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
  return {
    plan: enabled ? query.data : undefined,
    error: enabled && !query.data ? query.error : null,
    scanning: enabled && !query.data && !query.error && (!ready || query.isFetching),
  };
}

/** Apply the plan in one transaction. Echoes the dry-run's plan_token so the
 * server can skip the second extract. */
export function useProjectApply() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { file: File; slug?: string; branch?: string; planToken: string }) =>
      unwrap(
        api.POST('/v1/projects', {
          params: { query: { plan_token: input.planToken } },
          body: projectForm(input) as never,
        })
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['projects'] });
      void qc.invalidateQueries({ queryKey: keys.account });
      void qc.invalidateQueries({ queryKey: keys.apps });
      void qc.invalidateQueries({ queryKey: keys.deployments });
      void qc.invalidateQueries({ queryKey: keys.crons });
    },
  });
}

/* ------------------------------------------------------------------ *
 * Apps
 * ------------------------------------------------------------------ */

export function useApps(options?: Options<App[]>, accountId?: string) {
  return useQuery({
    queryKey: accountId === undefined ? keys.apps : ['apps', 'account', accountId],
    queryFn: ({ signal }) => unwrap(api.GET('/v1/apps', { signal })),
    ...options,
    enabled: (options?.enabled ?? true) && (accountId === undefined || Boolean(accountId)),
  });
}

export function useApp(slug: string, options?: Options<App>, accountId?: string) {
  return useQuery({
    queryKey: accountId === undefined ? keys.app(slug) : ['apps', 'account', accountId, slug],
    queryFn: ({ signal }) =>
      unwrap(api.GET('/v1/apps/{slug}', { params: { path: { slug } }, signal })),
    enabled: Boolean(slug),
    ...options,
  });
}

/**
 * One call for every app's metrics.
 *
 * The per-app endpoint exists, but the rollup costs 6 PromQL round-trips
 * regardless of app count where a per-app fan-out costs 7N — on a list page
 * that difference is the whole page.
 */
export function useAppsMetrics(range: MetricsRange = '24h', options?: Options<AppsMetrics>) {
  return useQuery({
    queryKey: keys.appsMetrics(range),
    queryFn: () => unwrap(api.GET('/v1/apps/metrics', { params: { query: { range } } })),
    // Prometheus fan-out — the one family that does not refetch on focus.
    refetchOnWindowFocus: false,
    ...options,
  });
}

export type AppsMetrics = components['schemas']['AppsMetricsResponse'];

export function useAppMetrics(
  slug: string,
  range: MetricsRange = '24h',
  options?: Options<AppMetrics>
) {
  return useQuery({
    queryKey: keys.appMetrics(slug, range),
    queryFn: () =>
      unwrap(api.GET('/v1/apps/{slug}/metrics', { params: { path: { slug }, query: { range } } })),
    // Prometheus fan-out — the one family that does not refetch on focus.
    refetchOnWindowFocus: false,
    ...options,
    enabled: Boolean(slug) && options?.enabled !== false,
  });
}

export function useAppSlo(
  slug: string,
  window: AppSLOWindow = '24h',
  options?: Options<components['schemas']['AppSLOResponse']>
) {
  return useQuery({
    queryKey: keys.appSlo(slug, window),
    queryFn: () =>
      unwrap(api.GET('/v1/apps/{slug}/slo', { params: { path: { slug }, query: { window } } })),
    // Prometheus fan-out — the one family that does not refetch on focus.
    refetchOnWindowFocus: false,
    ...options,
    enabled: Boolean(slug) && options?.enabled !== false,
  });
}

/**
 * Routes observed on an app, from gatewayd's per-route metrics.
 *
 * `source: 'unavailable'` means route metrics are off for this app — the flag
 * is plan-gated and Free always reads false — so an empty list there means
 * "not measured", not "no routes".
 */
export function useAppRoutes(slug: string, environment?: string) {
  return useQuery({
    // Production keeps today's request (no selector); another environment
    // reads its own traffic with ?environment= and caches apart.
    queryKey: environment ? ['apps', slug, 'routes', environment] : ['apps', slug, 'routes'],
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/routes', {
          params: environment ? { path: { slug }, query: { environment } } : { path: { slug } },
        })
      ),
    enabled: Boolean(slug),
  });
}

/* ------------------------------------------------------------------ *
 * Deployments
 * ------------------------------------------------------------------ */

export function useDeployments(
  limit = 50,
  options?: Options<components['schemas']['DeploymentListResponse']>
) {
  return useQuery({
    queryKey: [...keys.deployments, limit],
    queryFn: () => unwrap(api.GET('/v1/deployments', { params: { query: { limit } } })),
    ...options,
  });
}

/**
 * Account-wide deployment history, paged newest-first by the API cursor.
 * Overview pages keep using the first-page `useDeployments` query; the full
 * history page opts into this query so it can load older releases on demand.
 */
export function useInfiniteDeployments(limit = 50) {
  return useInfiniteQuery({
    queryKey: [...keys.deployments, 'history', limit],
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET('/v1/deployments', {
          params: { query: { limit, ...(pageParam ? { before: pageParam } : {}) } },
        })
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.next_before ?? undefined,
    retry: retryPolicy,
  });
}

/**
 * App-scoped deployment history, paged newest-first by the API's opaque
 * timestamp cursor. Keeping this separate from the account-wide feed prevents
 * a busy account from truncating one app's release history at an arbitrary
 * global page boundary.
 */
export function useAppDeployments(slug: string, limit = 50) {
  return useInfiniteQuery({
    queryKey: [...keys.appDeployments(slug), limit],
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET('/v1/apps/{slug}/deployments', {
          params: {
            path: { slug },
            query: { limit, ...(pageParam ? { before: pageParam } : {}) },
          },
        })
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.next_before ?? undefined,
    enabled: Boolean(slug),
    retry: retryPolicy,
    // Keep the landing view's latest release current during a deployment.
    // Old pages must not keep polling after the newest attempt is terminal.
    refetchInterval: (query) => {
      if (query.state.error) return false;
      const latest = query.state.data?.pages[0]?.items[0];
      return latest && !isDeploymentTerminal(latest.status) ? 2_500 : false;
    },
  });
}

/**
 * Read the newest deployment for every app in one account-scoped request.
 * The batch is authoritative for workflow version/state metadata because the
 * paginated global history can omit quieter apps.
 */
export function useLatestAppDeployments() {
  return useQuery<components['schemas']['LatestDeploymentsByAppResponse'], Error>({
    queryKey: keys.latestDeploymentsByApp,
    queryFn: () => unwrap(api.GET('/v1/deployments/latest-by-app', {})),
    retry: retryPolicy,
    refetchInterval: (query) => {
      const items = query.state.data?.items ?? [];
      return items.some((deployment) => !isDeploymentTerminal(deployment.status)) ? 2_500 : false;
    },
  });
}

export function useDeployment(id: string, options?: Options<Deployment>, accountId?: string) {
  return useQuery({
    queryKey:
      accountId === undefined ? ['deployments', id] : ['deployments', 'account', accountId, id],
    queryFn: () => unwrap(api.GET('/v1/deployments/{id}', { params: { path: { id } } })),
    enabled: Boolean(id),
    ...options,
  });
}

/**
 * The app-scoped release cockpit: selected deployment, its predecessor, the
 * non-secret field diff, and the exact superseded deployment rollback would
 * currently promote.
 */
export function useDeploymentSummary(slug: string, id: string) {
  return useQuery({
    queryKey: keys.deploymentSummary(slug, id),
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/deployments/{id}/summary', {
          params: { path: { slug, id } },
        })
      ),
    enabled: Boolean(slug && id),
  });
}

export function useUpdateDeploymentMinInstances() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, min_instances }: { id: string; min_instances: number }) =>
      unwrap(
        api.PATCH('/v1/deployments/{id}', {
          params: { path: { id } },
          body: { min_instances },
        })
      ),
    onSuccess: (_data, { id }) => {
      void qc.invalidateQueries({ queryKey: ['deployments', id] });
      void qc.invalidateQueries({ queryKey: keys.deployments });
    },
  });
}

/**
 * `expected_serving_deployment_id` pins the release shown serving all
 * traffic, or `''` for "no other release holds any"; a stale pin answers
 * `409 traffic_serving_changed` without changing traffic
 * (handlers_ext.go:2302-2303, :2343-2344).
 */
export function useUpdateDeploymentTraffic() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      ...body
    }: {
      id: string;
      traffic_percent: number;
      expected_serving_deployment_id?: string;
    }) =>
      unwrap(
        api.PATCH('/v1/deployments/{id}/traffic', {
          params: { path: { id } },
          body,
        })
      ),
    onSuccess: (_data, { id }) => {
      void qc.invalidateQueries({ queryKey: ['deployments', id] });
      void qc.invalidateQueries({ queryKey: keys.deployments });
    },
    // A refused pin means traffic moved elsewhere: what serves must be re-read.
    onSettled: () => qc.invalidateQueries({ queryKey: keys.apps }),
  });
}

/**
 * Cancel a deployment that is still in flight.
 *
 * The API answers 409 for a terminal-state race. Refresh both global and app
 * histories after every result; a conflict does not imply the release is live.
 */
export function useCancelDeployment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ slug, id }: { slug: string; id: string }) =>
      unwrap(
        api.POST('/v1/apps/{slug}/deployments/{id}/cancel', { params: { path: { slug, id } } })
      ),
    // Mutation retries can create another attempt; retry is an explicit action.
    retry: false,
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: keys.deployments }),
        qc.invalidateQueries({ queryKey: keys.apps }),
      ]),
  });
}

/**
 * Retry a failed deployment from a named stage.
 *
 * The API duplicates the row rather than mutating it and answers 202 with a new
 * deployment, so this invalidates the list instead of patching the failed row —
 * the retry is a separate event and the timeline is supposed to show both.
 */
export function useRetryDeployment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, from_stage }: { id: string; from_stage: RetryStage }) =>
      unwrap(
        api.POST('/v1/deployments/{id}/retry', { params: { path: { id } }, body: { from_stage } })
      ),
    // Mutation retries can create another attempt; retry is an explicit action.
    retry: false,
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: keys.deployments }),
        qc.invalidateQueries({ queryKey: keys.apps }),
      ]),
  });
}

/**
 * The closed six-stage summary a deploy leaves behind (ADR-117). The wire is
 * the raw `deployments.stage_state` column, so every field is optional; the
 * 404 for an unknown or cross-account id is the only error branch.
 */
export type DeploymentStages = NonNullable<
  paths['/v1/deployments/{id}/stages']['get']['responses'][200]['content']['application/json']
>;

export function useDeploymentStages(id: string) {
  return useQuery({
    queryKey: ['deployments', id, 'stages'],
    queryFn: () => unwrap(api.GET('/v1/deployments/{id}/stages', { params: { path: { id } } })),
    enabled: Boolean(id),
  });
}

/** Reverse-chronological deployment_audit rows; `limit` is echoed back clamped. */
export function useDeploymentAudit(id: string, limit = 50) {
  return useQuery({
    queryKey: ['deployments', id, 'audit', limit],
    queryFn: () =>
      unwrap(api.GET('/v1/deployments/{id}/audit', { params: { path: { id }, query: { limit } } })),
    enabled: Boolean(id),
  });
}

/**
 * The per-deployment preview host. `alive=false` comes back as a 200 with an
 * empty url, so a closed preview is data, not an error.
 */
export function useDeploymentPreviewUrl(id: string) {
  return useQuery({
    queryKey: ['deployments', id, 'url'],
    queryFn: () => unwrap(api.GET('/v1/deployments/{id}/url', { params: { path: { id } } })),
    enabled: Boolean(id),
  });
}

/**
 * Advance a persisted canary by one stage. The caller sends the step it saw;
 * a stale step answers `409 canary_step_conflict`, which is the API refusing
 * to double-advance, not a failure to act on.
 */
export function useAdvanceCanary() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: components['schemas']['AdvanceCanaryRequest'] & { id: string }) =>
      unwrap(
        api.POST('/v1/deployments/{id}/canary/advance', {
          params: { path: { id } },
          body,
        })
      ),
    onSettled: (_data, _err, { id }) => {
      void qc.invalidateQueries({ queryKey: ['deployments', id] });
      void qc.invalidateQueries({ queryKey: keys.deployments });
    },
  });
}

/** Priority of a still-pending deployment: 0 deploys next, 100 is FIFO, 1000 is background. */
export function useReorderDeployment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, priority }: { id: string; priority: number }) =>
      unwrap(
        api.POST('/v1/deployments/{id}/reorder', { params: { path: { id } }, body: { priority } })
      ),
    onSettled: (_data, _err, { id }) => {
      void qc.invalidateQueries({ queryKey: ['deployments', id] });
      void qc.invalidateQueries({ queryKey: keys.deployments });
    },
  });
}

/**
 * Soft-delete superseded, failed and cancelled deployments older than the
 * cutoff. The API defaults to 168h; it is sent explicitly so the request says
 * what it does.
 */
export function useClearObsoleteDeployments() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ slug, older_than = '168h' }: { slug: string; older_than?: string }) =>
      unwrap(
        api.POST('/v1/apps/{slug}/deployments/clear-obsolete', {
          params: { path: { slug } },
          body: { older_than },
        })
      ),
    onSettled: (_data, _err, { slug }) => {
      void qc.invalidateQueries({ queryKey: keys.deployments });
      void qc.invalidateQueries({ queryKey: keys.appDeployments(slug) });
    },
  });
}

/* ------------------------------------------------------------------ *
 * Traffic mirroring (ADR-124 / ADR-125)
 * ------------------------------------------------------------------ */

export type MirrorRule = components['schemas']['MirrorRuleResponse'];
export type MirrorWindow = '1h' | '24h' | '7d';

export function useMirrorRules(slug: string) {
  return useQuery({
    queryKey: ['apps', slug, 'mirrors'],
    queryFn: () => unwrap(api.GET('/v1/apps/{slug}/mirrors', { params: { path: { slug } } })),
    enabled: Boolean(slug),
  });
}

export function useCreateMirrorRule(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: components['schemas']['CreateMirrorRuleRequest']) =>
      unwrap(api.POST('/v1/apps/{slug}/mirrors', { params: { path: { slug } }, body })),
    onSettled: () => void qc.invalidateQueries({ queryKey: ['apps', slug, 'mirrors'] }),
  });
}

export function useUpdateMirrorRule(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      ...body
    }: { id: string } & components['schemas']['UpdateMirrorRuleRequest']) =>
      unwrap(api.PATCH('/v1/apps/{slug}/mirrors/{id}', { params: { path: { slug, id } }, body })),
    onSettled: () => void qc.invalidateQueries({ queryKey: ['apps', slug, 'mirrors'] }),
  });
}

export function useDeleteMirrorRule(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE('/v1/apps/{slug}/mirrors/{id}', { params: { path: { slug, id } } })),
    onSettled: () => void qc.invalidateQueries({ queryKey: ['apps', slug, 'mirrors'] }),
  });
}

/**
 * Drift counts over a trailing window. `mean_latency_diff_ms` is signed —
 * positive means the mirror answered slower than the source — so the sign is
 * the finding and the number is its size.
 */
export function useMirrorSummary(slug: string, id: string, window: MirrorWindow) {
  return useQuery({
    queryKey: ['apps', slug, 'mirrors', id, 'summary', window],
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/mirrors/{id}/summary', {
          params: { path: { slug, id }, query: { window } },
        })
      ),
    enabled: Boolean(slug && id),
  });
}

/** The closed-6 stage vocabulary the retry endpoint accepts (ADR-117). */
export type RetryStage = components['schemas']['RetryDeploymentRequest']['from_stage'];

/* ------------------------------------------------------------------ *
 * Mutations
 *
 * Each invalidates the families its write can affect, rather than patching the
 * cache by hand — the server is the authority on what a deploy did, and a
 * hand-patched cache is how a console starts lying about state.
 * ------------------------------------------------------------------ */

export function useDeleteApp() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (slug: string) =>
      unwrap(api.DELETE('/v1/apps/{slug}', { params: { path: { slug } } })),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.account });
      void qc.invalidateQueries({ queryKey: keys.apps });
    },
  });
}

/** Wakes a parked app. The platform scales to zero, so this is a real action. */
export function useWakeApp() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (slug: string) =>
      unwrap(api.POST('/v1/apps/{slug}/wake', { params: { path: { slug } } })),
    onSuccess: (_data, slug) => {
      void qc.invalidateQueries({ queryKey: keys.apps });
      void qc.invalidateQueries({ queryKey: keys.app(slug) });
    },
  });
}

export function useParkApp() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (slug: string) =>
      unwrap(api.POST('/v1/apps/{slug}/park', { params: { path: { slug } } })),
    onSuccess: (_data, slug) => {
      void qc.invalidateQueries({ queryKey: keys.apps });
      void qc.invalidateQueries({ queryKey: keys.app(slug) });
    },
  });
}

/** Partial update of an app's runtime settings — `PATCH /v1/apps/{slug}`. */
export function useUpdateApp(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: components['schemas']['UpdateAppRequest']) =>
      unwrap(api.PATCH('/v1/apps/{slug}', { params: { path: { slug } }, body })),
    // A settings toggle moves the moment it is flipped; a rejected PATCH
    // rolls it back alongside the error toast.
    onMutate: (body) =>
      applyOptimistic<App>(qc, { queryKey: keys.app(slug), exact: true }, (old) => ({
        ...old,
        ...(body as Partial<App>),
      })),
    onError: (_err, _body, rollback) => rollback?.(),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: keys.apps });
      void qc.invalidateQueries({ queryKey: keys.app(slug) });
    },
  });
}

/** Changes the slug, which is also the subdomain — `POST /v1/apps/{slug}/rename`. */
export function useRenameApp(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (newSlug: string) =>
      unwrap(
        api.POST('/v1/apps/{slug}/rename', {
          params: { path: { slug } },
          body: { new_slug: newSlug },
        })
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.apps });
      void qc.invalidateQueries({ queryKey: keys.deployments });
    },
  });
}

/**
 * A new deployment from a Git ref — `POST /v1/apps/{slug}/deployments/source-ref`.
 *
 * The only deploy the console can start on its own: the other constructor
 * wants an image reference, which means a registry the browser has no
 * business holding credentials for.
 */
export function useDeployFromRef(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: components['schemas']['SourceRefDeployRequest']) =>
      unwrap(
        api.POST('/v1/apps/{slug}/deployments/source-ref', {
          params: { path: { slug } },
          body,
        })
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.apps });
      void qc.invalidateQueries({ queryKey: keys.app(slug) });
      void qc.invalidateQueries({ queryKey: keys.deployments });
    },
  });
}

export type RollbackInput = string | { slug: string; targetDeploymentId?: string };

export function useRollback() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: RollbackInput) => {
      const slug = typeof input === 'string' ? input : input.slug;
      const targetDeploymentId = typeof input === 'string' ? undefined : input.targetDeploymentId;
      return unwrap(
        api.POST('/v1/apps/{slug}/rollback', {
          params: { path: { slug } },
          ...(targetDeploymentId ? { body: { target_deployment_id: targetDeploymentId } } : {}),
        })
      );
    },
    onSuccess: (_data, input) => {
      const slug = typeof input === 'string' ? input : input.slug;
      void qc.invalidateQueries({ queryKey: keys.apps });
      void qc.invalidateQueries({ queryKey: keys.app(slug) });
      void qc.invalidateQueries({ queryKey: keys.deployments });
    },
  });
}

/* ------------------------------------------------------------------ *
 * Account-level reads used by more than one page
 * ------------------------------------------------------------------ */

export function useDomains() {
  return useQuery({
    queryKey: keys.domains,
    queryFn: () => unwrap(api.GET('/v1/domains', {})),
  });
}

export function useCrons() {
  return useQuery({
    queryKey: keys.crons,
    queryFn: () => unwrap(api.GET('/v1/crons', {})),
  });
}

/**
 * Triggers — the unified event-source primitive (spec §4.10, ADR-100).
 *
 * Account-wide like crons, not per-app, so this page is a sidebar entry
 * rather than an app tab even though every trigger names an app.
 */
export function useTriggers() {
  return useQuery({
    queryKey: keys.triggers,
    queryFn: () => unwrap(api.GET('/v1/triggers', {})),
  });
}

/**
 * Jobs — batch and recurring workloads (spec §14.A), account-wide like
 * triggers rather than per-app.
 *
 * Plan-gated: `ErrPlanJobsNotAllowed` answers `402 jobs_not_allowed` on Free.
 * The spec's prose also mentions a 404 for the same gate; the handler returns
 * 402, so that is what the UI branches on.
 */
export function useJobs(selectedId?: string, enabled = true) {
  return useQuery({
    queryKey: selectedId ? [...keys.jobs, { selectedId }] : keys.jobs,
    queryFn: async ({ signal }) => {
      let offset = 0;
      const read = (next: number) =>
        unwrap(api.GET('/v1/jobs', { params: { query: { offset: next } }, signal }));
      let page = await read(offset);
      const jobs = [...page.jobs];
      while (
        selectedId &&
        !jobs.some((job) => job.id === selectedId) &&
        page.next_offset > offset
      ) {
        offset = page.next_offset;
        page = await read(offset);
        jobs.push(...page.jobs);
      }
      return { ...page, jobs };
    },
    enabled,
  });
}

/**
 * Account-wide workload history, paged by the API's offset cursor. The
 * Workloads section uses this for browsing; selected deep links
 * stay on `useJobs`, which can walk pages until it finds the requested job.
 */
export function useInfiniteJobs(limit = 50, enabled = true) {
  return useInfiniteQuery({
    queryKey: [...keys.jobs, 'history', limit],
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET('/v1/jobs', {
          params: { query: { limit, offset: pageParam } },
        })
      ),
    initialPageParam: 0,
    getNextPageParam: (lastPage) =>
      lastPage.next_offset >= 0 && lastPage.next_offset > lastPage.offset
        ? lastPage.next_offset
        : undefined,
    enabled,
    retry: retryPolicy,
  });
}

export function useCreateJob() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: components['schemas']['CreateJobRequest']) =>
      unwrap(api.POST('/v1/jobs', { body })),
    onSuccess: (job) => {
      qc.setQueryData([...keys.jobs, job.name], job);
      return qc.invalidateQueries({ queryKey: keys.jobs });
    },
  });
}

/** Fresh account-wide capacity, not a count of the currently visible app rows. */
export function useAppCapacity() {
  return useQuery({
    queryKey: [...keys.account, 'capacity'],
    queryFn: () => unwrap(api.GET('/v1/account', {})),
    refetchInterval: 30_000,
  });
}

/**
 * One job's definition. The list carries enough to choose a job; this carries
 * the fields that explain how a run will behave — the command, the env
 * overrides, the per-task timeout and the retry ceiling.
 */
export function useJob(name: string | null) {
  return useQuery({
    queryKey: [...keys.jobs, name],
    queryFn: () => unwrap(api.GET('/v1/jobs/{name}', { params: { path: { name: name! } } })),
    enabled: Boolean(name),
  });
}

/** One run, refreshed while it is still moving. */
export function useJobRun(name: string | null, runId: string | null) {
  return useQuery({
    queryKey: [...keys.jobs, name, 'runs', runId],
    queryFn: () =>
      unwrap(
        api.GET('/v1/jobs/{name}/runs/{id}', { params: { path: { name: name!, id: runId! } } })
      ),
    enabled: Boolean(name && runId),
    refetchInterval: (query) =>
      query.state.data && ['queued', 'running'].includes(query.state.data.aggregate_status)
        ? 5_000
        : false,
  });
}

export function useJobRuns(name: string | null, selectedId?: string | null) {
  return useQuery({
    queryKey: selectedId ? ['jobs', name, 'runs', { selectedId }] : ['jobs', name, 'runs'],
    enabled: name !== null,
    queryFn: async ({ signal }) => {
      let offset = 0;
      const read = (next: number) =>
        unwrap(
          api.GET('/v1/jobs/{name}/runs', {
            params: { path: { name: name! }, query: { offset: next } },
            signal,
          })
        );
      let page = await read(offset);
      const runs = [...page.runs];
      while (
        selectedId &&
        !runs.some((run) => run.id === selectedId) &&
        page.next_offset > offset
      ) {
        offset = page.next_offset;
        page = await read(offset);
        runs.push(...page.runs);
      }
      return { ...page, runs };
    },
  });
}

export function useJobTasks(
  name: string | null,
  runId: string | null,
  selectedIndex?: number | null
) {
  return useQuery({
    queryKey:
      selectedIndex != null
        ? ['jobs', name, 'runs', runId, 'tasks', { selectedIndex }]
        : ['jobs', name, 'runs', runId, 'tasks'],
    enabled: name !== null && runId !== null,
    queryFn: async ({ signal }) => {
      let offset = 0;
      const read = (next: number) =>
        unwrap(
          api.GET('/v1/jobs/{name}/runs/{id}/tasks', {
            params: { path: { name: name!, id: runId! }, query: { offset: next } },
            signal,
          })
        );
      let page = await read(offset);
      const tasks = [...page.tasks];
      while (
        selectedIndex != null &&
        !tasks.some((task) => task.task_index === selectedIndex) &&
        page.next_offset > offset
      ) {
        offset = page.next_offset;
        page = await read(offset);
        tasks.push(...page.tasks);
      }
      return { ...page, tasks };
    },
  });
}

/**
 * Tail of one task's log. The response carries `truncated` and `max_bytes`,
 * so a cut log can say it was cut rather than passing for the whole thing.
 */
export function useJobTaskLog(name: string, runId: string, taskIndex: number | null) {
  return useQuery({
    queryKey: ['jobs', name, 'runs', runId, 'tasks', taskIndex, 'logs'],
    enabled: taskIndex !== null,
    queryFn: () =>
      unwrap(
        api.GET('/v1/jobs/{name}/runs/{id}/tasks/{idx}/logs', {
          params: { path: { name, id: runId, idx: taskIndex! } },
        })
      ),
  });
}

/** Cancel an in-flight run. Answers the post-cancel aggregate, not 204. */
export function useCancelJobRun() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ name, runId }: { name: string; runId: string }) =>
      unwrap(
        api.POST('/v1/jobs/{name}/runs/{id}/cancel', {
          params: { path: { name, id: runId } },
        })
      ),
    onSettled: (_d, _e, vars) => qc.invalidateQueries({ queryKey: ['jobs', vars.name] }),
  });
}

/**
 * Fan out a run of a job (`POST /v1/jobs/{name}/runs`). The answer is the new
 * run in `queued`, not a finished one. `idempotencyKey` is chosen by the caller
 * so a retry of the same intent replays the first run instead of billing a
 * second.
 */
export function useStartJobRun() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      name,
      tasks,
      idempotencyKey,
    }: {
      name: string;
      tasks: number;
      idempotencyKey: string;
    }) =>
      unwrap(
        api.POST('/v1/jobs/{name}/runs', {
          params: { path: { name }, header: { 'Idempotency-Key': idempotencyKey } },
          body: { tasks },
        })
      ),
    // Awaited so the run list already holds the new run when the caller
    // selects it, rather than briefly reporting "Run not found".
    onSuccess: () => qc.invalidateQueries({ queryKey: [...keys.jobs] }),
  });
}

/**
 * Soft-delete a job. The API answers 409 `job_has_live_instances` while any of
 * its tasks is still in flight.
 */
export function useDeleteJob() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (name: string) => {
      try {
        return await unwrap(api.DELETE('/v1/jobs/{name}', { params: { path: { name } } }));
      } catch (error) {
        // A delete is a soft delete and every read of a deleted job is a 404,
        // so a 404 means it is already gone. Succeeding here (rather than in
        // the caller) lets onSuccess drop the stale list row and detail query.
        if (error instanceof ApiError && error.status === 404) return undefined;
        throw error;
      }
    },
    onSuccess: async (_none, name) => {
      // Refresh the lists, but not the deleted job's own detail and runs: they
      // would only come back 404 while the page is still showing them.
      await qc.invalidateQueries({
        queryKey: keys.jobs,
        predicate: (query) => query.queryKey[1] !== name,
      });
      qc.removeQueries({ queryKey: [...keys.jobs, name] });
    },
  });
}

/**
 * Pause or resume a job (`PATCH /v1/jobs/{name}` with `status`). apid refuses
 * the change with 409 while any task is queued or claimed; a paused job answers
 * 409 to a run start.
 */
export function useSetJobStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ name, status }: { name: string; status: 'active' | 'paused' }) =>
      unwrap(api.PATCH('/v1/jobs/{name}', { params: { path: { name } }, body: { status } })),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.jobs }),
  });
}

export type Job = components['schemas']['JobResponse'];
export type JobRun = components['schemas']['JobRunResponse'];
export type JobTask = components['schemas']['JobTaskResponse'];

/**
 * The production debugger (ADR-127).
 *
 * Plan-gated: `DebugTelemetryEnabled` is false on Free, so every one of these
 * answers `402 plan_feature_gated` there. That is a fact about the plan, not a
 * failure, and the page says so rather than showing an error.
 *
 * The window is clamped server-side to `DebugTelemetryRetentionDays`, so the
 * UI offers only windows the plan actually retains — asking for 7 days on a
 * 3-day plan silently returns 3, and a console that showed "7 days" over that
 * would be lying about what it drew.
 */
export const DEBUG_REQUEST_SAMPLE_LIMIT = 20;

export function useDebugRequests(slug: string, since: string, route?: string) {
  return useQuery({
    queryKey: [
      'apps',
      slug,
      'debug',
      'requests',
      since,
      { route: route || null, limit: DEBUG_REQUEST_SAMPLE_LIMIT },
    ],
    enabled: Boolean(slug),
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/debug/requests', {
          params: {
            path: { slug },
            query: { since, limit: DEBUG_REQUEST_SAMPLE_LIMIT, ...(route ? { route } : {}) },
          },
        })
      ),
  });
}

type DebugRequestQuery = NonNullable<
  paths['/v1/apps/{slug}/debug/requests']['get']['parameters']['query']
>;

export function useScopedDebugRequests(slug: string, query: DebugRequestQuery | undefined) {
  return useInfiniteQuery({
    queryKey: ['apps', slug, 'debug', 'requests', query],
    enabled: Boolean(slug && query),
    initialPageParam: '',
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET('/v1/apps/{slug}/debug/requests', {
          params: {
            path: { slug },
            query: {
              ...query,
              limit: DEBUG_REQUEST_SAMPLE_LIMIT,
              ...(pageParam && { cursor: pageParam }),
            },
          },
        })
      ),
    getNextPageParam: (page) => page.next_cursor || undefined,
  });
}

export function useDebugRegressions(slug: string, since: string) {
  return useQuery({
    queryKey: ['apps', slug, 'debug', 'regressions', since],
    enabled: Boolean(slug),
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/debug/regressions', {
          params: { path: { slug }, query: { since } },
        })
      ),
  });
}

type DebugCompareRequest = components['schemas']['DebugCompareRequest'];

function compareDeployments(slug: string, body: DebugCompareRequest) {
  return unwrap(api.POST('/v1/apps/{slug}/debug/compare', { params: { path: { slug } }, body }));
}

/**
 * Per-route latency for two deployments over one window.
 *
 * The body calls them `source` and `mirror`, but the handler simply runs the
 * same per-route query against each deployment id — there is no mirror
 * relationship required, so this compares any two deployments. That is what
 * makes it answer "did the last deploy make this route slower?".
 */
export function useCompareDeployments(slug: string) {
  return useMutation({ mutationFn: (body: DebugCompareRequest) => compareDeployments(slug, body) });
}

export function useSavedPerformanceComparison(slug: string, body: DebugCompareRequest | undefined) {
  return useQuery({
    queryKey: ['saved-release-performance', slug, body],
    enabled: Boolean(body),
    queryFn: () => compareDeployments(slug, body!),
  });
}

const performanceHistoryKey = (slug: string, deploymentId: string) =>
  ['release-performance-snapshots', slug, deploymentId] as const;
const performanceSnapshotKey = (slug: string, id: string) =>
  ['release-performance-snapshot', slug, id] as const;

export function useReleasePerformanceSnapshots(
  slug: string,
  deploymentId: string,
  view?: 'rollout_stages'
) {
  const key = performanceHistoryKey(slug, deploymentId);
  return useInfiniteQuery({
    queryKey: view ? [...key, view] : key,
    initialPageParam: '',
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET('/v1/apps/{slug}/release-performance-snapshots', {
          params: {
            path: { slug },
            query: view
              ? { deployment_id: deploymentId, view, ...(pageParam && { after: pageParam }) }
              : { deployment_id: deploymentId, ...(pageParam && { before: pageParam }) },
          },
        })
      ),
    getNextPageParam: (page) => (view ? page.next_after : page.next_before) || undefined,
    refetchInterval: (query) => {
      if (view) {
        const active = query.state.data?.pages.some((page) =>
          [...(page.rollout_stages ?? []), ...(page.promotions ?? [])].some(
            ({ status }) =>
              status === 'in_progress' ||
              status === 'waiting_for_telemetry' ||
              status === 'pending_capture'
          )
        );
        return active ? 30_000 : false;
      }
      const status = query.state.data?.pages[0]?.automatic_capture?.status;
      return status === 'waiting_for_telemetry' || status === 'pending_capture' ? 30_000 : false;
    },
  });
}

export function useReleasePerformanceSnapshot(slug: string, id: string) {
  return useQuery({
    queryKey: performanceSnapshotKey(slug, id),
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/release-performance-snapshots/{id}', {
          params: { path: { slug, id } },
        })
      ),
  });
}

export function useSaveReleasePerformanceSnapshot(slug: string, deploymentId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: components['schemas']['SaveReleasePerformanceSnapshotRequest']) =>
      unwrap(
        api.POST('/v1/apps/{slug}/release-performance-snapshots', {
          params: { path: { slug } },
          body,
        })
      ),
    onSuccess: (snapshot) => {
      client.setQueryData(performanceSnapshotKey(slug, snapshot.id), snapshot);
      void client.invalidateQueries({ queryKey: performanceHistoryKey(slug, deploymentId) });
    },
  });
}

/** The five per-state counts. Scalars, so they stay scalars — no chart. */
export function useTriggerMetrics(id: string | null) {
  return useQuery({
    queryKey: id ? [...keys.trigger(id), 'metrics'] : [...keys.triggers, null, 'metrics'],
    enabled: id !== null,
    queryFn: () => unwrap(api.GET('/v1/triggers/{id}/metrics', { params: { path: { id: id! } } })),
  });
}

export function useTriggerRecords(id: string | null, state: TriggerRecordState | '') {
  return useQuery({
    queryKey: id
      ? [...keys.trigger(id), 'records', state]
      : [...keys.triggers, null, 'records', state],
    enabled: id !== null,
    queryFn: () =>
      unwrap(
        api.GET('/v1/triggers/{id}/records', {
          params: { path: { id: id! }, query: state ? { state } : {} },
        })
      ),
  });
}

export function useTriggerDeadLetter(id: string | null, reason: TriggerDeadLetterReason | '') {
  return useQuery({
    queryKey: id ? [...keys.trigger(id), 'dlq', reason] : [...keys.triggers, null, 'dlq', reason],
    enabled: id !== null,
    queryFn: () =>
      unwrap(
        api.GET('/v1/triggers/{id}/dlq', {
          params: { path: { id: id! }, query: reason ? { reason } : {} },
        })
      ),
  });
}

/**
 * Pause and resume are the cheapest way to stop a misbehaving trigger, so
 * they live on the row rather than behind a detail view.
 */
/**
 * Create a broker trigger. `kind=cron` is refused by this endpoint — the
 * handler answers 400 and points at `POST /v1/crons` — so the console offers
 * the five broker kinds here and sends cron to the Crons page.
 */
export function useCreateTrigger() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: components['schemas']['CreateTriggerRequest']) =>
      unwrap(api.POST('/v1/triggers', { body })),
    onSettled: () => void qc.invalidateQueries({ queryKey: keys.triggers }),
  });
}

function invalidateTrigger(qc: QueryClient, id: string): Promise<unknown> {
  return Promise.all([
    qc.invalidateQueries({ queryKey: keys.triggers }),
    qc.invalidateQueries({ queryKey: keys.trigger(id) }),
  ]);
}

export function useUpdateTrigger() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: string;
      body: components['schemas']['UpdateTriggerRequest'];
    }) => unwrap(api.PATCH('/v1/triggers/{id}', { params: { path: { id } }, body })),
    onSettled: (_data, _error, variables) => invalidateTrigger(qc, variables.id),
  });
}

/** Delete a trigger. `kind` is immutable, so a change of source is delete-and-recreate. */
export function useDeleteTrigger() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE('/v1/triggers/{id}', { params: { path: { id } } })),
    onSettled: (_data, _error, id) => invalidateTrigger(qc, id),
  });
}

export function useSetTriggerEnabled() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
      unwrap(
        enabled
          ? api.POST('/v1/triggers/{id}/resume', { params: { path: { id } } })
          : api.POST('/v1/triggers/{id}/pause', { params: { path: { id } } })
      ),
    onSettled: (_data, _error, variables) => invalidateTrigger(qc, variables.id),
  });
}

/**
 * Push one record back into the dispatch queue.
 *
 * The API answers 409 `trigger_dlq_retry_failed` when the record's state was
 * neither `retry` nor `dead_letter` — a record that already succeeded, or is
 * mid-flight, has nothing to re-drive. That is a state to explain, not a
 * failure to report.
 *
 * Invalidates the whole trigger family: a retried record leaves the dead-letter
 * list and changes the per-state counts, and seeing both move is the
 * confirmation the action worked.
 */
export function useRetryTriggerRecord() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ triggerId, recordId }: { triggerId: string; recordId: string }) =>
      unwrap(
        api.POST('/v1/triggers/{id}/records/{rid}/retry', {
          params: { path: { id: triggerId, rid: recordId } },
        })
      ),
    onSettled: (_d, _e, vars) => qc.invalidateQueries({ queryKey: ['triggers', vars.triggerId] }),
  });
}

/** Discard a record without re-firing it. Irreversible, hence the confirm. */
export function useDropTriggerRecord() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ triggerId, recordId }: { triggerId: string; recordId: string }) =>
      unwrap(
        api.POST('/v1/triggers/{id}/records/{rid}/drop', {
          params: { path: { id: triggerId, rid: recordId } },
        })
      ),
    onSettled: (_d, _e, vars) => qc.invalidateQueries({ queryKey: ['triggers', vars.triggerId] }),
  });
}

export type TriggerRecordState = components['schemas']['TriggerRecordState'];
export type TriggerDeadLetterReason = components['schemas']['TriggerDeadLetterReason'];
export type Trigger = components['schemas']['Trigger'];

export function useApiKeys() {
  return useQuery({
    queryKey: keys.keys,
    queryFn: () => unwrap(api.GET('/v1/keys', {})),
  });
}

export function useInvoices() {
  return useQuery({
    queryKey: keys.invoices,
    queryFn: () => unwrap(api.GET('/v1/invoices', {})),
  });
}

/**
 * Account billing history, paged newest-first by the API's RFC3339Nano cursor.
 * The invoices page uses this instead of silently dropping older billing
 * records after the server's default page.
 */
/**
 * Invoice history for the active workspace: the organization's own billing
 * subject in a company workspace (GET /v1/orgs/{slug}/invoices, the same
 * handler and shape), the account's otherwise.
 */
export function useInfiniteInvoices(limit = 50) {
  const { org } = useWorkspaceTarget();
  return useInfiniteQuery({
    queryKey: [...keys.invoices, 'history', org ?? 'personal', limit],
    queryFn: ({ pageParam }) => {
      const query = { limit, ...(pageParam ? { before: pageParam } : {}) };
      return org
        ? unwrap(api.GET('/v1/orgs/{slug}/invoices', { params: { path: { slug: org }, query } }))
        : unwrap(api.GET('/v1/invoices', { params: { query } }));
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.next_before ?? undefined,
    retry: retryPolicy,
  });
}

export function useUsageSummary(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: keys.usageSummary,
    queryFn: () => unwrap(api.GET('/v1/usage/summary', {})),
    refetchInterval: 30_000,
    enabled: options?.enabled ?? true,
  });
}

export type AccountUsage = components['schemas']['AccountUsageResponse'];

/**
 * The signed-in account's usage projection for the current UTC month: the
 * compute summary (with its daily rollups) plus object storage and managed
 * PostgreSQL when the account has them. An absent service block means the
 * service is not enabled; a configured service that cannot be read fails the
 * whole projection (faas handlers_ext.go accountUsage), so a missing meter is
 * never shown as zero. Account-only: there is no organization variant.
 */
export function useAccountUsage(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: [...keys.usage, 'account'],
    queryFn: ({ signal }) => unwrap(api.GET('/v1/account/usage', { signal })),
    refetchInterval: 30_000,
    retry: retryPolicy,
    enabled: options?.enabled ?? true,
  });
}

export function useInstances(options?: Options<components['schemas']['ListInstancesResponse']>) {
  return useQuery({
    queryKey: keys.instances,
    // The overview only needs a single fresh snapshot. Ask for the largest
    // page so the common case is complete; it checks next_before and fails
    // closed when an unusually large fleet needs the full history view.
    queryFn: () => unwrap(api.GET('/v1/instances', { params: { query: { limit: 100 } } })),
    ...options,
  });
}

/**
 * Account-wide live instances, paged newest-first by the instance UUIDv7
 * cursor. The workers page opts into this query so a busy account can inspect
 * the full fleet without changing the bounded snapshot used by the overview.
 */
export function useInfiniteInstances(limit = 50) {
  return useInfiniteQuery({
    queryKey: [...keys.instances, 'history', limit],
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET('/v1/instances', {
          params: { query: { limit, ...(pageParam ? { before: pageParam } : {}) } },
        })
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.next_before ?? undefined,
    retry: retryPolicy,
  });
}

/* ------------------------------------------------------------------ *
 * Per-app configuration
 *
 * Secrets and env vars are the same shape with a crucial difference: a secret's
 * value is never echoed back. Both write with PUT keyed by name, so "create"
 * and "update" are one operation.
 * ------------------------------------------------------------------ */

/**
 * An app's variables or secrets in one environment. Production (`scope`
 * undefined) keeps today's key and requests; any other environment is its own
 * entry under the same prefix, so a production write still refreshes every
 * environment and a Staging write never touches production's list.
 */
export function appValuesKey(kind: 'env' | 'secrets', slug: string, scope?: string) {
  const base = kind === 'env' ? keys.appEnv(slug) : keys.appSecrets(slug);
  return scope ? ([...base, 'scope', scope] as const) : base;
}

/** `{ path }`, plus `query: { scope }` outside production. */
const scoped = <P extends Record<string, string>>(path: P, scope?: string) =>
  scope ? { path, query: { scope } } : { path };

export function useAppSecrets(slug: string, scope?: string) {
  return useQuery({
    queryKey: appValuesKey('secrets', slug, scope),
    queryFn: () => unwrap(api.GET('/v1/apps/{slug}/secrets', { params: scoped({ slug }, scope) })),
    enabled: Boolean(slug),
  });
}

export function useSetSecret(slug: string, scope?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ key, value }: { key: string; value: string }) =>
      unwrap(
        api.PUT('/v1/apps/{slug}/secrets/{key}', {
          params: scoped({ slug, key }, scope),
          body: { value },
        })
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.appConfig(slug) });
      return qc.invalidateQueries({ queryKey: appValuesKey('secrets', slug, scope) });
    },
  });
}

export function useDeleteSecret(slug: string, scope?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (key: string) =>
      unwrap(api.DELETE('/v1/apps/{slug}/secrets/{key}', { params: scoped({ slug, key }, scope) })),
    onMutate: (key) =>
      applyOptimistic<SecretsList>(
        qc,
        { queryKey: appValuesKey('secrets', slug, scope), exact: true },
        (old) => ({
          ...old,
          secrets: old.secrets?.filter((s) => s.key !== key),
        })
      ),
    onError: (_err, _key, rollback) => rollback?.(),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: keys.appConfig(slug) });
      return qc.invalidateQueries({ queryKey: appValuesKey('secrets', slug, scope) });
    },
  });
}

type SecretsList = NonNullable<ReturnType<typeof useAppSecrets>['data']>;

export function useAppEnv(slug: string, scope?: string) {
  return useQuery({
    queryKey: appValuesKey('env', slug, scope),
    queryFn: () => unwrap(api.GET('/v1/apps/{slug}/env', { params: scoped({ slug }, scope) })),
    enabled: Boolean(slug),
  });
}

export function useSetEnv(slug: string, scope?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ key, value }: { key: string; value: string }) =>
      unwrap(
        api.PUT('/v1/apps/{slug}/env/{key}', {
          params: scoped({ slug, key }, scope),
          body: { value },
        })
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.appConfig(slug) });
      return qc.invalidateQueries({ queryKey: appValuesKey('env', slug, scope) });
    },
  });
}

export function useDeleteEnv(slug: string, scope?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (key: string) =>
      unwrap(api.DELETE('/v1/apps/{slug}/env/{key}', { params: scoped({ slug, key }, scope) })),
    onMutate: (key) =>
      applyOptimistic<EnvList>(
        qc,
        { queryKey: appValuesKey('env', slug, scope), exact: true },
        (old) => ({
          ...old,
          env: old.env?.filter((v) => v.key !== key),
        })
      ),
    onError: (_err, _key, rollback) => rollback?.(),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: keys.appConfig(slug) });
      return qc.invalidateQueries({ queryKey: appValuesKey('env', slug, scope) });
    },
  });
}

type EnvList = NonNullable<ReturnType<typeof useAppEnv>['data']>;

/* ------------------------------------------------------------------ *
 * Domains, crons, keys — account-level CRUD
 * ------------------------------------------------------------------ */

export function useAddDomain() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: components['schemas']['CreateCustomDomainRequest']) =>
      unwrap(api.POST('/v1/domains', { body })),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.domains }),
  });
}

export function useDeleteDomain() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (domain: string) =>
      unwrap(api.DELETE('/v1/domains/{domain}', { params: { path: { domain } } })),
    onMutate: (domain) =>
      applyOptimistic<DomainsList>(qc, { queryKey: keys.domains }, (old) =>
        old.filter((d) => d.domain !== domain)
      ),
    onError: (_err, _domain, rollback) => rollback?.(),
    onSettled: () => qc.invalidateQueries({ queryKey: keys.domains }),
  });
}

type DomainsList = NonNullable<ReturnType<typeof useDomains>['data']>;

/**
 * Re-run DNS + certificate verification for one domain.
 *
 * The row is refreshed from the server rather than patched optimistically: the
 * point of pressing Verify is to learn what the platform observes, so guessing
 * the outcome locally would defeat it.
 */
export function useVerifyDomain() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (domain: string) =>
      unwrap(api.POST('/v1/domains/{domain}/verify', { params: { path: { domain } } })),
    onSettled: () => qc.invalidateQueries({ queryKey: keys.domains }),
  });
}

/**
 * Re-arm polling for a pending domain (`POST /v1/domains/{domain}/retry`, 202,
 * no body). Only works while the TXT challenge is unexpired: the API answers
 * 409 for an expired challenge and for a domain that is already verified, and
 * never extends the window. The caller decides what a 409 means by re-reading
 * the domain, so this hook does not invalidate on error.
 */
export function useRetryDomain() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (domain: string) =>
      unwrap(api.POST('/v1/domains/{domain}/retry', { params: { path: { domain } } })),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.domains }),
  });
}

/**
 * The five-check domain doctor (ADR-120). Disabled until a domain is selected,
 * because the probe is synchronous server-side when its cache is cold.
 */
export function useDomainDoctor(domain: string | null) {
  return useQuery({
    queryKey: ['domains', domain, 'doctor'],
    enabled: domain !== null,
    // The report is a live probe; a cached one would misreport a DNS change the
    // customer just made, which is precisely when they open this.
    staleTime: 0,
    queryFn: () =>
      unwrap(api.GET('/v1/domains/{domain}/doctor', { params: { path: { domain: domain! } } })),
  });
}

export function useInvokeApp() {
  return useMutation({
    mutationFn: ({ slug, ...body }: { slug: string } & components['schemas']['InvokeRequest']) =>
      unwrap(api.POST('/v1/apps/{slug}/invoke', { params: { path: { slug } }, body })),
  });
}

export function useInvokeAppAsync() {
  return useMutation({
    mutationFn: ({ slug, ...body }: { slug: string } & components['schemas']['InvokeRequest']) =>
      unwrap(api.POST('/v1/apps/{slug}/invoke/async', { params: { path: { slug } }, body })),
  });
}

export function useCronRuns(id: string, selectedId?: string) {
  return useQuery({
    queryKey: selectedId ? ['crons', id, 'runs', { selectedId }] : ['crons', id, 'runs'],
    queryFn: async ({ signal }) => {
      const read = (before?: string) =>
        unwrap(
          api.GET('/v1/crons/{id}/runs', { params: { path: { id }, query: { before } }, signal })
        );
      let page = await read();
      const runs = [...page.runs];
      const seen = new Set<string>();
      while (selectedId && !runs.some((run) => run.id === selectedId)) {
        const before = page.runs.at(-1)?.id;
        if (!before || seen.has(before)) break;
        seen.add(before);
        page = await read(before);
        runs.push(...page.runs);
      }
      return { ...page, runs };
    },
    enabled: Boolean(id),
  });
}

export function useDeleteCron() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => unwrap(api.DELETE('/v1/crons/{id}', { params: { path: { id } } })),
    onMutate: (id) =>
      applyOptimistic<CronsList>(qc, { queryKey: keys.crons, exact: true }, (old) =>
        old.filter((c) => c.id !== id)
      ),
    onError: (_err, _id, rollback) => rollback?.(),
    onSettled: () => qc.invalidateQueries({ queryKey: keys.crons }),
  });
}

type CronsList = NonNullable<ReturnType<typeof useCrons>['data']>;

/** Fires a scheduled job now, out of band. */
export function useRunCron() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(api.POST('/v1/crons/{id}/run', { params: { path: { id } } })),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.crons }),
  });
}

/**
 * The plaintext key comes back exactly once, on create. The UI has to show it
 * immediately and warn that it will not be shown again — there is no recovery.
 */
export function useCreateApiKey() {
  const qc = useQueryClient();
  return useMutation({
    gcTime: 0,
    mutationFn: (body: components['schemas']['CreateKeyRequest']) =>
      unwrap(api.POST('/v1/keys', { body })),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.keys }),
  });
}

export function useDeleteApiKey() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => unwrap(api.DELETE('/v1/keys/{id}', { params: { path: { id } } })),
    onMutate: (id) =>
      applyOptimistic<ApiKeysList>(qc, { queryKey: keys.keys }, (old) =>
        old.filter((k) => k.id !== id)
      ),
    onError: (_err, _id, rollback) => rollback?.(),
    onSettled: () => qc.invalidateQueries({ queryKey: keys.keys }),
  });
}

type ApiKeysList = NonNullable<ReturnType<typeof useApiKeys>['data']>;

export function useRotateApiKey() {
  const qc = useQueryClient();
  return useMutation({
    gcTime: 0,
    mutationFn: (id: string) =>
      unwrap(api.POST('/v1/keys/{id}/rotate', { params: { path: { id } } })),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.keys }),
  });
}

/* ------------------------------------------------------------------ *
 * Observability
 * ------------------------------------------------------------------ */

export function useInvocations(limit = 50) {
  return useQuery({
    queryKey: [...keys.invocations, limit],
    queryFn: () => unwrap(api.GET('/v1/invocations', { params: { query: { limit } } })),
  });
}

/**
 * Account invocation history, paged newest-first by the last invocation id.
 * The API does not return a separate cursor: when a full page arrives, its
 * last id is the opaque `before` value for the next request.
 */
export function useInfiniteInvocations(limit = 50) {
  return useInfiniteQuery({
    queryKey: [...keys.invocations, 'history', limit],
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET('/v1/invocations', {
          params: { query: { limit, ...(pageParam ? { before: pageParam } : {}) } },
        })
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) =>
      lastPage.invocations.length === limit ? lastPage.invocations.at(-1)?.id : undefined,
    retry: retryPolicy,
  });
}

export function useInvocation(id: string, poll = false) {
  return useQuery({
    queryKey: ['invocations', id],
    queryFn: () => unwrap(api.GET('/v1/invocations/{id}', { params: { path: { id } } })),
    enabled: Boolean(id),
    refetchInterval: (query) => {
      if (!poll) return false;
      const state = query.state.data?.state;
      return state && ['completed', 'failed', 'cancelled', 'dead_letter'].includes(state)
        ? false
        : 2_000;
    },
  });
}

export function useReplayInvocation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(api.POST('/v1/invocations/{id}/replay', { params: { path: { id } } })),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.invocations }),
  });
}

export function useTrace(traceId: string) {
  return useQuery({
    queryKey: ['traces', traceId],
    queryFn: () =>
      unwrap(api.GET('/v1/traces/{trace_id}', { params: { path: { trace_id: traceId } } })),
    enabled: Boolean(traceId),
  });
}

export function useAuditLog() {
  return useQuery({
    queryKey: keys.auditLog,
    queryFn: () => unwrap(api.GET('/v1/audit-log', {})),
  });
}

/**
 * Account audit history, paged newest-first by the server's opaque compound
 * cursor. The audit page keeps already loaded entries visible if an older
 * page fails, so a transient history read never hides evidence already shown.
 */
export function useInfiniteAuditLog(
  accountId: string,
  limit = 50,
  filters?: { since?: string; kind_prefix?: string }
) {
  return useInfiniteQuery({
    queryKey: [...keys.auditLog, 'history', accountId, limit, ...(filters ? [filters] : [])],
    enabled: Boolean(accountId),
    queryFn: ({ pageParam, signal }) =>
      unwrap(
        api.GET('/v1/audit-log', {
          params: { query: { limit, ...filters, ...(pageParam ? { before: pageParam } : {}) } },
          signal,
        })
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.next_before ?? undefined,
    retry: retryPolicy,
  });
}

/* ------------------------------------------------------------------ *
 * Alerts and webhooks — both per-app, both signed-payload dispatchers
 * ------------------------------------------------------------------ */

export function useAlerts(slug: string) {
  return useQuery({
    queryKey: keys.appAlerts(slug),
    queryFn: () => unwrap(api.GET('/v1/apps/{slug}/alerts', { params: { path: { slug } } })),
    enabled: Boolean(slug),
  });
}

/**
 * Recent deliveries for one alert rule — whether it actually reached the
 * webhook, and what came back when it did not.
 *
 * `include_test` defaults to false to match the API: the test-alert button
 * writes delivery rows too, and a customer checking whether a rule fired in
 * production does not want their own test clicks in the answer.
 */
export function useAlertDeliveries(slug: string, ruleId: string, includeTest: boolean) {
  return useQuery({
    queryKey: ['apps', slug, 'alerts', ruleId, 'deliveries', includeTest],
    enabled: Boolean(slug && ruleId),
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/alerts/{id}/deliveries', {
          params: { path: { slug, id: ruleId }, query: { include_test: includeTest } },
        })
      ),
  });
}

/** The system-seeded alert-preset catalog (ADR-123). Read-only for customers. */
export function useAlertPresets() {
  return useQuery({
    queryKey: ['alert-presets'],
    // The catalog is seeded server-side and changes on deploys, not on use.
    staleTime: 5 * 60_000,
    queryFn: () => unwrap(api.GET('/v1/alert-presets', {})),
  });
}

/** Instantiate a preset as a real alert rule on one app. */
export function useEnableAlertPreset() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      slug,
      name,
      body,
    }: {
      slug: string;
      name: string;
      body: components['schemas']['EnableAlertPresetRequest'];
    }) =>
      unwrap(
        api.POST('/v1/apps/{slug}/alert-presets/{name}/enable', {
          params: { path: { slug, name } },
          body,
        })
      ),
    onSettled: (_d, _e, vars) => qc.invalidateQueries({ queryKey: ['apps', vars.slug, 'alerts'] }),
  });
}

/**
 * Fire a synthetic alert at the rule this preset instantiated.
 *
 * 404 means the preset was never enabled here — there is no rule to dispatch
 * to, which is a prerequisite to state rather than a failure to report.
 */
export function useTestAlertPreset() {
  return useMutation({
    mutationFn: ({ slug, name }: { slug: string; name: string }) =>
      unwrap(
        api.POST('/v1/apps/{slug}/alert-presets/{name}/test', {
          params: { path: { slug, name } },
        })
      ),
  });
}

export function useDeleteAlert(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE('/v1/apps/{slug}/alerts/{id}', { params: { path: { slug, id } } })),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.appAlerts(slug) }),
  });
}

export function useWebhooks(slug: string) {
  return useQuery({
    queryKey: ['apps', slug, 'webhooks'],
    queryFn: () => unwrap(api.GET('/v1/apps/{slug}/webhooks', { params: { path: { slug } } })),
    enabled: Boolean(slug),
  });
}

export function useWebhookDeliveries(slug: string, id: string) {
  return useQuery({
    queryKey: ['apps', slug, 'webhooks', id, 'deliveries'],
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/webhooks/{id}/deliveries', { params: { path: { slug, id } } })
      ),
    enabled: Boolean(slug && id),
  });
}

/* ------------------------------------------------------------------ *
 * Tenant surfaces (ADR-100)
 * ------------------------------------------------------------------ */

export type TenantSurface = components['schemas']['TenantSurfaceResponse'];
export type TenantHostname = components['schemas']['TenantHostnameResponse'];

const tenantSurfacesKey = (slug: string) => ['apps', slug, 'tenant-surfaces'] as const;

/** Plan/flag-gated: `402 tenant_surfaces_not_allowed` comes back on the list too. */
export function useTenantSurfaces(slug: string) {
  return useQuery({
    queryKey: tenantSurfacesKey(slug),
    queryFn: () =>
      unwrap(api.GET('/v1/apps/{slug}/tenant-surfaces', { params: { path: { slug } } })),
    enabled: Boolean(slug),
  });
}

export function useCreateTenantSurface(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: components['schemas']['CreateTenantSurfaceRequest']) =>
      unwrap(api.POST('/v1/apps/{slug}/tenant-surfaces', { params: { path: { slug } }, body })),
    onSuccess: () => void qc.invalidateQueries({ queryKey: tenantSurfacesKey(slug) }),
  });
}

export function useDeleteTenantSurface(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(
        api.DELETE('/v1/apps/{slug}/tenant-surfaces/{id}', { params: { path: { slug, id } } })
      ),
    onSuccess: () => void qc.invalidateQueries({ queryKey: tenantSurfacesKey(slug) }),
  });
}

export function useAddTenantHostname(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, hostname }: { id: string; hostname: string }) =>
      unwrap(
        api.POST('/v1/apps/{slug}/tenant-surfaces/{id}/hostnames', {
          params: { path: { slug, id } },
          body: { hostname },
        })
      ),
    onSuccess: () => void qc.invalidateQueries({ queryKey: tenantSurfacesKey(slug) }),
  });
}

export function useRemoveTenantHostname(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, hostname }: { id: string; hostname: string }) =>
      unwrap(
        api.DELETE('/v1/apps/{slug}/tenant-surfaces/{id}/hostnames/{hostname}', {
          params: { path: { slug, id, hostname } },
        })
      ),
    onSuccess: () => void qc.invalidateQueries({ queryKey: tenantSurfacesKey(slug) }),
  });
}

/* ------------------------------------------------------------------ *
 * OpenAPI import (ADR-126) and per-deployment discovery (ADR-122)
 * ------------------------------------------------------------------ */

export type OpenAPISource = 'manual_import' | 'auto';
/** The body the import and dry-run endpoints take: a 3.0 / 3.1 document. */
export type OpenAPIDocument =
  paths['/v1/apps/{slug}/openapi']['post']['requestBody']['content']['application/json'];
export type EdgeRuleSuggestion = components['schemas']['EdgeRuleSuggestion'];

const appOpenAPIKey = (slug: string) => ['apps', slug, 'openapi'] as const;
const openAPIFilters: QueryFilters = {
  predicate: (query) => query.queryKey[0] === 'apps' && query.queryKey[2] === 'openapi',
};

/**
 * `manual_import` is the customer's own document verbatim and 404s with
 * `not_found` when nothing was imported; `auto` is the platform-merged view
 * (import ∪ observed routes ∪ edge rules) and always answers.
 */
export function useAppOpenAPI(slug: string, source: OpenAPISource) {
  return useQuery({
    queryKey: [...appOpenAPIKey(slug), source],
    queryFn: () =>
      unwrap(api.GET('/v1/apps/{slug}/openapi', { params: { path: { slug }, query: { source } } })),
    enabled: Boolean(slug),
    retry: false,
  });
}

/** Read-only: validates the document and lists the edge rules it would suggest. */
export function useDryRunAppOpenAPI(slug: string) {
  return useMutation({
    mutationFn: (body: OpenAPIDocument) =>
      unwrap(api.POST('/v1/apps/{slug}/openapi/dry-run', { params: { path: { slug } }, body })),
  });
}

export function useImportAppOpenAPI(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: OpenAPIDocument) =>
      unwrap(api.POST('/v1/apps/{slug}/openapi', { params: { path: { slug } }, body })),
    onSuccess: () => void qc.invalidateQueries({ queryKey: appOpenAPIKey(slug) }),
  });
}

export function useDeleteAppOpenAPI(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(api.DELETE('/v1/apps/{slug}/openapi', { params: { path: { slug } } })),
    onSuccess: () => void qc.invalidateQueries({ queryKey: appOpenAPIKey(slug) }),
  });
}

/**
 * The document the cold-boot probe captured from the app itself. Paid plans
 * only: Free answers `402 openapi_docs_not_allowed`; `404` means nothing was
 * captured for this deployment.
 */
export function useDeploymentOpenAPIDoc(slug: string, deployment: string) {
  return useQuery({
    queryKey: ['apps', slug, 'deployments', deployment, 'openapi'],
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/deployments/{deployment}/openapi', {
          params: { path: { slug, deployment } },
        })
      ),
    enabled: Boolean(slug && deployment),
    retry: false,
  });
}

/* ------------------------------------------------------------------ *
 * Per-app singles: wake timeline, usage, env diff, static egress IP,
 * streaming classification
 * ------------------------------------------------------------------ */

export type AppWakeTimeline = components['schemas']['AppWakeTimelineResponse'];
export type AppUsageSummary = components['schemas']['AppUsageSummaryResponse'];
export type EnvDiff = components['schemas']['EnvDiffResponse'];
export type AppStaticEgressIP = components['schemas']['AppStaticEgressIPResponse'];
export type AppStreamingStatus = components['schemas']['AppStreamingStatus'];

/** Where recent wakes spent their time; `402 plan_per_app_metrics_not_allowed` on Free. */
export function useAppWakeTimeline(slug: string) {
  return useQuery({
    queryKey: ['apps', slug, 'wake-timeline'],
    queryFn: () => unwrap(api.GET('/v1/apps/{slug}/wake-timeline', { params: { path: { slug } } })),
    enabled: Boolean(slug),
    retry: false,
  });
}

/** Trailing-30-day billing usage; `402 plan_app_usage_summary_not_allowed` on Free. */
export function useAppUsage(slug: string) {
  return useQuery({
    queryKey: ['apps', slug, 'usage'],
    queryFn: () => unwrap(api.GET('/v1/apps/{slug}/usage', { params: { path: { slug } } })),
    enabled: Boolean(slug),
    retry: false,
  });
}

export function useAppEnvDiff(slug: string) {
  return useQuery({
    queryKey: ['apps', slug, 'env-diff'],
    queryFn: () => unwrap(api.GET('/v1/apps/{slug}/env-diff', { params: { path: { slug } } })),
    enabled: Boolean(slug),
  });
}

const staticEgressKey = (slug: string) => ['apps', slug, 'static-egress-ip'] as const;

/** Never gated on read: `plan_allowed=false` is the answer, not an error. */
export function useAppStaticEgressIP(slug: string) {
  return useQuery({
    queryKey: staticEgressKey(slug),
    queryFn: () =>
      unwrap(api.GET('/v1/apps/{slug}/static-egress-ip', { params: { path: { slug } } })),
    enabled: Boolean(slug),
  });
}

export function useSetAppStaticEgressIP(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ip: string) =>
      unwrap(
        api.PUT('/v1/apps/{slug}/static-egress-ip', {
          params: { path: { slug } },
          body: { ip, set: true },
        })
      ),
    onSuccess: () => void qc.invalidateQueries({ queryKey: staticEgressKey(slug) }),
  });
}

export function useClearAppStaticEgressIP(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      unwrap(api.DELETE('/v1/apps/{slug}/static-egress-ip', { params: { path: { slug } } })),
    onSuccess: () => void qc.invalidateQueries({ queryKey: staticEgressKey(slug) }),
  });
}

/** The probe that decides whether this app's responses stream, and why (ADR-102). */
export function useAppStreamingCap(slug: string) {
  return useQuery({
    queryKey: ['apps', slug, 'streaming-cap'],
    queryFn: () => unwrap(api.GET('/v1/apps/{slug}/streaming-cap', { params: { path: { slug } } })),
    enabled: Boolean(slug),
  });
}

/** Clears a delivery out of `dead` back to `pending` for another attempt. */
export function useRetryDelivery(slug: string, id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (did: string) =>
      unwrap(
        api.POST('/v1/apps/{slug}/webhooks/{id}/deliveries/{did}/retry', {
          params: { path: { slug, id, did } },
        })
      ),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ['apps', slug, 'webhooks', id, 'deliveries'] }),
  });
}

/* ------------------------------------------------------------------ *
 * Edge rules and queues
 * ------------------------------------------------------------------ */

export function useEdgeRules(enabled = true, accountId?: string) {
  return useQuery({
    queryKey: accountId === undefined ? ['edge-rules'] : ['edge-rules', 'account', accountId],
    queryFn: ({ signal }) => unwrap(api.GET('/v1/edge-rules', { signal })),
    enabled: enabled && (accountId === undefined || Boolean(accountId)),
  });
}

/** Every cache entry holding edge rules — the account list and each per-app
 * list — so an optimistic write cannot leave the two disagreeing. */
export const edgeRuleListFilters: QueryFilters = {
  // ['edge-rules', ('account', id)?] and ['apps', slug, 'edge-rules', ('account', id)?]:
  // only the rule lists, which the optimistic updates below patch as EdgeRule[].
  predicate: ({ queryKey: k }) =>
    k[0] === 'edge-rules'
      ? k.length === 1 || (k.length === 3 && k[1] === 'account')
      : k[0] === 'apps' &&
        k[2] === 'edge-rules' &&
        (k.length === 3 || (k.length === 5 && k[3] === 'account')),
};
const edgeRuleFilters = edgeRuleListFilters;

export function useDeleteEdgeRule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE('/v1/edge-rules/{id}', { params: { path: { id } } })),
    onMutate: (id) =>
      applyOptimistic<EdgeRule[]>(qc, edgeRuleFilters, (old) => old.filter((r) => r.id !== id)),
    onError: (_err, _id, rollback) => rollback?.(),
    onSettled: () =>
      Promise.all([qc.invalidateQueries(edgeRuleFilters), qc.invalidateQueries(openAPIFilters)]),
  });
}

export function useQueueState(slug: string) {
  return useQuery({
    queryKey: ['apps', slug, 'queues', 'state'],
    queryFn: () => unwrap(api.GET('/v1/apps/{slug}/queues/state', { params: { path: { slug } } })),
    enabled: Boolean(slug),
  });
}

/** Non-destructive read of the head of the queue. `receive` would claim it. */
export function useQueuePeek(slug: string) {
  return useQuery({
    queryKey: ['apps', slug, 'queues', 'peek'],
    queryFn: () => unwrap(api.GET('/v1/apps/{slug}/queues/peek', { params: { path: { slug } } })),
    enabled: Boolean(slug),
  });
}

export function useDeadLetter(slug: string) {
  return useQuery({
    queryKey: ['apps', slug, 'queues', 'dead_letter'],
    queryFn: () =>
      unwrap(api.GET('/v1/apps/{slug}/queues/dead_letter', { params: { path: { slug } } })),
    enabled: Boolean(slug),
  });
}

export function useQueueSend(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: components['schemas']['QueueSendRequest']) =>
      unwrap(api.POST('/v1/apps/{slug}/queues/send', { params: { path: { slug } }, body })),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['apps', slug, 'queues'] });
    },
  });
}

/**
 * Reset one dead-lettered row back to pending.
 *
 * Invalidates the whole queue family, not just the dead-letter list: a replayed
 * row leaves one table and appears in the other, and seeing it move is the
 * confirmation that the action worked.
 */
export function useReplayDeadLetter(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(
        api.POST('/v1/apps/{slug}/queues/dead_letter/{id}/replay', {
          params: { path: { slug, id } },
        })
      ),
    onSettled: () => qc.invalidateQueries({ queryKey: ['apps', slug, 'queues'] }),
  });
}

export function useAppRegistryCredentials(slug: string) {
  return useQuery({
    queryKey: keys.appRegistryCredentials(slug),
    queryFn: () =>
      unwrap(api.GET('/v1/apps/{slug}/registry-credentials', { params: { path: { slug } } })),
    enabled: Boolean(slug),
  });
}

export function useSetAppRegistryCredential(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: components['schemas']['PutAppRegistryCredentialRequest']) =>
      unwrap(
        api.PUT('/v1/apps/{slug}/registry-credentials', {
          params: { path: { slug } },
          body,
        })
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.appRegistryCredentials(slug) }),
  });
}

export function useDeleteAppRegistryCredential(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    // The list returns the bare normalized host, but DELETE refuses a value
    // without an explicit https:// (faas normalizeRegistryHost).
    mutationFn: (registry: string) =>
      unwrap(
        api.DELETE('/v1/apps/{slug}/registry-credentials', {
          params: {
            path: { slug },
            query: { registry: /^https:\/\//i.test(registry) ? registry : `https://${registry}` },
          },
        })
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.appRegistryCredentials(slug) }),
  });
}

/**
 * External services an app talks to, from `/v1/apps/{slug}/upstreams`.
 *
 * Mostly discovered rather than declared — `source: 'inferred'` means the
 * platform observed the egress. Hostnames are only ever returned hashed, so the
 * console can show that an app reaches *a* Postgres without leaking which one.
 */
export function useUpstreams(slug: string, deploymentScope?: string) {
  return useQuery({
    queryKey: upstreamKey(slug, deploymentScope),
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/upstreams', {
          params: deploymentScope
            ? { path: { slug }, query: { deployment_scope: deploymentScope } }
            : { path: { slug } },
        })
      ),
    // Production's request is unchanged (every deployment); a hint another
    // environment declared for its own deployment isn't production's.
    select: deploymentScope
      ? undefined
      : (data) => ({
          ...data,
          upstreams: data.upstreams?.filter((u) =>
            ['', 'default', 'production'].includes(u.deployment_scope ?? '')
          ),
        }),
    enabled: Boolean(slug),
  });
}

/* ------------------------------------------------------------------ *
 * Builds and supply chain
 * ------------------------------------------------------------------ */

export function useBuilds(options?: Options<components['schemas']['BuildListResponse']>) {
  return useQuery({
    queryKey: ['builds'],
    queryFn: () => unwrap(api.GET('/v1/builds', {})),
    ...options,
  });
}

/** Full build history, including builds without an attached deployment. */
export function useInfiniteBuilds(limit = 50) {
  return useInfiniteQuery({
    queryKey: ['builds', 'history', limit],
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET('/v1/builds', {
          params: { query: { limit, ...(pageParam ? { before: pageParam } : {}) } },
        })
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.next_before || undefined,
    retry: retryPolicy,
    refetchInterval: (query) =>
      query.state.data?.pages.some((page) =>
        page.items.some((build) => build.status === 'queued' || build.status === 'running')
      )
        ? 2_500
        : false,
  });
}

export function useBuildSbom(id: string) {
  return useQuery({
    queryKey: ['builds', id, 'sbom'],
    queryFn: () => unwrap(api.GET('/v1/builds/{id}/sbom', { params: { path: { id } } })),
    enabled: Boolean(id),
  });
}

/** Per-deployment CVE scan. A CRITICAL finding does not block a deploy. */
export function useDeploymentScan(id: string) {
  return useQuery({
    queryKey: ['deployments', id, 'scan'],
    queryFn: () => unwrap(api.GET('/v1/deployments/{id}/scan', { params: { path: { id } } })),
    enabled: Boolean(id),
  });
}

/* ------------------------------------------------------------------ *
 * Usage and billing
 * ------------------------------------------------------------------ */

/** Both of these are a single day's snapshot, not a range — `day` is required. */
export function useUsageDaily(day: string) {
  return useQuery({
    queryKey: ['usage', 'daily', day],
    queryFn: () => unwrap(api.GET('/v1/usage/daily', { params: { query: { day } } })),
    enabled: Boolean(day),
  });
}

export function useStorageUsage(day: string) {
  return useQuery({
    queryKey: ['usage', 'storage', day],
    queryFn: () => unwrap(api.GET('/v1/usage/storage', { params: { query: { day } } })),
    enabled: Boolean(day),
  });
}

/**
 * Returns a URL to the provider's hosted portal rather than a page we render —
 * card details never touch this app.
 */
/** The billing portal of the active workspace's billing subject. */
export function useBillingPortal() {
  const { org } = useWorkspaceTarget();
  return useMutation({
    mutationFn: () =>
      org
        ? unwrap(api.GET('/v1/orgs/{slug}/billing/portal', { params: { path: { slug: org } } }))
        : unwrap(api.GET('/v1/billing/portal', {})),
  });
}

/**
 * Switches the billing plan. This changes the subscription server-side and can
 * bill immediately, so callers must confirm before invoking it — a 402 here
 * means payment is required and carries a link to the provider's checkout.
 */
/**
 * A 202 means the provider accepted a deferred change: the account keeps its
 * current plan until the provider's webhook confirms the new one.
 */
export function useChangePlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (
      input:
        | components['schemas']['ChangePlanRequest']['plan']
        | { plan: components['schemas']['ChangePlanRequest']['plan']; salespersonCode?: string }
    ) => {
      const body =
        typeof input === 'string'
          ? { plan: input }
          : {
              plan: input.plan,
              salesperson_code: input.salespersonCode?.trim().toUpperCase() || undefined,
            };
      const result = await api.PATCH('/v1/account/plan', { body });
      const account = await unwrap(Promise.resolve(result));
      return { account, pending: result.response.status === 202 };
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.account }),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: checkoutReferralKey });
    },
  });
}

/**
 * Several apps' SLO summaries at once, one query each (shared cache with
 * `useAppSlo`). For a project's throttled total; callers cap the app count.
 */
export function useAppsSlo(slugs: string[], window: AppSLOWindow = '24h', enabled = true) {
  return useQueries({
    queries: slugs.map((slug) => ({
      queryKey: keys.appSlo(slug, window),
      queryFn: () =>
        unwrap(api.GET('/v1/apps/{slug}/slo', { params: { path: { slug }, query: { window } } })),
      refetchOnWindowFocus: false,
      enabled,
    })),
  });
}

export function useAccountSlo(window: AppSLOWindow = '24h', options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: keys.accountSlo(window),
    enabled: options.enabled ?? true,
    queryFn: () => unwrap(api.GET('/v1/account/slo', { params: { query: { window } } })),
  });
}

/* ------------------------------------------------------------------ *
 * Organisations
 * ------------------------------------------------------------------ */

export function useOrgs(options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: ['orgs'],
    queryFn: () => unwrap(api.GET('/v1/orgs', {})),
    enabled: options.enabled ?? true,
  });
}

export function useOrgMembers(slug: string) {
  return useQuery({
    queryKey: ['orgs', slug, 'members'],
    queryFn: () => unwrap(api.GET('/v1/orgs/{slug}/members', { params: { path: { slug } } })),
    enabled: Boolean(slug),
  });
}

export function useOrgInvitations(slug: string) {
  return useQuery({
    queryKey: ['orgs', slug, 'invitations'],
    queryFn: () => unwrap(api.GET('/v1/orgs/{slug}/invitations', { params: { path: { slug } } })),
    enabled: Boolean(slug),
  });
}

/* ------------------------------------------------------------------ *
 * Sessions — the signed-in devices list, and the panic button
 * ------------------------------------------------------------------ */

export function useSessions() {
  return useQuery({
    queryKey: ['auth', 'sessions'],
    queryFn: () => unwrap(api.GET('/v1/auth/sessions', {})),
  });
}

export function useRevokeSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const csrf_token = await issueCSRF('auth.session.revoke');
      return unwrap(
        api.DELETE('/v1/auth/sessions/{id}', {
          params: { path: { id } },
          body: { csrf_token },
        })
      );
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['auth', 'sessions'] }),
  });
}

export function useRevokeAllSessions() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const csrf_token = await issueCSRF('auth.sessions.revoke_all');
      return unwrap(api.POST('/v1/auth/sessions/revoke_all', { body: { csrf_token } }));
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['auth', 'sessions'] }),
  });
}

/* ------------------------------------------------------------------ *
 * MFA — the session gate and account security page share these calls.
 * ------------------------------------------------------------------ */

export function enrollMfa() {
  return unwrap(api.POST('/v1/account/mfa/enroll', {}));
}

export async function confirmMfa(totp: string) {
  const csrf_token = await issueCSRF('mfa_confirm');
  return unwrap(api.POST('/v1/account/mfa/confirm', { body: { totp, csrf_token } }));
}

export function verifyMfa(totp: string) {
  return unwrap(api.POST('/v1/account/mfa/verify', { body: { totp } }));
}

export async function recoverMfa(code: string) {
  const csrf_token = await issueCSRF('mfa_recover');
  return unwrap(api.POST('/v1/account/mfa/recover', { body: { code, csrf_token } }));
}

export async function disableMfa(input: { password?: string; recovery_code?: string }) {
  const csrf_token = await issueCSRF('mfa_disable');
  return unwrap(api.POST('/v1/account/mfa/disable', { body: { ...input, csrf_token } }));
}

/* ------------------------------------------------------------------ *
 * Writes the console could not make before. Each list page could delete
 * and nothing else; the API has had create and update the whole time.
 * ------------------------------------------------------------------ */

export function useCreateCron() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: components['schemas']['CreateCronRequest']) =>
      unwrap(api.POST('/v1/crons', { body })),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.crons }),
  });
}

export function useUpdateCron() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string } & components['schemas']['UpdateCronRequest']) =>
      unwrap(api.PATCH('/v1/crons/{id}', { params: { path: { id } }, body })),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.crons }),
  });
}

export function useCreateAlert(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: components['schemas']['CreateAlertRuleRequest']) =>
      unwrap(api.POST('/v1/apps/{slug}/alerts', { params: { path: { slug } }, body })),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.appAlerts(slug) }),
  });
}

export function useUpdateAlert(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      ...body
    }: { id: string } & components['schemas']['UpdateAlertRuleRequest']) =>
      unwrap(api.PATCH('/v1/apps/{slug}/alerts/{id}', { params: { path: { slug, id } }, body })),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.appAlerts(slug) }),
  });
}

export function useRotateAlertSecret(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    // The caller supplies the replacement; apid seals it and never returns it.
    mutationFn: ({ id, webhookSecret }: { id: string; webhookSecret: string }) =>
      unwrap(
        api.POST('/v1/apps/{slug}/alerts/{id}/rotate-secret', {
          params: { path: { slug, id } },
          body: { webhook_secret: webhookSecret },
        })
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.appAlerts(slug) }),
  });
}

const webhookKey = (slug: string) => ['apps', slug, 'webhooks'] as const;

export function useCreateWebhook(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: components['schemas']['CreateAppWebhookRequest']) =>
      unwrap(api.POST('/v1/apps/{slug}/webhooks', { params: { path: { slug } }, body })),
    onSuccess: () => qc.invalidateQueries({ queryKey: webhookKey(slug) }),
  });
}

export function useUpdateWebhook(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      ...body
    }: { id: string } & components['schemas']['UpdateAppWebhookRequest']) =>
      unwrap(api.PATCH('/v1/apps/{slug}/webhooks/{id}', { params: { path: { slug, id } }, body })),
    onSuccess: () => qc.invalidateQueries({ queryKey: webhookKey(slug) }),
  });
}

export function useDeleteWebhook(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE('/v1/apps/{slug}/webhooks/{id}', { params: { path: { slug, id } } })),
    onSuccess: () => qc.invalidateQueries({ queryKey: webhookKey(slug) }),
  });
}

export function useRotateWebhookSecret(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    // The caller supplies the replacement; apid seals it and never returns it.
    mutationFn: ({ id, webhookSecret }: { id: string; webhookSecret: string }) =>
      unwrap(
        api.POST('/v1/apps/{slug}/webhooks/{id}/rotate-secret', {
          params: { path: { slug, id } },
          body: { webhook_secret: webhookSecret },
        })
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: webhookKey(slug) }),
  });
}

/**
 * Upstreams per deployment scope (faas ADR-098): production is the app's own
 * key; another environment's hints sit under it, filtered by
 * `deployment_scope`, which is part of faas's dedupe key.
 */
const upstreamKey = (slug: string, deploymentScope?: string) =>
  deploymentScope
    ? (['apps', slug, 'upstreams', deploymentScope] as const)
    : (['apps', slug, 'upstreams'] as const);

export function useAddUpstream(slug: string, deploymentScope?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: components['schemas']['PutDataUpstreamRequest']) =>
      unwrap(
        api.PUT('/v1/apps/{slug}/upstreams', {
          params: { path: { slug } },
          body: deploymentScope ? { ...body, deployment_scope: deploymentScope } : body,
        })
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: upstreamKey(slug, deploymentScope) }),
  });
}

export function useDeleteUpstream(slug: string, deploymentScope?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE('/v1/apps/{slug}/upstreams/{id}', { params: { path: { slug, id } } })),
    onSuccess: () => qc.invalidateQueries({ queryKey: upstreamKey(slug, deploymentScope) }),
  });
}

const orgKey = (slug: string, what: 'members' | 'invitations') => ['orgs', slug, what] as const;

export function useInviteMember(org: string) {
  const qc = useQueryClient();
  return useMutation({
    gcTime: 0,
    mutationFn: (body: components['schemas']['InviteMemberRequest']) =>
      unwrap(api.POST('/v1/orgs/{slug}/members', { params: { path: { slug: org } }, body })),
    onSuccess: () => qc.invalidateQueries({ queryKey: orgKey(org, 'invitations') }),
  });
}

export function useChangeMemberRole(org: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      userId,
      role,
    }: { userId: string } & components['schemas']['ChangeMemberRoleRequest']) =>
      unwrap(
        api.PATCH('/v1/orgs/{slug}/members/{user_id}', {
          params: { path: { slug: org, user_id: userId } },
          body: { role },
        })
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: orgKey(org, 'members') }),
  });
}

export function useRemoveMember(org: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) =>
      unwrap(
        api.DELETE('/v1/orgs/{slug}/members/{user_id}', {
          params: { path: { slug: org, user_id: userId } },
        })
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: orgKey(org, 'members') }),
  });
}

export function useRevokeInvitation(org: string) {
  const qc = useQueryClient();
  return useMutation({
    // Revoked by the list's invitation id; the one-time token is never stored.
    mutationFn: (invitationId: string) =>
      unwrap(
        api.DELETE('/v1/orgs/{slug}/invitations/{invitation_id}', {
          params: { path: { slug: org, invitation_id: invitationId } },
        })
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: orgKey(org, 'invitations') }),
  });
}

/**
 * Slug-in-variables variants for the create wizard, which does not know the
 * app's slug until `POST /v1/apps` has answered — too late to have called a
 * slug-bound hook at render.
 */
export function useDeployFromRefFor() {
  const qc = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: ({
      slug,
      ...body
    }: { slug: string } & components['schemas']['SourceRefDeployRequest']) =>
      unwrap(
        api.POST('/v1/apps/{slug}/deployments/source-ref', { params: { path: { slug } }, body })
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.apps });
      void qc.invalidateQueries({ queryKey: keys.deployments });
    },
  });
}

/**
 * A function's first deploy from source the console packed itself: the
 * handler someone wrote or dropped in New app. apid reads `kind`, `runtime`
 * and `handler` from the multipart form (pkg/apid/apidserver/deploy_inputs.go);
 * `handler.handler` keeps the runtime's default handler file
 * (pkg/api/function_handler.go), which is the file the archive carries.
 */
export function useDeployFunctionSourceFor() {
  const qc = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: (input: { slug: string; archive: Blob; runtime: string }) =>
      unwrap(
        api.POST('/v1/apps/{slug}/deployments', {
          params: { path: { slug: input.slug } },
          body: input as never,
          bodySerializer: () => {
            const form = new FormData();
            form.append('source', input.archive, 'source.tar.gz');
            form.append('kind', 'function');
            form.append('runtime', input.runtime);
            form.append('handler', 'handler.handler');
            return form;
          },
        })
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.apps });
      void qc.invalidateQueries({ queryKey: keys.deployments });
    },
  });
}

export function useUpdateAppFor() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ slug, ...body }: { slug: string } & components['schemas']['UpdateAppRequest']) =>
      unwrap(api.PATCH('/v1/apps/{slug}', { params: { path: { slug } }, body })),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.apps }),
  });
}

/**
 * The SBOM as a one-shot read, for a download button. A mutation rather than
 * a query for the same reason the billing portal is: it runs on a click,
 * not on render, and nothing should cache a file the browser is about to
 * hand to the user.
 */
export function useFetchBuildSbom() {
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(api.GET('/v1/builds/{id}/sbom', { params: { path: { id } } })),
  });
}

/* ------------------------------------------------------------------ *
 * Edge rules. List is account-wide or per app; create is per app; update
 * and delete are by id. Kind is immutable on update — the spec says delete
 * and recreate — and `action` replaces whole.
 * ------------------------------------------------------------------ */

export type EdgeRule = components['schemas']['EdgeRuleResponse'];
export type EdgeRuleKind = EdgeRule['kind'];
export type EdgeRuleAction = EdgeRule['action'];

export function useAppEdgeRules(slug: string, accountId?: string) {
  return useQuery({
    queryKey:
      accountId === undefined
        ? ['apps', slug, 'edge-rules']
        : ['apps', slug, 'edge-rules', 'account', accountId],
    queryFn: ({ signal }) =>
      unwrap(api.GET('/v1/apps/{slug}/edge-rules', { params: { path: { slug } }, signal })),
    enabled: Boolean(slug) && (accountId === undefined || Boolean(accountId)),
  });
}

export function useCreateEdgeRule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      slug,
      idempotencyKey,
      ...body
    }: {
      slug: string;
      idempotencyKey?: string;
    } & components['schemas']['CreateEdgeRuleRequest']) =>
      unwrap(
        api.POST('/v1/apps/{slug}/edge-rules', {
          params: { path: { slug } },
          ...(idempotencyKey ? { headers: { 'Idempotency-Key': idempotencyKey } } : {}),
          body,
        })
      ),
    onSuccess: (_rule, { slug }) => {
      void qc.invalidateQueries({ queryKey: ['edge-rules'] });
      void qc.invalidateQueries({ queryKey: ['apps', slug, 'edge-rules'] });
      void qc.invalidateQueries({ queryKey: appOpenAPIKey(slug) });
      void qc.invalidateQueries({ queryKey: ['apps', slug, 'routes', 'advice'] });
    },
  });
}

export function useUpdateEdgeRule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      ...body
    }: { id: string } & components['schemas']['UpdateEdgeRuleRequest']) =>
      unwrap(api.PATCH('/v1/edge-rules/{id}', { params: { path: { id } }, body })),
    // The enable/disable switch answers immediately instead of after a
    // round-trip-plus-refetch; a rejected PATCH flips it back with the toast.
    onMutate: ({ id, ...patch }) =>
      applyOptimistic<EdgeRule[]>(qc, edgeRuleFilters, (old) =>
        old.map((r) => (r.id === id ? ({ ...r, ...patch } as EdgeRule) : r))
      ),
    onError: (_err, _vars, rollback) => rollback?.(),
    onSettled: () =>
      Promise.all([qc.invalidateQueries(edgeRuleFilters), qc.invalidateQueries(openAPIFilters)]),
  });
}

/**
 * The throttle recommender: observed and suggested rps per route, clamped to
 * the plan ceiling so whatever it suggests is settable. Advice only — it is
 * the person who confirms, by creating the rule.
 */
export function useThrottleSuggestions(slug: string, range: MetricsRange, enabled: boolean) {
  return useQuery({
    queryKey: ['apps', slug, 'throttle-suggestions', range],
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/throttle-suggestions', {
          params: { path: { slug }, query: { range } },
        })
      ),
    enabled: enabled && Boolean(slug),
  });
}

/** Instances of one app — the archive reads a single instance's day. */
export function useAppInstances(slug: string) {
  return useQuery({
    queryKey: ['apps', slug, 'instances'],
    queryFn: () => unwrap(api.GET('/v1/apps/{slug}/instances', { params: { path: { slug } } })),
    enabled: Boolean(slug),
  });
}

/* ------------------------------------------------------------------ *
 * Small closures: CORS presets, the template catalog, one audit event,
 * preview teardown
 * ------------------------------------------------------------------ */

export type CorsPreset = components['schemas']['CorsPresetResponse'];
export type TemplateView = components['schemas']['TemplateView'];
export type AuditEvent = components['schemas']['AuditEventResponse'];

const corsPresetsKey = ['cors-presets'] as const;

/** All account presets, or only app-scoped presets when `appId` is given. */
export function useCorsPresets(appId?: string) {
  return useQuery({
    queryKey: [...corsPresetsKey, appId ?? 'all'],
    queryFn: () =>
      unwrap(api.GET('/v1/cors-presets', { params: { query: appId ? { app_id: appId } : {} } })),
  });
}

export function useCreateCorsPreset() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: components['schemas']['CreateCorsPresetRequest']) =>
      unwrap(api.POST('/v1/cors-presets', { body })),
    onSuccess: () => void qc.invalidateQueries({ queryKey: corsPresetsKey }),
  });
}

export function useDeleteCorsPreset() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE('/v1/cors-presets/{id}', { params: { path: { id } } })),
    onSuccess: () => void qc.invalidateQueries({ queryKey: corsPresetsKey }),
  });
}

/** The 13-entry starter catalog the CLI's `init --template` reads from the same source. */
export function useTemplates() {
  return useQuery({
    queryKey: ['templates'],
    queryFn: () => unwrap(api.GET('/v1/templates', {})),
    staleTime: 5 * 60_000,
  });
}

/** One auth audit event; cross-account ids read as `not_found`. */
export function useAuditEvent(id: string) {
  return useQuery({
    queryKey: ['audit-events', id],
    queryFn: () => unwrap(api.GET('/v1/audit-events/{id}', { params: { path: { id } } })),
    enabled: Boolean(id),
  });
}

/**
 * Tear down a preview app. Distinct from deleting an app: the row is stamped
 * `torn_down` so the janitor skips it, and the audit kind differs. A slug that
 * is not a preview answers `404 preview_not_found`.
 */
export function useDestroyPreview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (slug: string) =>
      unwrap(api.POST('/v1/preview/{slug}/destroy', { params: { path: { slug } } })),
    onSuccess: () => void qc.invalidateQueries({ queryKey: keys.apps }),
  });
}

/* ------------------------------------------------------------------ *
 * Request analytics, request evidence, app lifecycle, upstream history,
 * rollout recovery, one trigger, a tarball deploy
 * ------------------------------------------------------------------ */

export type RequestAnalytics = components['schemas']['RequestAnalyticsResponse'];
export type RequestAnalyticsTimeseries =
  components['schemas']['RequestAnalyticsTimeseriesResponse'];
export type AnalyticsGroupBy = RequestAnalytics['group_by'];
export type AppAnalyticsTimeseriesOptions = {
  /**
   * Exclusive upper bound, for an explicit range.
   *
   * Sent only when present: a duration `since` means "up to now" and has to
   * keep meaning that as time passes, which pinning an `until` would stop.
   */
  until?: string;
  route?: string;
  method?: NonNullable<RequestAnalyticsTimeseries['method']>;
  groupBy?: AnalyticsGroupBy;
};
export type DebugRequestEvidence = components['schemas']['DebugRequestEvidenceResponse'];
export type UpstreamHistory = components['schemas']['DataUpstreamHistoryResponse'];

/** Aggregated request analytics; `402` on Free, like the rest of per-app metrics. */
export function useAppAnalytics(
  slug: string,
  since: string,
  groupBy: AnalyticsGroupBy,
  until?: string
) {
  return useQuery({
    queryKey: ['apps', slug, 'analytics', since, groupBy, ...(until ? [until] : [])],
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/analytics', {
          params: {
            path: { slug },
            query: { since, group_by: groupBy, ...(until ? { until } : {}) },
          },
        })
      ),
    enabled: Boolean(slug),
    retry: false,
  });
}

/**
 * apid's current health assessment: status, checks, capacity, request signal.
 * The read never wakes the app (faas docs/app-health.md), so it polls every
 * 30 seconds while the page is visible; TanStack pauses it in a background tab.
 */
export function useAppHealth(slug: string) {
  return useQuery({
    queryKey: ['apps', slug, 'health'],
    queryFn: ({ signal }) =>
      unwrap(api.GET('/v1/apps/{slug}/health', { params: { path: { slug } }, signal })),
    enabled: Boolean(slug),
    retry: retryPolicy,
    refetchInterval: 30_000,
  });
}

/**
 * Recorded health changes and evidence gaps, newest first, a page at a time:
 * `next_cursor` is the next page's `before`. A pruned cursor is a 404, after
 * which only a fresh first page helps.
 */
export function useAppHealthHistory(slug: string) {
  return useInfiniteQuery({
    queryKey: ['apps', slug, 'health', 'history'],
    queryFn: ({ pageParam, signal }) =>
      unwrap(
        api.GET('/v1/apps/{slug}/health/history', {
          params: {
            path: { slug },
            query: { limit: 10, ...(pageParam ? { before: pageParam } : {}) },
          },
          signal,
        })
      ),
    initialPageParam: '',
    getNextPageParam: (page) => page.next_cursor || undefined,
    enabled: Boolean(slug),
    retry: retryPolicy,
  });
}

/** Which routes keep a scale-to-zero app awake, and what each costs in GB-hours. */
export function useRouteAwake(slug: string, since: string, accountId?: string) {
  return useQuery({
    queryKey: ['apps', slug, 'routes', 'awake', accountId, since],
    queryFn: ({ signal }) =>
      unwrap(
        api.GET('/v1/apps/{slug}/routes/awake', {
          params: { path: { slug }, query: { since } },
          signal,
        })
      ),
    enabled: Boolean(slug),
    retry: retryPolicy,
  });
}

export function useRouteAdvice(slug: string, since: string, accountId?: string) {
  return useQuery({
    queryKey: ['apps', slug, 'routes', 'advice', accountId, since],
    queryFn: ({ signal }) =>
      unwrap(
        api.GET('/v1/apps/{slug}/routes/advice', {
          params: { path: { slug }, query: { since } },
          signal,
        })
      ),
    enabled: Boolean(slug && accountId),
    retry: retryPolicy,
  });
}

/** Latency and errors per downstream dependency, against a baseline window. */
export function useDependencyLatency(slug: string, since: string) {
  return useQuery({
    queryKey: ['apps', slug, 'debug', 'dependencies', since],
    queryFn: ({ signal }) =>
      unwrap(
        api.GET('/v1/apps/{slug}/debug/dependencies', {
          params: { path: { slug }, query: { since } },
          signal,
        })
      ),
    enabled: Boolean(slug),
    retry: retryPolicy,
  });
}

/**
 * The unfiltered hourly series for one app, as a query definition — for pages
 * that read several apps at once (`useQueries`). The key is the one
 * `useAppAnalyticsTimeseries` uses with no filters, so both share a cache.
 */
export function appAnalyticsTimeseriesQuery(slug: string, since: string) {
  return {
    queryKey: ['apps', slug, 'analytics', 'timeseries', since, null, null, null, null] as const,
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/analytics/timeseries', {
          params: { path: { slug }, query: { since } },
        })
      ),
    retry: false,
  };
}

/** Hourly buckets, zero-filled by the API — a real series, so a line is honest. */
export function useAppAnalyticsTimeseries(
  slug: string,
  since: string,
  options?: AppAnalyticsTimeseriesOptions
) {
  const route = options?.route && options.method ? options.route : null;
  const method = options?.route && options.method ? options.method : null;
  const groupBy = options?.groupBy ?? null;
  const until = options?.until ?? null;
  return useQuery({
    queryKey: ['apps', slug, 'analytics', 'timeseries', since, until, route, method, groupBy],
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/analytics/timeseries', {
          params: {
            path: { slug },
            query: {
              since,
              ...(until ? { until } : {}),
              ...(route && method ? { route, method } : {}),
              ...(groupBy ? { group_by: groupBy } : {}),
            },
          },
        })
      ),
    enabled: Boolean(slug),
    retry: false,
  });
}

export function useDebugRequest(slug: string, reqId: string) {
  return useQuery({
    queryKey: ['apps', slug, 'debug', 'requests', reqId],
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/debug/requests/{req_id}', {
          params: { path: { slug, req_id: reqId } },
        })
      ),
    enabled: Boolean(slug && reqId),
    retry: false,
  });
}

/** The spans behind one request plus the platform's own explanation of it. */
export function useDebugRequestEvidence(slug: string, reqId: string) {
  return useQuery({
    queryKey: ['apps', slug, 'debug', 'requests', reqId, 'evidence'],
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/debug/requests/{req_id}/evidence', {
          params: { path: { slug, req_id: reqId } },
        })
      ),
    enabled: Boolean(slug && reqId),
    retry: false,
  });
}

/** Request an all, path, or tag purge. The API accepts one selector at most. */
export function usePurgeAppCache(slug: string) {
  return useMutation({
    mutationFn: (selection: { path?: string; tag?: string }) =>
      unwrap(
        api.DELETE('/v1/apps/{slug}/cache', {
          params: { path: { slug }, query: selection },
        })
      ),
  });
}

/**
 * Replace every live instance without capturing process memory, so new and
 * changed environment variables and secrets apply now (`fresh=true`). A plain
 * restart snapshots memory and would keep the previous environment.
 */
export function useFreshRestart(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/apps/{slug}/restart', {
          params: { path: { slug }, query: { fresh: true } },
        })
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.app(slug) });
      void qc.invalidateQueries({ queryKey: ['apps', slug, 'wake-timeline'] });
    },
  });
}

/** Park every instance, snapshot afresh, and queue one replacement wake. */
export function useRestartApp(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(api.POST('/v1/apps/{slug}/restart', { params: { path: { slug } } })),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.app(slug) });
      void qc.invalidateQueries({ queryKey: ['apps', slug, 'wake-timeline'] });
    },
  });
}

/**
 * Undo a delete inside the grace window, by slug. Only `id`, `slug` and
 * `status` are kept from the response, so nothing secret-bearing lingers in
 * the mutation cache.
 */
export function useRestoreApp() {
  const qc = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: async (slug: string) => {
      const app = await unwrap(api.POST('/v1/apps/{slug}/restore', { params: { path: { slug } } }));
      return { id: app.id, slug: app.slug, status: app.status };
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.apps });
      void qc.invalidateQueries({ queryKey: keys.deployments });
      void qc.invalidateQueries({ queryKey: ['projects'] });
      void qc.invalidateQueries({ queryKey: keys.account });
    },
  });
}

/** Bucketed probe history per declared upstream. */
export function useUpstreamHistory(slug: string, bucket: string) {
  return useQuery({
    queryKey: ['apps', slug, 'upstreams', 'history', bucket],
    queryFn: () =>
      unwrap(
        api.GET('/v1/apps/{slug}/upstreams/history', {
          params: { path: { slug }, query: { bucket } },
        })
      ),
    enabled: Boolean(slug),
  });
}

/**
 * The escape hatch for a rollout that stopped moving: advance one step
 * (refused with `409 rollout_not_stuck` while it is still progressing),
 * promote to 100%, or abort with a reason.
 */
export function useRecoverRollout(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: components['schemas']['RecoverRolloutRequest']) =>
      unwrap(api.POST('/v1/apps/{slug}/rollouts/recover', { params: { path: { slug } }, body })),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: keys.deployments });
      void qc.invalidateQueries({ queryKey: keys.appDeployments(slug) });
    },
  });
}

/** One trigger, for the detail the list cannot carry. */
export function useTrigger(id: string) {
  return useQuery({
    queryKey: keys.trigger(id),
    queryFn: () => unwrap(api.GET('/v1/triggers/{id}', { params: { path: { id } } })),
    enabled: Boolean(id),
  });
}

/**
 * Deploy a source tarball the customer picked, the console's equivalent of
 * `gregale deploy --tarball`, through the resumable upload session
 * (`/v1/uploads`) that replaced the deprecated multipart route.
 */
export function useDeployTarball(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      file: File;
      options?: DeployOptions;
      onProgress?: (sent: number, total: number) => void;
    }) => uploadTarball({ slug, ...input }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.deployments });
      void qc.invalidateQueries({ queryKey: keys.appDeployments(slug) });
    },
  });
}

/* ------------------------------------------------------------------ *
 * Managed PostgreSQL
 * ------------------------------------------------------------------ */

export type PostgresDatabase = components['schemas']['ManagedPostgresDatabase'];
export type PostgresBinding = components['schemas']['ManagedPostgresBinding'];

/**
 * Databases belong to the active workspace: the account's own, or a company's
 * under `/v1/orgs/{organization}/postgres/…` (faas org_postgres_routes.go, the
 * same shapes). Nothing is read until the workspace is known. Usage, overage,
 * undelete and the rest live in postgres.ts, under the same key prefix.
 */

export function usePostgresDatabases() {
  const { org, ready } = useWorkspaceTarget();
  return useQuery({
    queryKey: postgresKey(org),
    queryFn: () =>
      org
        ? unwrap(
            api.GET('/v1/orgs/{organization}/postgres/databases', {
              params: { path: { organization: org } },
            })
          )
        : unwrap(api.GET('/v1/postgres/databases', {})),
    enabled: ready,
    // Provisioning finishes on the provider's clock, not the browser's.
    refetchInterval: (query) =>
      postgresDatabasesSettling(query.state.data?.items ?? []) ? 5_000 : false,
  });
}

export function usePostgresDatabase(id: string) {
  const { org, ready } = useWorkspaceTarget();
  return useQuery({
    queryKey: [...postgresKey(org), id],
    queryFn: () =>
      org
        ? unwrap(
            api.GET('/v1/orgs/{organization}/postgres/databases/{id}', {
              params: { path: { organization: org, id } },
            })
          )
        : unwrap(api.GET('/v1/postgres/databases/{id}', { params: { path: { id } } })),
    enabled: Boolean(id) && ready,
  });
}

export function useCreatePostgresDatabase() {
  const qc = useQueryClient();
  const { org } = useWorkspaceTarget();
  return useMutation({
    mutationFn: (body: components['schemas']['CreateManagedPostgresDatabaseRequest']) =>
      org
        ? unwrap(
            api.POST('/v1/orgs/{organization}/postgres/databases', {
              params: { path: { organization: org } },
              body,
            })
          )
        : unwrap(api.POST('/v1/postgres/databases', { body })),
    onSuccess: () => void qc.invalidateQueries({ queryKey: postgresKey(org) }),
  });
}

export function useDeletePostgresDatabase() {
  const qc = useQueryClient();
  const { org } = useWorkspaceTarget();
  return useMutation({
    mutationFn: (id: string) =>
      org
        ? unwrap(
            api.DELETE('/v1/orgs/{organization}/postgres/databases/{id}', {
              params: { path: { organization: org, id } },
            })
          )
        : unwrap(api.DELETE('/v1/postgres/databases/{id}', { params: { path: { id } } })),
    onSuccess: () => void qc.invalidateQueries({ queryKey: postgresKey(org) }),
  });
}

/** Point-in-time restore: always into a new database, never over the old one. */
export function useRestorePostgresDatabase() {
  const qc = useQueryClient();
  const { org } = useWorkspaceTarget();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; name: string; point_in_time: string }) =>
      org
        ? unwrap(
            api.POST('/v1/orgs/{organization}/postgres/databases/{id}/restore', {
              params: { path: { organization: org, id } },
              body,
            })
          )
        : unwrap(
            api.POST('/v1/postgres/databases/{id}/restore', { params: { path: { id } }, body })
          ),
    onSuccess: () => void qc.invalidateQueries({ queryKey: postgresKey(org) }),
  });
}

export function usePostgresBindings(id: string) {
  const { org, ready } = useWorkspaceTarget();
  return useQuery({
    queryKey: [...postgresKey(org), id, 'bindings'],
    queryFn: () =>
      org
        ? unwrap(
            api.GET('/v1/orgs/{organization}/postgres/databases/{id}/bindings', {
              params: { path: { organization: org, id } },
            })
          )
        : unwrap(api.GET('/v1/postgres/databases/{id}/bindings', { params: { path: { id } } })),
    enabled: Boolean(id) && ready,
    refetchInterval: (query) =>
      (query.state.data?.items ?? []).some(
        (b) => b.state === 'provisioning' || b.state === 'deleting' || b.rotation_pending
      )
        ? 5_000
        : false,
  });
}

export function usePostgresBinding(id: string) {
  const { org, ready } = useWorkspaceTarget();
  return useQuery({
    queryKey: ['postgres', org ?? 'personal', 'bindings', id],
    queryFn: () =>
      org
        ? unwrap(
            api.GET('/v1/orgs/{organization}/postgres/bindings/{id}', {
              params: { path: { organization: org, id } },
            })
          )
        : unwrap(api.GET('/v1/postgres/bindings/{id}', { params: { path: { id } } })),
    enabled: Boolean(id) && ready,
  });
}

/** Credentials never reach the browser: the app gets them as a secret. */
export function useCreatePostgresBinding(databaseId: string) {
  const qc = useQueryClient();
  const { org } = useWorkspaceTarget();
  return useMutation({
    mutationFn: (body: components['schemas']['CreateManagedPostgresBindingRequest']) =>
      org
        ? unwrap(
            api.POST('/v1/orgs/{organization}/postgres/databases/{id}/bindings', {
              params: { path: { organization: org, id: databaseId } },
              body,
            })
          )
        : unwrap(
            api.POST('/v1/postgres/databases/{id}/bindings', {
              params: { path: { id: databaseId } },
              body,
            })
          ),
    onSuccess: () =>
      void qc.invalidateQueries({ queryKey: [...postgresKey(org), databaseId, 'bindings'] }),
  });
}

/**
 * Rotate a binding's credential (`POST /v1/postgres/bindings/{id}/rotate`).
 * The answer is the binding with its new `credential_generation` and a
 * `rotation_pending` flag: the previous credential stays valid until the app
 * runtime's rolling refresh completes, so `true` means accepted, not finished.
 * `idempotencyKey` is chosen by the caller so a retry of the same intent
 * replays the first answer.
 */
export function useRotatePostgresBinding(databaseId: string) {
  const qc = useQueryClient();
  const { org } = useWorkspaceTarget();
  return useMutation({
    mutationFn: ({ id, idempotencyKey }: { id: string; idempotencyKey: string }) =>
      org
        ? unwrap(
            api.POST('/v1/orgs/{organization}/postgres/bindings/{id}/rotate', {
              params: {
                path: { organization: org, id },
                header: { 'Idempotency-Key': idempotencyKey },
              },
            })
          )
        : unwrap(
            api.POST('/v1/postgres/bindings/{id}/rotate', {
              params: { path: { id }, header: { 'Idempotency-Key': idempotencyKey } },
            })
          ),
    onSuccess: () =>
      void qc.invalidateQueries({ queryKey: [...postgresKey(org), databaseId, 'bindings'] }),
  });
}

export function useDeletePostgresBinding(databaseId: string) {
  const qc = useQueryClient();
  const { org } = useWorkspaceTarget();
  return useMutation({
    mutationFn: (id: string) =>
      org
        ? unwrap(
            api.DELETE('/v1/orgs/{organization}/postgres/bindings/{id}', {
              params: { path: { organization: org, id } },
            })
          )
        : unwrap(api.DELETE('/v1/postgres/bindings/{id}', { params: { path: { id } } })),
    onSuccess: () =>
      void qc.invalidateQueries({ queryKey: [...postgresKey(org), databaseId, 'bindings'] }),
  });
}
