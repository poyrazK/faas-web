import type { components } from '@/lib/api/schema';

type Rollback = components['schemas']['RouteRegressionRollback'];
export const rollbackReason: Record<NonNullable<Rollback['reason']>, string> = {
  incomplete_telemetry: 'Request telemetry did not cover the full post-rollback window.',
  sample_limited: 'The window exceeded the telemetry read limit.',
  insufficient_requests: 'Fewer than 100 requests were available in a comparison window.',
  uncertain_breach_count: 'The estimated breach range spans the regression threshold.',
  serving_release_changed: 'The serving release changed before verification.',
  route_budget_changed: 'The route or latency budget changed before verification.',
  cutover_unavailable: 'The saved cutover could no longer be matched to the serving release.',
};
