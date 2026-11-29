import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { useCacheDeployPlan } from '@/lib/api/cache-refresh';
import { api, unwrap } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/errors';
import type { Deployment } from '@/lib/api/queries';
import { useAuth } from '@/lib/auth';
import { isRolloutInFlight } from '@/lib/deployment-history-view';
import { CachePreflightRoutes } from './cache-preflight-routes';

export function CanaryCachePreflight({
  slug,
  deployment,
}: {
  slug: string;
  deployment: Deployment;
}) {
  const active =
    deployment.status === 'live' &&
    (deployment.canary_total_steps ?? 0) >= 2 &&
    (deployment.traffic_percent ?? 0) > 0 &&
    (deployment.traffic_percent ?? 0) < 100 &&
    ['', 'default', 'production'].includes(deployment.scope ?? '') &&
    isRolloutInFlight(deployment);
  if (!active && !deployment.canary_cache_preflight) return null;
  return <CanaryCacheCheck slug={slug} deployment={deployment} active={active} />;
}

function CanaryCacheCheck({
  slug,
  deployment,
  active,
}: {
  slug: string;
  deployment: Deployment;
  active: boolean;
}) {
  const { account } = useAuth();
  const { plan } = useCacheDeployPlan(slug, active ? (account?.id ?? '') : '', active);
  const query = useQueryClient();
  const { id } = deployment;
  const check = useMutation({
    mutationFn: (planVersion: string) =>
      unwrap(
        api.POST('/v1/apps/{slug}/deployments/{deployment}/cache-preflight', {
          params: { path: { slug, deployment: id }, query: { plan_version: planVersion } },
        })
      ),
    onSuccess: (result) =>
      query.setQueryData<Deployment>(['deployments', id], (previous) =>
        previous ? { ...previous, canary_cache_preflight: result } : undefined
      ),
    onSettled: () => {
      void query.invalidateQueries({ queryKey: ['deployments', id] });
      if (active) void plan.refetch();
    },
  });
  const saved = deployment.canary_cache_preflight;
  const version =
    active && plan.data?.enabled && plan.data?.canary_preparation_policy
      ? plan.data.version
      : undefined;
  const outcome =
    saved && (!check.data || Date.parse(saved.checked_at) >= Date.parse(check.data.checked_at))
      ? saved
      : check.data;
  const visible = outcome && (!active || !plan.data || outcome.plan_version === version);
  if (!visible && !version) return null;

  return (
    <section
      aria-label="Early cache check"
      className="well space-y-3 rounded-xl bg-muted/40 p-4 text-sm"
    >
      <h4 className="label-mono text-muted-foreground">Early cache check</h4>
      {check.isPending && <p role="status">Checking the canary’s saved GET routes…</p>}
      {check.isError && <p role="alert">{errorMessage(check.error)}</p>}
      {visible && (
        <div className="space-y-2" aria-live="polite">
          <p className="text-xs text-muted-foreground">
            Checked{' '}
            <time dateTime={outcome.checked_at}>
              {new Date(outcome.checked_at).toLocaleString()}
            </time>
          </p>
          <CachePreflightRoutes routes={outcome.routes} />
        </div>
      )}
      {!visible && !check.isPending && (
        <p className="text-muted-foreground">
          Gregale checks the saved GET routes when this canary starts serving traffic.
        </p>
      )}
      {version && (
        <Button
          size="xs"
          variant="outline"
          disabled={check.isPending}
          onClick={() => check.mutate(version)}
        >
          Rerun cache check
        </Button>
      )}
    </section>
  );
}
