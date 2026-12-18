import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { FirstGitPreview } from './first-git-preview';

const client = vi.hoisted(() => ({ GET: vi.fn(), POST: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ api: client, unwrap: (value: Promise<unknown>) => value }));

const review = {
  operation_id: 'signed-review',
  repository_url: 'https://github.com/acme/api',
  preview_app: 'private-api',
  commit_sha: 'a'.repeat(40),
  visibility: 'internal',
  source_root: 'api',
  framework: 'fastapi',
  check_path: '/ready',
  status: 'review_required',
};
const accepted = { ...review, deployment_id: 'release', status: 'ready_for_verification' };
const verified = {
  ...accepted,
  status: 'verified',
  verified: true,
  verification: { deployment_id: 'release', http_status: 200 },
};

function open(disabled = false) {
  render(<FirstGitPreview repository="acme/api" disabled={disabled} onBack={() => {}} />);
}

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('Private FastAPI preview', () => {
  it('waits for approval and verifies the accepted release', async () => {
    open();
    client.POST.mockResolvedValueOnce(review)
      .mockResolvedValueOnce({ id: 'release' })
      .mockResolvedValueOnce(accepted)
      .mockResolvedValueOnce(verified);
    fireEvent.click(screen.getByText('Review commit'));
    const approve = await screen.findByText('Deploy privately');
    expect(client.POST).toHaveBeenCalledTimes(1);
    expect(client.POST).toHaveBeenCalledWith(
      '/v1/first-git-previews/plan',
      expect.objectContaining({
        body: expect.objectContaining({ repository_url: review.repository_url }),
      })
    );
    fireEvent.click(approve);
    await screen.findByText('Verified · HTTP 200');
    expect(client.POST.mock.calls.map((call) => call[0])).toEqual(
      ['plan', 'apply', 'status', 'verify'].map((path) => '/v1/first-git-previews/' + path)
    );
    expect(client.POST.mock.calls[1][1].body).toEqual({ operation_id: 'signed-review' });
  });
  it('requires a selection on reconnect and never reapplies a deployment', async () => {
    open();
    client.GET.mockResolvedValue({
      items: [{ ...accepted, operation_id: 'other', preview_app: 'another' }, accepted],
    });
    client.POST.mockResolvedValueOnce(accepted).mockResolvedValueOnce(verified);
    fireEvent.click(screen.getByText('Resume a preview'));
    const choice = await screen.findByText(/private-api/);
    expect(client.POST).not.toHaveBeenCalled();
    fireEvent.click(choice);
    await screen.findByText('Verified · HTTP 200');
    expect(client.POST.mock.calls.map((call) => call[0])).toEqual([
      '/v1/first-git-previews/status',
      '/v1/first-git-previews/verify',
    ]);
    expect(client.POST.mock.calls[0][1].body).toEqual({ operation_id: 'signed-review' });
  });
  it('rejects another deployment even if the check was successful', async () => {
    open();
    client.GET.mockResolvedValue({ items: [accepted] });
    client.POST.mockResolvedValueOnce({
      ...verified,
      verification: { deployment_id: 'wrong', http_status: 200 },
    });
    fireEvent.click(screen.getByText('Resume a preview'));
    fireEvent.click(await screen.findByText(/private-api/));
    await screen.findByRole('alert');
    expect(screen.queryByText('Verified · HTTP 200')).toBeNull();
  });
  it('keeps blocked reviews read-only', async () => {
    open();
    client.POST.mockResolvedValueOnce({ ...review, status: 'quota_blocked' });
    fireEvent.click(screen.getByText('Review commit'));
    await screen.findByText(/Free up a workspace slot/);
    expect(screen.queryByText('Deploy privately')).toBeNull();
  });
});

