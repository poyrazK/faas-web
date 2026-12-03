import { describe, expect, it } from 'vitest';
import { RELEASE_PANELS, panelForSection, validateReleasePageSearch } from './panels';

describe('validateReleasePageSearch', () => {
  it('keeps a known panel and foreign search', () => {
    expect(validateReleasePageSearch({ panel: 'security', project: 'p' })).toEqual({
      panel: 'security',
      project: 'p',
    });
  });

  it('drops an unknown panel', () => {
    expect(validateReleasePageSearch({ panel: 'nope' }).panel).toBeUndefined();
  });

  it('keeps only exact deployment IDs in comparison links', () => {
    const id = '00000000-0000-0000-0000-000000000042';
    expect(validateReleasePageSearch({ panel: 'changes', against: id }).against).toBe(id);
    const compact = id.replace(/-/g, '');
    expect(validateReleasePageSearch({ panel: 'changes', against: compact }).against).toBe(compact);
    expect(validateReleasePageSearch({ panel: 'changes', against: 'v42' }).against).toBeUndefined();
    expect(
      validateReleasePageSearch({ panel: 'changes', against: [id, id] }).against
    ).toBeUndefined();
    expect(validateReleasePageSearch({ panel: 'output', against: id }).against).toBeUndefined();
  });

  it('keeps a project activation in a changes link', () => {
    const activation = '00000000-0000-4000-8000-000000000088';
    expect(validateReleasePageSearch({ panel: 'changes', activation })).toEqual({
      panel: 'changes',
      activation,
    });
    expect(
      validateReleasePageSearch({ panel: 'changes', activation: 'unknown' }).activation
    ).toBeUndefined();
    expect(validateReleasePageSearch({ panel: 'activity', activation }).activation).toBeUndefined();
  });

  it('validates fixed performance windows only for an exact comparison pair', () => {
    const against = '00000000-0000-0000-0000-000000000041';
    const stageId = '00000000-0000-0000-0000-000000000010';
    const baseline = { start: '2026-11-21T10:01:00Z', end: '2026-11-21T10:20:00Z' };
    const performance = {
      mode: 'rollout',
      stageId,
      route: 'GET /orders/{id}',
      sort: 'errors',
      windows: { baseline },
    };
    expect(
      validateReleasePageSearch({ panel: 'changes', against, performance }).performance
    ).toEqual(performance);
    expect(
      validateReleasePageSearch({ panel: 'changes', performance }).performance
    ).toBeUndefined();
    expect(
      validateReleasePageSearch({ panel: 'activity', against, performance }).performance
    ).toBeUndefined();
    for (const bad of [
      { ...performance, stageId: 'latest' },
      { ...performance, windows: { baseline: { ...baseline, end: baseline.start } } },
      { ...performance, mode: 'manual' },
      { ...performance, windows: { baseline, target: baseline } },
    ]) {
      expect(
        validateReleasePageSearch({ panel: 'changes', against, performance: bad }).performance
      ).toBeUndefined();
    }
  });
});

describe('panelForSection', () => {
  it.each([
    ['output', 'output'],
    ['provenance', 'provenance'],
    ['scans', 'security'],
    ['lifecycle', 'rollout'],
    ['runtime', 'runtime'],
    ['audit', 'activity'],
  ])('maps the old %s section to the %s popup', (section, panel) => {
    expect(panelForSection(section)).toBe(panel);
  });

  it('opens no popup for the overview or a missing section', () => {
    expect(panelForSection('overview')).toBeUndefined();
    expect(panelForSection(undefined)).toBeUndefined();
    expect(panelForSection('nonsense')).toBeUndefined();
  });
});

it('lists the release popups in tile order', () => {
  expect(RELEASE_PANELS).toEqual([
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
  ]);
});
