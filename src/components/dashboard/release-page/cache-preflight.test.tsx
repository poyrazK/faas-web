import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { ReleaseCachePreflight } from './cache-preflight';

const api = vi.hoisted(() => ({ GET: vi.fn(), POST: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ api, unwrap: (data: Promise<unknown>) => data }));

const deployment = 'candidate-42';
const plan = { enabled: true, version: 'saved-plan-1' };

beforeEach(() => {
  vi.resetAllMocks();
  api.GET.mockResolvedValue(plan);
});

function mount() {
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <ReleaseCachePreflight slug="shop" deployment={deployment} accountId="acct" />
    </QueryClientProvider>
  );
  return client;
}

it('explains route eligibility and hides the old verdict after the saved plan changes', async () => {
  api.POST.mockResolvedValue({
    deployment_id: deployment,
    plan_version: plan.version,
    host: 'shop.example.test',
    routes: [
      { path: '/api/pricing', result: 'needs_attention', reason: 'sets_cookie', http_status: 200 },
      { path: '/api/catalog', result: 'eligible', http_status: 200 },
    ],
  });
  const client = mount();
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'Check cache before promoting' }));
  expect(await screen.findByText(/sets a cookie/)).toBeInTheDocument();
  expect(screen.getByText(/eligible for cache refresh/i)).toBeInTheDocument();
  expect(api.POST).toHaveBeenCalledWith(
    '/v1/apps/{slug}/deployments/{deployment}/cache-preflight',
    {
      params: { path: { slug: 'shop', deployment } },
    }
  );

  act(() => {
    client.setQueryData(['apps', 'shop', 'cache-refresh-plan', 'acct'], {
      ...plan,
      version: 'saved-plan-2',
    });
  });
  expect(await screen.findByText(/the saved refresh plan changed/i)).toBeInTheDocument();
  expect(screen.queryByText(/eligible for cache refresh/i)).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Check again' })).toBeEnabled();
});

it('shows when a candidate is waiting for a running instance', async () => {
  api.POST.mockResolvedValue({
    deployment_id: deployment,
    plan_version: plan.version,
    host: 'shop.example.test',
    routes: [{ path: '/api/pricing', result: 'waiting', reason: 'candidate_not_running' }],
  });
  mount();
  await userEvent.click(
    await screen.findByRole('button', { name: 'Check cache before promoting' })
  );
  expect(await screen.findByText('Waiting for a ready instance')).toBeInTheDocument();
  expect(screen.getByText(/check again once it is ready/i)).toBeInTheDocument();
});

const waitingReport = {
  deployment_id: deployment,
  plan_version: plan.version,
  host: 'shop.example.test',
  routes: [{ path: '/api/pricing', result: 'waiting', reason: 'candidate_not_running' }],
};

it('starts only after an explicit click and checks the same plan once the candidate is ready', async () => {
  let finishStart!: () => void;
  let finishCheck!: () => void;
  const starting = new Promise<void>((resolve) => {
    finishStart = resolve;
  });
  const checking = new Promise((resolve) => {
    finishCheck = () =>
      resolve({
        ...waitingReport,
        routes: [{ path: '/api/pricing', result: 'eligible', http_status: 200 }],
      });
  });
  api.POST.mockResolvedValueOnce(waitingReport)
    .mockReturnValueOnce(starting)
    .mockReturnValueOnce(checking);

  mount();
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'Check cache before promoting' }));
  const start = await screen.findByRole('button', { name: 'Start candidate and check' });
  expect(screen.getByText(/can use billable compute/i)).toBeInTheDocument();
  expect(api.POST).toHaveBeenCalledTimes(1);
  await user.click(start);
  expect(await screen.findByText('Starting candidate…')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Check again' })).toBeDisabled();
  expect(api.POST).toHaveBeenNthCalledWith(
    2,
    '/v1/apps/{slug}/deployments/{deployment}/cache-preflight/start',
    {
      params: { path: { slug: 'shop', deployment } },
      headers: { 'Idempotency-Key': expect.any(String) },
      body: { plan_version: plan.version },
    }
  );
  await act(async () => finishStart());
  expect(await screen.findByText('Checking the saved GET routes…')).toBeInTheDocument();
  expect(api.POST).toHaveBeenNthCalledWith(
    3,
    '/v1/apps/{slug}/deployments/{deployment}/cache-preflight',
    {
      params: { path: { slug: 'shop', deployment }, query: { plan_version: plan.version } },
    }
  );
  await act(async () => finishCheck());
  expect(await screen.findByText(/eligible for cache refresh/i)).toBeInTheDocument();
});

it('shows the start failure and keeps the read-only check available', async () => {
  api.POST.mockResolvedValueOnce(waitingReport).mockRejectedValueOnce(
    new Error('No capacity was available for this candidate.')
  );
  mount();
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'Check cache before promoting' }));
  await user.click(await screen.findByRole('button', { name: 'Start candidate and check' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('No capacity was available');
  expect(screen.getByRole('button', { name: 'Check again' })).toBeEnabled();
  expect(api.POST).toHaveBeenCalledTimes(2);
});

it('prepares the exact checked plan only after an explicit click and shows the expiry', async () => {
  const eligible = {
    ...waitingReport,
    routes: [{ path: '/api/pricing', result: 'eligible', http_status: 200 }],
  };
  api.POST.mockResolvedValueOnce(eligible).mockResolvedValueOnce({
    ...eligible,
    prepared_until: new Date(Date.now() + 90_000).toISOString(),
  });
  mount();
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'Check cache before promoting' }));
  const prepare = await screen.findByRole('button', { name: 'Prepare cache for promotion' });
  expect(api.POST).toHaveBeenCalledTimes(1);
  await user.click(prepare);
  expect(api.POST).toHaveBeenNthCalledWith(
    2,
    '/v1/apps/{slug}/deployments/{deployment}/cache-preflight/prepare',
    {
      params: { path: { slug: 'shop', deployment } },
      headers: { 'Idempotency-Key': expect.any(String) },
      body: { plan_version: plan.version },
    }
  );
  expect(await screen.findByText('Cache prepared.')).toBeInTheDocument();
  expect(screen.getByText(/available until/i)).toBeInTheDocument();
});