const source = {
  ...verified,
  app: 'service',
  base_branch: 'main',
  next_actions: [{ id: 'review_production' }],
  proof: {
    verified: true,
    root_slug: review.preview_app,
    commit_sha: review.commit_sha,
    deployment_id: 'release',
    checked_path: '/ready',
    http_status: 200,
    checked_at: '2026-12-01T00:00:00Z',
  },
};
const stagePlan = {
  ...review,
  app: 'service',
  base_branch: 'main',
  production: { scope: 'default', traffic_percent: 0, preview_deployment_id: 'release' },
};
const staged = {
  ...stagePlan,
  status: 'verified',
  verified: true,
  deployment_id: 'stage',
  proof: { ...source.proof, root_slug: 'service', deployment_id: 'stage' },
};
const publicURL = 'https://service.gregale.app/ready';
const activate = {
  ...review,
  app: 'service',
  base_branch: 'main',
  deployment_id: 'stage',
  activation: {
    traffic_percent: 100,
    visibility: 'public',
    production_url: publicURL,
    review_token: 'review-token',
    review_expires_at: '2099-01-01T00:00:00Z',
  },
};
const live = {
  ...activate,
  visibility: 'public',
  verified: true,
  status: 'verified',
  activation: {
    ...activate.activation,
    proof: {
      status: 'verified',
      url: publicURL,
      http_status: 200,
      checked_at: '2026-12-01T00:00:00Z',
      expected_deployment_id: 'stage',
      observed_deployment_id: 'stage',
    },
  },
};
async function reopen(row: typeof source) {
  open();
  client.GET.mockResolvedValue({ items: [row] });
  client.POST.mockResolvedValueOnce(row);
  fireEvent.click(screen.getByText('Resume a preview'));
  fireEvent.click(await screen.findByText(/private-api/));
  await screen.findByText('Verified · HTTP 200');
}
describe('Guided production release', () => {
  it('uses two separate approvals and pins the stage through the public response', async () => {
    await reopen(source);
    client.POST.mockResolvedValueOnce(stagePlan)
      .mockResolvedValueOnce({ id: 'stage' })
      .mockResolvedValueOnce(staged)
      .mockResolvedValueOnce(activate)
      .mockResolvedValueOnce({ ...activate, visibility: 'public', status: 'pending' })
      .mockResolvedValueOnce(live);
    fireEvent.click(screen.getByText('Prepare production'));
    const stage = await screen.findByText('Stage at 0% traffic');
    expect(client.POST.mock.calls.every(([path]) => path.endsWith('/status'))).toBe(true);
    fireEvent.click(stage);
    fireEvent.click(await screen.findByText('Review public activation'));
    const publish = await screen.findByText('Make public and route 100% traffic');
    expect(screen.getByText('GET ' + publicURL)).toBeTruthy();
    expect(client.POST.mock.calls.filter(([path]) => path.endsWith('/apply'))).toHaveLength(1);
    expect(screen.queryByText(/review-token/)).toBeNull();
    fireEvent.click(publish);
    await screen.findByText('verified · HTTP 200');
    expect(client.POST.mock.calls[4][1].body).toEqual({
      operation_id: review.operation_id,
      activate_production: true,
    });
    expect(client.POST.mock.calls[5][1].body).toEqual({
      operation_id: review.operation_id,
      activate_production: true,
      activation_review: 'review-token',
    });
    expect(client.POST.mock.calls[6][1].body).toEqual({
      operation_id: review.operation_id,
      activate_production: true,
    });
  });
  it('resumes activation without replaying approval and rejects the wrong serving release', async () => {
    await reopen({
      ...source,
      next_actions: [{ id: 'resume_activation', ...{ deployment_id: 'stage' } }],
    });
    client.POST.mockResolvedValueOnce({
      ...live,
      activation: {
        ...live.activation,
        proof: { ...live.activation.proof, observed_deployment_id: 'other' },
      },
    });
    fireEvent.click(screen.getByText('Resume production'));
    await screen.findByRole('alert');
    expect(client.POST.mock.calls.every(([path]) => path.endsWith('/status'))).toBe(true);
    expect(screen.queryByText('verified · HTTP 200')).toBeNull();
  });
  it('rejects a stage built from another preview', async () => {
    await reopen(source);
    client.POST.mockResolvedValueOnce({
      ...staged,
      production: { ...staged.production, preview_deployment_id: 'elsewhere' },
    });
    fireEvent.click(screen.getByText('Prepare production'));
    await screen.findByRole('alert');
    expect(screen.queryByText('Review public activation')).toBeNull();
  });
});
