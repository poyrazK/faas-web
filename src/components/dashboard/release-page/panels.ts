import { validateSavedPerformance, type SavedPerformance } from './performance-search';

/**
 * The popups a release page can open, named in its URL as `?panel=`.
 *
 * The page replaced a seven-tab dialog addressed by `?releaseSection=`; old
 * links still carry that, so `panelForSection` maps a section onto the popup
 * that now holds its content.
 */
export const RELEASE_PANELS = [
  'changes',
  'performance-history',
  'output',
  'rollout',
  'runtime',
  'security',
  'provenance',
  'release-command',
  'canary',
  'activity',
  'details',
] as const;

export type ReleasePanel = (typeof RELEASE_PANELS)[number];

export interface ReleasePageSearch extends Record<string, unknown> {
  panel?: ReleasePanel;
  against?: string;
  activation?: string;
  performance?: SavedPerformance;
  performanceSnapshot?: string;
  cacheReceipt?: string;
}

export function isReleasePanel(value: unknown): value is ReleasePanel {
  return typeof value === 'string' && (RELEASE_PANELS as readonly string[]).includes(value);
}

export function isDeploymentId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^(?:[a-f\d]{32}|[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12})$/i.test(value)
  );
}

export function sameDeploymentId(a?: string, b?: string): boolean {
  return Boolean(a && b && a.replace(/-/g, '').toLowerCase() === b.replace(/-/g, '').toLowerCase());
}

export function validateReleasePageSearch(raw: Record<string, unknown>): ReleasePageSearch {
  const { panel, against, activation, cacheReceipt, performance, performanceSnapshot, ...rest } =
    raw;
  if (
    typeof cacheReceipt === 'string' &&
    /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(cacheReceipt)
  ) {
    rest.cacheReceipt = cacheReceipt;
  }
  if (panel === 'changes' && (isDeploymentId(against) || isDeploymentId(activation))) {
    if (isDeploymentId(activation)) rest.activation = activation;
    else rest.against = against;
    const saved = validateSavedPerformance(performance);
    if (saved) rest.performance = saved;
  }
  if (panel === 'performance-history' && isDeploymentId(performanceSnapshot)) {
    rest.performanceSnapshot = performanceSnapshot;
  }
  return isReleasePanel(panel) ? { ...rest, panel } : rest;
}

const SECTION_PANELS: Record<string, ReleasePanel> = {
  output: 'output',
  provenance: 'provenance',
  scans: 'security',
  lifecycle: 'rollout',
  runtime: 'runtime',
  audit: 'activity',
};

/** The popup an old `releaseSection` opens; the overview opens none. */
export function panelForSection(section: unknown): ReleasePanel | undefined {
  return typeof section === 'string' ? SECTION_PANELS[section] : undefined;
}
