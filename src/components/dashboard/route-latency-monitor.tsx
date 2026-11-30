import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api, unwrap } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';
import { useActiveOrg } from '@/lib/workspace';
import type { DetailMethod } from './metric-detail-search';
import { PlanGated } from './plan-gated';
import { InlinePhase } from './primitives';

type RouteMonitorConfig = components['schemas']['RouteMonitorConfig'];
type MonitorMethod = components['schemas']['RouteMonitorRoute']['method'];

export function RouteLatencyMonitor({
  slug,
  route,
  method,
  budget,
}: {
  slug: string;
  route: string;
  method: DetailMethod;
  budget: number;
}) {
  const [open, setOpen] = useState(false);
  const path = route.startsWith(`${method} /`) ? route.slice(method.length + 1) : route;
  if (method === 'OTHER' || !path.startsWith('/')) return null;

  return (
    <section aria-label="Route latency monitor" className="space-y-3 border-t border-border pt-4">
      <Button variant="outline" size="sm" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? 'Hide route monitor' : 'Set a route p95 limit'}
      </Button>
      {open && (
        <RouteLatencyMonitorLoader slug={slug} method={method} path={path} budget={budget} />
      )}
    </section>
  );
}

function RouteLatencyMonitorLoader({
  slug,
  method,
  path,
  budget,
}: {
  slug: string;
  method: MonitorMethod;
  path: string;
  budget: number;
}) {
  const workspace = useActiveOrg();
  const key = ['apps', slug, 'route-monitor', workspace] as const;
  const monitor = useQuery({
    queryKey: key,
    queryFn: ({ signal }) =>
      unwrap(api.GET('/v1/apps/{slug}/route-monitor', { params: { path: { slug } }, signal })),
    retry: false,
  });
  return (
    <PlanGated error={monitor.error} feature="Production route monitoring">
      {monitor.isError ? (
        <InlinePhase phase="error" error={monitor.error} onRetry={() => void monitor.refetch()} />
      ) : monitor.data ? (
        <RouteLatencyMonitorForm
          key={JSON.stringify([workspace, slug, method, path, monitor.data.revision])}
          slug={slug}
          queryKey={key}
          method={method}
          path={path}
          budget={budget}
          config={monitor.data}
        />
      ) : (
        <InlinePhase phase="loading" loadingMessage="Loading the route monitor…" />
      )}
    </PlanGated>
  );
}

function RouteLatencyMonitorForm({
  slug,
  queryKey,
  method,
  path,
  budget,
  config,
}: {
  slug: string;
  queryKey: readonly unknown[];
  method: MonitorMethod;
  path: string;
  budget: number;
  config: RouteMonitorConfig;
}) {
  const client = useQueryClient();
  const routeIndex = config.routes.findIndex(
    (entry) => entry.method === method && entry.path === path
  );
  const savedLimit = config.routes[routeIndex]?.max_p95_ms ?? 0;
  const [limit, setLimit] = useState(String(savedLimit || budget));
  const [enable, setEnable] = useState(config.enabled || config.routes.length === 0);
  const value = Number(limit);
  const valid = Number.isInteger(value) && value >= 1 && value <= 86_400_000;
  const mutation = useMutation({
    mutationFn: () => {
      const routes = [...config.routes];
      if (routeIndex === -1) routes.push({ method, path, max_p95_ms: value });
      else routes[routeIndex] = { ...routes[routeIndex], max_p95_ms: value };
      return unwrap(
        api.PUT('/v1/apps/{slug}/route-monitor', {
          params: { path: { slug } },
          body: {
            enabled: enable,
            expected_revision: config.revision,
            customer_group_by: config.customer_group_by,
            on_violation: config.on_violation,
            routes,
          },
        })
      );
    },
    onSuccess: (updated) => client.setQueryData(queryKey, updated),
  });
  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (valid) mutation.mutate();
      }}
    >
      <p className="text-xs text-muted-foreground">
        The production monitor records an incident when the route’s p95 stays above its saved limit.
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-xs">
          Route p95 limit (ms)
          <Input
            type="number"
            min={1}
            max={86_400_000}
            step={1}
            value={limit}
            onChange={(event) => setLimit(event.target.value)}
            className="w-32"
          />
        </label>
        <Button
          type="submit"
          size="sm"
          disabled={
            !valid || mutation.isPending || (savedLimit === value && config.enabled === enable)
          }
        >
          {mutation.isPending ? 'Saving…' : 'Save p95 limit'}
        </Button>
        {savedLimit > 0 && config.enabled && (
          <Link
            to="/dashboard/apps/$appSlug"
            params={{ appSlug: slug }}
            search={{ tab: 'Alerts', routeMonitorAlert: true }}
            className="pb-2 text-xs underline underline-offset-2"
          >
            Set up an incident alert
          </Link>
        )}
      </div>
      {!config.enabled && (
        <label className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={enable}
            onChange={(event) => setEnable(event.target.checked)}
          />
          Enable production monitoring for this app
        </label>
      )}
      {savedLimit > 0 && (
        <p className="text-xs text-muted-foreground">
          Saved p95 limit {savedLimit.toLocaleString()} ms.
        </p>
      )}
      {config.warnings?.map((warning) => (
        <p key={warning} role="status" className="text-xs text-status-warning">
          {warning}
        </p>
      ))}
      {mutation.isError && (
        <InlinePhase
          phase="error"
          error={mutation.error}
          onRetry={() => {
            mutation.reset();
            void client.invalidateQueries({ queryKey });
          }}
        />
      )}
    </form>
  );
}
