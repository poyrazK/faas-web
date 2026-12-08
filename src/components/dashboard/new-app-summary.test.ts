import { describe, expect, it } from 'vitest';
import { summaryRows, type SummaryInput } from './new-app-summary';
import { SOURCES, sourceName } from './new-app-sources';

const base: SummaryInput = {
  step: 0,
  source: 'git',
  repo: '',
  ref: 'main',
  name: '',
  workspaceLabel: 'Personal',
  workspaceIsOrg: false,
  appType: 'function',
  runtimeLabel: 'Node 22',
  memoryMb: 128,
  scaleToZero: true,
  visibility: 'public',
};
const keys = (input: Partial<SummaryInput>) => summaryRows({ ...base, ...input }).map((r) => r.key);
const value = (input: Partial<SummaryInput>, key: string) =>
  summaryRows({ ...base, ...input }).find((r) => r.key === key)?.value;

describe('summaryRows', () => {
  // apid turns require_authn on for every plan but Free (pkg/api/limits.go
  // RequireAuthnDefault), and the gateway then wants an API key.
  it('says a public URL wants an API key on every plan but Free', () => {
    expect(value({ step: 1, plan: 'free' }, 'visibility')).toBe(
      'Public URL. Your app controls authentication.'
    );
    for (const plan of ['hobby', 'pro', 'scale'])
      expect(value({ step: 1, plan }, 'visibility')).toBe(
        'Public URL. Requests need an API key until you turn it off in the app’s settings.'
      );
    expect(value({ step: 1, plan: 'scale', visibility: 'internal' }, 'visibility')).toBe(
      'Internal only. No public URL.'
    );
  });

  it('shows nothing before a source is chosen', () => {
    expect(summaryRows({ ...base, source: undefined })).toEqual([]);
  });

  it('adds only what is known on the source step', () => {
    expect(keys({})).toEqual(['source']);
    expect(keys({ repo: 'acme/storefront' })).toEqual(['source', 'repository']);
    expect(value({ repo: ' acme/storefront ', ref: ' ' }, 'repository')).toBe(
      'acme/storefront@main'
    );
    expect(keys({ repo: 'acme/storefront', name: 'storefront' })).toEqual([
      'source',
      'repository',
      'name',
    ]);
  });

  // A template's name is usually the app's name too, so it rides in the Source
  // row rather than repeating as a row of its own.
  it('names a picked template in the source row, and nothing extra before one is picked', () => {
    expect(keys({ source: 'template' })).toEqual(['source']);
    expect(value({ source: 'template' }, 'source')).toBe('Template');
    expect(keys({ source: 'template', templateName: 'hello-node' })).toEqual(['source']);
    expect(value({ source: 'template', templateName: 'hello-node' }, 'source')).toBe(
      'Template · hello-node'
    );
  });

  it('lists an org workspace early and the personal one only on review', () => {
    expect(keys({ workspaceIsOrg: true, workspaceLabel: 'acme' })).toContain('workspace');
    expect(keys({ step: 1 })).not.toContain('workspace');
    expect(value({ step: 2 }, 'workspace')).toBe('Personal');
  });

  it('adds configuration from the configure step, runtime only for functions', () => {
    expect(keys({ step: 1, name: 'api' })).toEqual([
      'source',
      'name',
      'type',
      'runtime',
      'memory',
      'scale',
      'visibility',
    ]);
    expect(keys({ step: 1, appType: 'app' })).not.toContain('runtime');
    expect(value({ step: 1, scaleToZero: false }, 'scale')).toBe('Keeps one instance running');
    expect(value({ step: 1, memoryMb: 256 }, 'memory')).toBe('256 MB');
    expect(value({ step: 1, visibility: 'internal' }, 'visibility')).toBe(
      'Internal only. No public URL.'
    );
  });

  it('says how the first deploy happens and what the URL is, on review', () => {
    expect(value({ step: 2, repo: 'acme/storefront' }, 'first-deploy')).toBe(
      'acme/storefront@main, right after create'
    );
    expect(value({ step: 2, source: 'empty' }, 'first-deploy')).toBe('Later, from the CLI');
    expect(value({ step: 2 }, 'url')).toBe('Assigned on create');
    expect(value({ step: 2, predictedUrl: 'https://api.gregale.app' }, 'url')).toBe(
      'https://api.gregale.app'
    );
    expect(value({ step: 2, visibility: 'internal', predictedUrl: 'x' }, 'url')).toBe(
      'None (internal service only)'
    );
  });
});

describe('the shared source list', () => {
  it('keeps the seven sources, Git first', () => {
    expect(SOURCES.map((s) => s.id)).toEqual([
      'git',
      'function',
      'template',
      'empty',
      'container',
      'worker',
      'import',
    ]);
    expect(sourceName('git')).toBe('Git repository');
    expect(sourceName(undefined)).toBe('');
  });
});
