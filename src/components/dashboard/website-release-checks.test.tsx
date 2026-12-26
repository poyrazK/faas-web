import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Deployment } from '@/lib/api/queries';
import {
  chooseWebsiteReleases,
  readWebsitePaths,
  WebsiteReleaseChecks,
} from './website-release-checks';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/client', () => ({
  api: { GET: get, POST: post },
  unwrap: (result: unknown) => result,
  // Deployment labels import modules that also reference these helpers.
  authHeaders: vi.fn(),
  actionToken: vi.fn(),
}));

const appId = 'a'.repeat(32);
const liveId = 'b'.repeat(32);
const stagedId = 'c'.repeat(32);
const otherId = 'd'.repeat(32);
function deployment(overrides: Partial<Deployment> = {}): Deployment {
  return {
    app_id: appId,
    id: liveId,
    revision: 4,
    created_at: '2026-12-01T12:00:00Z',
    status: 'live',
    scope: 'default',
    kind: 'docker',
    image_digest: 'sha256:test',
    traffic_percent: 100,
    ...overrides,
  };
}
const serving = deployment();
const staged = deployment({ id: stagedId, revision: 5, traffic_percent: 0 });
const candidate2 = deployment({ id: otherId, revision: 6, traffic_percent: 0 });
const releases = { data: [staged, serving], isPending: false };

function response(id: string, http_status = 200, body = 'test', extra = {}) {
  return {
    app_id: appId,
    deployment_id: id,
    instance_id: 'e'.repeat(32),
    scope: 'default',
    http_status,
    body,
    body_truncated: false,
    ...extra,
  };
}

beforeEach(() => {
  get
    .mockReset()
    .mockImplementation(async (endpoint) =>
      endpoint === '/v1/apps/{slug}/deployments'
        ? { items: [serving, staged, candidate2] }
        : { protocol_version: 1, available: true }
    );
  post.mockReset();
});

describe('website release eligibility', () => {
  it('selects a confirmed production baseline and newer staged releases only', () => {
    expect(
      chooseWebsiteReleases([
        deployment({ id: otherId, revision: 6, scope: 'staging', traffic_percent: 0 }),
        serving,
        staged,
        deployment({ id: '1'.repeat(32), revision: 3, traffic_percent: 0 }),
        deployment({ id: '2'.repeat(32), revision: 7, app_id: 'f'.repeat(32), traffic_percent: 0 }),
      ])
    ).toEqual({ baseline: serving, candidates: [staged] });
  });

  it('does not infer serving traffic, or compare while a rollout is in flight', () => {
    expect(
      chooseWebsiteReleases([{ ...serving, traffic_percent: undefined }, staged]).baseline
    ).toBeUndefined();
    expect(
      chooseWebsiteReleases([
        { ...serving, traffic_percent: 90 },
        { ...staged, traffic_percent: 10 },
      ]).baseline
    ).toBeUndefined();
    expect(
      chooseWebsiteReleases([serving, { ...staged, rollout_state: 'pending' }]).baseline
    ).toBeUndefined();
  });

  it('accepts at most three distinct origin-relative routes and rejects ambiguous URLs', () => {
    expect(readWebsitePaths(['/', '/pricing', '/pricing'])).toEqual(['/', '/pricing']);
    expect(readWebsitePaths(['/', '/a', '/b', '/c'])).toBeNull();
    for (const bad of [
      '',
      'https://elsewhere.test',
      '//elsewhere.test',
      '/\\elsewhere.test',
      '/pricing?token=x',
      '/pricing#fragment',
      '/%2felsewhere.test',
      '/%2E%2e/test',
      '/%00',
      '/%2',
      '/' + 'Ö'.repeat(1024),
    ])
      expect(readWebsitePaths([bad]), bad).toBeNull();
  });
});

