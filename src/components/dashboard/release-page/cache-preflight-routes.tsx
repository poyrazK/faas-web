import type { components } from '@/lib/api/schema';

type RouteResult = components['schemas']['DeploymentCachePreflightRoute'];

const explanations: Record<NonNullable<RouteResult['reason']>, string> = {
  candidate_not_running:
    'Gregale found no ready instance for this candidate. Check again once it is ready.',
  rule_changed: 'The edge could not match the saved cache rule. Review the refresh plan.',
  response_unavailable: 'The candidate did not return a complete response in time.',
  unexpected_status: 'Refresh requires an HTTP 200 response.',
  response_too_large: 'The response exceeds the refresh size limit.',
  incomplete_response: 'The candidate did not send a complete GET response body.',
  sets_cookie:
    'The response sets a cookie. For a public response, remove the cookie to make it eligible.',
  cache_control: 'The response’s Cache-Control header prevents shared caching.',
  unsupported_vary: 'The response varies on a header outside the cache key.',
  invalid_cache_tags: 'The response contains an invalid Cache-Tag header.',
};

export function CachePreflightRoutes({ routes }: { routes: RouteResult[] }) {
  return (
    <ul aria-label="Route results" className="space-y-3">
      {routes.map((route) => (
        <li key={route.path}>
          <p className="break-all">
            <code>{route.path}</code>
          </p>
          <p className="font-medium">
            {route.result === 'eligible'
              ? 'Eligible for cache refresh'
              : route.result === 'waiting'
                ? 'Waiting for a ready instance'
                : 'Needs attention'}
            {route.http_status ? ` · HTTP ${route.http_status}` : ''}
          </p>
          {route.reason && <p className="text-muted-foreground">{explanations[route.reason]}</p>}
        </li>
      ))}
    </ul>
  );
}
