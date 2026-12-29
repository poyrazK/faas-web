import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router';
import { beforeEach, expect, it, vi } from 'vitest';
import type { ComponentProps } from 'react';
import type { NewAppWizard } from '@/components/dashboard/new-app-wizard';
import { useConfirm } from '@/components/ui/confirm';
import { Route as OnboardingRoute } from './onboarding';

type NewAppWizardProps = ComponentProps<typeof NewAppWizard>;

const auth = vi.hoisted(() => ({
  account: {
    id: 'free-account',
    email: 'test@example.com',
    plan: 'free',
    email_verified: false,
  } as { id: string; email: string; plan: string; email_verified: boolean } | null,
  user: { email: 'test@example.com' },
}));
vi.mock('@/lib/auth', () => ({
  useAuth: () => auth,
  readSession: () => ({ email: 'test@example.com' }),
  markOnboarded: vi.fn(),
  beginOnboardingGitHubConnect: vi.fn(),
}));
vi.mock('@/lib/store', () => ({
  DataProvider: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('@/components/sweep-link', () => ({ useSweepNavigate: () => vi.fn() }));
vi.mock('@/components/landing/shaders/pixel-beams', () => ({ PixelBeams: () => null }));
const events = vi.hoisted(() => ({ onboardingEvent: vi.fn() }));
vi.mock('@/lib/onboarding-events', () => events);
const wizard = vi.hoisted(() => ({ props: undefined as NewAppWizardProps | undefined }));
vi.mock('@/components/dashboard/new-app-wizard', () => ({
  NewAppWizard: function RecoveryConfirmation(props: NewAppWizardProps) {
    wizard.props = props;
    const confirm = useConfirm();
    return (
      <button
        onClick={() =>
          void confirm({ title: 'Retry this failed deployment?', confirmLabel: 'Retry deployment' })
        }
      >
        Retry original deployment
      </button>
    );
  },
}));

beforeEach(() => events.onboardingEvent.mockClear());

async function openOnboarding(path = '/onboarding') {
  const root = createRootRoute({ component: Outlet });
  const onboarding = createRoute({
    getParentRoute: () => root,
    path: '/onboarding',
    component: OnboardingRoute.options.component,
    validateSearch: OnboardingRoute.options.validateSearch,
  });
  const router = createRouter({
    routeTree: root.addChildren([onboarding]),
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  await router.load();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}

it('offers the CLI quickstart immediately for a new Free account', async () => {
  await openOnboarding();
  expect(
    await screen.findByRole('heading', { name: 'Deploy your first app from your terminal' })
  ).toBeVisible();
  expect(screen.getByText('Verify email')).toBeVisible();
  expect(screen.getByText('gregale start')).toBeVisible();
  expect(screen.getByRole('link', { name: 'Quickstart' })).toHaveAttribute(
    'href',
    '/docs/quickstart'
  );
  expect(screen.getByRole('link', { name: 'What fits on Free' })).toHaveAttribute(
    'href',
    '/docs/plans'
  );
  // Start deploys whatever is in the folder; the card names no one starter.
  expect(screen.queryByText(/Private Node/)).not.toBeInTheDocument();
});

it('keeps an explicit repository entry focused on that setup', async () => {
  await openOnboarding('/onboarding?source=git&repo=example%2Fapp');
  expect(await screen.findByRole('button', { name: 'Retry original deployment' })).toBeVisible();
  expect(screen.queryByRole('link', { name: 'Quickstart' })).not.toBeInTheDocument();
});

it('provides real recovery confirmation dialogs outside the dashboard shell', async () => {
  await openOnboarding();
  await userEvent.click(await screen.findByRole('button', { name: 'Retry original deployment' }));
  expect(screen.getByRole('dialog')).toHaveTextContent('Retry this failed deployment?');
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Retry deployment' })).toBeVisible()
  );
});

const owner = { account: 'free-account', workspace: null };

it('measures the page people get: start, then skip', async () => {
  await openOnboarding();
  await userEvent.click(await screen.findByRole('button', { name: 'Skip for now' }));
  expect(events.onboardingEvent.mock.calls).toEqual([
    ['start', { plan: 'free' }, { owner }],
    ['setup_dismissed', { source: 'git', plan: 'free' }],
  ]);
});

it('measures a starter from picked to failed and live', async () => {
  await openOnboarding('/onboarding?source=template');
  await screen.findByRole('button', { name: 'Skip for now' });
  events.onboardingEvent.mockClear();
  const deployment = { id: 'd1', app_id: 'app-1', status: 'live' } as Parameters<
    NonNullable<NewAppWizardProps['onDeploymentLive']>
  >[0];
  const details = { source: 'sample', plan: 'free' };

  wizard.props?.onDeploymentRequested?.();
  wizard.props?.onDeploymentFailed?.('quota_exceeded');
  wizard.props?.onDeploymentFailed?.('build_failed', deployment);
  wizard.props?.onDeploymentLive?.(deployment);
  // Filling the URL in with replace is the page settling, not a choice.
  wizard.props?.onSearchChange?.({ source: 'template', step: 'configure' }, { replace: true });
  wizard.props?.onSearchChange?.({ source: 'template', step: 'configure' });

  const attempt = { owner, app: 'app-1', deployment: 'd1' };
  expect(events.onboardingEvent.mock.calls).toEqual([
    ['deployment_requested', details],
    ['deployment_failed', { ...details, code: 'quota_exceeded' }, undefined],
    ['deployment_failed', { ...details, code: 'build_failed' }, attempt],
    ['deployment_live', details, attempt],
    ['path_selected', details, { owner, app: 'sample', deployment: undefined }],
  ]);
});

it('waits for the account before reporting a restored deployment', async () => {
  const account = auth.account;
  auth.account = null;
  try {
    await openOnboarding();
    await screen.findByRole('button', { name: 'Skip for now' });
    const deployment = { id: 'd1', app_id: 'app-1', status: 'failed' } as Parameters<
      NonNullable<NewAppWizardProps['onDeploymentLive']>
    >[0];
    wizard.props?.onDeploymentLive?.(deployment);
    wizard.props?.onDeploymentFailed?.('build_failed', deployment);
    expect(events.onboardingEvent).not.toHaveBeenCalled();
  } finally {
    auth.account = account;
  }
});
