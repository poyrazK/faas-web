import type { components } from '@/lib/api/schema';

export type PerformanceMode = 'shared' | 'cutover' | 'manual' | 'rollout';
export type PerformanceSort = 'route' | 'errors' | 'latency';
export type PerformanceInterval = { start: string; end: string };

export interface SavedPerformance {
  mode: PerformanceMode;
  windows: { baseline: PerformanceInterval; target?: PerformanceInterval };
  stageId?: string;
  route?: string;
  sort?: PerformanceSort;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function utcKey(value: unknown) {
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) return;
  const match = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.(\d{1,9}))?Z$/.exec(value);
  if (match && new Date(value).toISOString().slice(0, 19) === match[1]) {
    return match[1] + (match[2] ?? '').padEnd(9, '0');
  }
}

export function parseUTCInterval(value: unknown): PerformanceInterval | undefined {
  if (!isRecord(value) || typeof value.start !== 'string' || typeof value.end !== 'string') return;
  const from = utcKey(value.start);
  const until = utcKey(value.end);
  if (from && until && from < until) return { start: value.start, end: value.end };
}

export function samePerformanceInterval(a: PerformanceInterval, b: PerformanceInterval): boolean {
  const start = utcKey(a.start);
  const end = utcKey(a.end);
  return Boolean(start && end && start === utcKey(b.start) && end === utcKey(b.end));
}

export function validateSavedPerformance(value: unknown): SavedPerformance | undefined {
  if (!isRecord(value) || !isRecord(value.windows)) return;
  const { mode, route, sort, stageId, windows } = value;
  if (mode !== 'shared' && mode !== 'cutover' && mode !== 'manual' && mode !== 'rollout') return;
  const baseline = parseUTCInterval(windows.baseline);
  const target = parseUTCInterval(windows.target);
  const paired = mode === 'cutover' || mode === 'manual';
  if (!baseline || (paired ? !target : windows.target !== undefined)) return;
  if (
    mode === 'rollout' &&
    (typeof stageId !== 'string' || !/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(stageId))
  )
    return;
  return {
    mode,
    windows: { baseline, ...(target && { target }) },
    ...(mode === 'rollout' && typeof stageId === 'string' && { stageId: stageId.toLowerCase() }),
    ...(typeof route === 'string' && route.length > 0 && { route }),
    ...((sort === 'errors' || sort === 'latency') && { sort }),
  };
}

export function savedPerformanceRequest(
  source: string,
  mirror: string,
  saved: SavedPerformance
): components['schemas']['DebugCompareRequest'] {
  const { mode, windows } = saved;
  return {
    source,
    mirror,
    windows,
    ...(mode === 'rollout' && { rollout_stage: { id: saved.stageId } }),
    ...(mode === 'cutover' && { before_after: {} }),
    ...(mode === 'manual' && {
      before_after: {
        baseline_until: windows.baseline.end,
        target_until: windows.target?.end,
      },
    }),
  };
}
