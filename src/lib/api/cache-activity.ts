import { useQuery } from '@tanstack/react-query';
import { api, unwrap } from './client';
import type { components } from './schema';

type AwakeWindow = components['schemas']['RouteAwakeResponse'];
type Version = components['schemas']['EdgeRuleSetVersionResponse'];
type Rule = components['schemas']['EdgeRuleResponse'];

function ruleMatch(rule: Rule) {
  return JSON.stringify([
    rule.match_host,
    rule.match_path,
    [...(rule.match_methods ?? [])].sort(),
    Object.entries(rule.match_headers ?? {}).sort(([a], [b]) => a.localeCompare(b)),
    rule.match,
  ]);
}

export function useCacheActivity(slug: string, accountId: string) {
  return useQuery({
    queryKey: ['apps', slug, 'edge-rules', 'cache-activity', accountId],
    queryFn: async ({ signal }) => {
      const response = await unwrap(
        api.GET('/v1/apps/{slug}/edge-rules/stats', {
          params: { path: { slug }, query: { window: '24h', cache_activity: true } },
          signal,
        })
      );
      return response.cache_activity ?? null;
    },
    retry: false,
  });
}

export function useCacheRefreshImpact(slug: string, accountId: string, rule: Rule) {
  return useQuery({
    queryKey: ['apps', slug, 'edge-rules', 'refresh-impact', accountId, rule.id, rule.updated_at],
    queryFn: async ({ signal }) => {
      const response = await unwrap(
        api.GET('/v1/apps/{slug}/edge-rules/stats', {
          params: { path: { slug }, query: { cache_refresh_impact_rule_id: rule.id } },
          signal,
        })
      );
      return response.cache_refresh_impact ?? null;
    },
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}

const hour = 60 * 60 * 1000;
const day = 24 * hour;
const settle = 2 * 60 * 1000;
const historyLimit = 12;
const minimumVolume = 20;
const volumeTolerance = 0.2;

async function readCacheEnable(
  ruleId: string,
  expectedMatch: string,
  versions: Version[],
  getVersion: (version: number) => Promise<Version>
): Promise<string | undefined> {
  let newer: Version | undefined;
  for (const item of versions.slice(0, historyLimit)) {
    if (newer && item.version !== newer.version - 1) return;
    const version = await getVersion(item.version);
    // A nonempty snapshot whose rules are absent cannot prove a transition.
    if (version.version !== item.version || (version.rules?.length ?? 0) !== version.rule_count)
      return;
    const rule = version.rules?.find((row) => row.id === ruleId);
    if (!rule?.enabled || rule.mode === 'log' || rule.kind !== 'cache') return newer?.created_at;
    if (ruleMatch(rule) !== expectedMatch) return;
    // Version 1 can be a migration snapshot of an already enabled rule.
    if (version.version === 1) {
      return Date.parse(rule.created_at) === Date.parse(version.created_at)
        ? version.created_at
        : undefined;
    }
    newer = version;
  }
}

type ComparisonWindow = { awake: AwakeWindow; requests: number };
type Comparison =
  | { state: 'unknown-enable' | 'collecting' | 'unavailable' }
  | {
      state: 'comparable' | 'different-traffic';
      before: ComparisonWindow;
      after: ComparisonWindow;
    };

async function readAwakeWindow(slug: string, from: string, until: string, signal: AbortSignal) {
  const [awake, traffic] = await Promise.all([
    unwrap(
      api.GET('/v1/apps/{slug}/routes/awake', {
        params: { path: { slug }, query: { since: from, until } },
        signal,
      })
    ),
    unwrap(
      api.GET('/v1/apps/{slug}/analytics', {
        params: { path: { slug }, query: { since: from, until, group_by: 'status' } },
        signal,
      })
    ),
  ]);
  if (
    awake.window_clamped ||
    traffic.window_clamped ||
    traffic.telemetry_complete !== true ||
    [awake, traffic].some(
      (window) =>
        Date.parse(window.from) !== Date.parse(from) ||
        Date.parse(window.until) !== Date.parse(until)
    )
  )
    return;
  return { awake, requests: traffic.requests };
}

export function useCacheAwakeComparison(slug: string, accountId: string, rule: Rule) {
  const match = ruleMatch(rule);
  return useQuery({
    queryKey: ['apps', slug, 'edge-rules', 'awake-comparison', accountId, rule.id, rule.updated_at],
    queryFn: async ({ signal }): Promise<Comparison> => {
      const versions = await unwrap(
        api.GET('/v1/apps/{slug}/edge-rules/versions', { params: { path: { slug } }, signal })
      );
      const enabledAt = await readCacheEnable(rule.id, match, versions, (version) =>
        unwrap(
          api.GET('/v1/apps/{slug}/edge-rules/versions/{version}', {
            params: { path: { slug, version } },
            signal,
          })
        )
      );
      const enabled = Date.parse(enabledAt ?? '');
      if (!Number.isFinite(enabled)) return { state: 'unknown-enable' };
      // Compare full UTC hours so both the minute and hourly telemetry tiers
      // return the same boundaries. Leave out the hour containing the change.
      const beforeEnd = Math.floor(enabled / hour) * hour;
      const afterStart = Math.ceil(enabled / hour) * hour;
      if (afterStart + day + settle > Date.now()) return { state: 'collecting' };
      const [before, after] = await Promise.all([
        readAwakeWindow(
          slug,
          new Date(beforeEnd - day).toISOString(),
          new Date(beforeEnd).toISOString(),
          signal
        ),
        readAwakeWindow(
          slug,
          new Date(afterStart).toISOString(),
          new Date(afterStart + day).toISOString(),
          signal
        ),
      ]);
      if (!before || !after) return { state: 'unavailable' };
      const similar =
        Math.min(before.requests, after.requests) >= minimumVolume &&
        Math.abs(before.requests - after.requests) <= before.requests * volumeTolerance;
      return { state: similar ? 'comparable' : 'different-traffic', before, after };
    },
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}