describe('WebsiteReleaseChecks', () => {
  it('makes no request until submitted and compares only exact workload responses', async () => {
    post.mockImplementation(async (_endpoint, request) => {
      const id = request.params.path.deployment;
      if (request.body.path === '/pricing') return response(id, id === stagedId ? 404 : 200);
      return response(id, 200, id === stagedId ? 'candidate content' : 'stable content');
    });
    render(<WebsiteReleaseChecks slug="showcase" releases={releases} />);
    expect(screen.getByText('Not checked yet')).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    expect(get).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Path 2 (optional)'), { target: { value: '/pricing' } });
    fireEvent.click(screen.getByRole('button', { name: 'Compare routes' }));
    const pricingComparison = await screen.findByText('Status changed');
    expect(within(pricingComparison.closest('tr')!).getByText('HTTP 404')).toBeInTheDocument();
    expect(screen.getByText('Response text changed')).toBeInTheDocument();
    expect(screen.queryByText('candidate content')).not.toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(4);
    expect(post).toHaveBeenCalledWith(
      '/v1/apps/{slug}/deployments/{deployment}/response-check',
      expect.objectContaining({
        params: { path: { slug: 'showcase', deployment: stagedId } },
        body: { app_id: appId, scope: 'default', path: '/pricing' },
      })
    );
  });

  it('refuses mismatched result identities and never calls matching redirects a pass', async () => {
    post.mockImplementation(async (_endpoint, request) => {
      const id = request.params.path.deployment;
      if (request.body.path === '/invalid')
        return response(id, 200, 'ok', { app_id: 'f'.repeat(32) });
      return response(id, 301);
    });
    render(<WebsiteReleaseChecks slug="showcase" releases={releases} />);
    fireEvent.change(screen.getByLabelText('Path 2 (optional)'), { target: { value: '/invalid' } });
    fireEvent.click(screen.getByRole('button', { name: 'Compare routes' }));
    expect(await screen.findByText('Redirect destination not checked')).toBeInTheDocument();
    expect(screen.getAllByText('Not verified')).toHaveLength(2);
    expect(screen.getByText('Not compared')).toBeInTheDocument();
  });

  it('does not run checks for unsupported gateways or invalid paths', async () => {
    get.mockResolvedValue({ protocol_version: 1, available: false });
    render(<WebsiteReleaseChecks slug="showcase" releases={releases} />);
    const path = screen.getByLabelText('Path 1');
    fireEvent.change(path, { target: { value: '//elsewhere.test' } });
    fireEvent.click(screen.getByRole('button', { name: 'Compare routes' }));
    expect(screen.getByRole('alert')).toHaveTextContent('without a host');
    expect(get).not.toHaveBeenCalled();
    fireEvent.change(path, { target: { value: '/' } });
    fireEvent.click(screen.getByRole('button', { name: 'Compare routes' }));
    expect(
      await screen.findByText('Deployment response checks are unavailable.')
    ).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('discards the comparison if traffic moves while checking', async () => {
    let listingReads = 0;
    get.mockImplementation(async (endpoint) => {
      if (endpoint !== '/v1/apps/{slug}/deployments')
        return { protocol_version: 1, available: true };
      return {
        items:
          ++listingReads === 1
            ? [serving, staged]
            : [
                { ...serving, traffic_percent: 0 },
                { ...staged, traffic_percent: 100 },
              ],
      };
    });
    post.mockImplementation(async (_endpoint, request) => response(request.params.path.deployment));
    render(<WebsiteReleaseChecks slug="showcase" releases={releases} />);
    fireEvent.click(screen.getByRole('button', { name: 'Compare routes' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('traffic changed during the check');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('drops an in-flight result when the selected candidate changes', async () => {
    let finish: (result: ReturnType<typeof response>) => void = () => {};
    post.mockImplementation((_endpoint, request) => {
      const id = request.params.path.deployment;
      if (id === otherId) return new Promise((resolve) => (finish = resolve));
      return Promise.resolve(response(id));
    });
    render(
      <WebsiteReleaseChecks
        slug="showcase"
        releases={{ ...releases, data: [staged, serving, candidate2] }}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Compare routes' }));
    await screen.findByText('Checking both deployments…');
    await act(async () => {});
    fireEvent.change(screen.getByLabelText('Staged'), { target: { value: stagedId } });
    expect(screen.getByText('Not checked yet')).toBeInTheDocument();
    await act(async () => finish(response(otherId, 500)));
    expect(screen.queryByText('HTTP 500')).not.toBeInTheDocument();
  });
});
