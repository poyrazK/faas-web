import { render, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isRedirect } from '@tanstack/react-router';

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  toast: vi.fn(),
  sessionExpired: false,
  renderShell: vi.fn(),
  session: null as null | { email: string },
  onboarded: true,
}));

vi.mock('@tanstack/react-router', async (original) => ({
  ...(await original<typeof import('@tanstack/react-router')>()),
  Outlet: () => null,
  useNavigate: () => mocks.navigate,
  useRouterState: ({ select }: { select: (s: unknown) => unknown }) =>
    select({
      location: {
        href: '/dashboard/apps/alpha?tab=Logs',
        pathname: '/dashboard/apps/alpha',
        search: { tab: 'Logs' },
        hash: '',
      },
    }),
}));
vi.mock('@/components/dashboard/shell', () => ({
  DashboardShell: ({ children }: { children: unknown }) => {
    mocks.renderShell();
    return children;
  },
}));
vi.mock('@/components/ui/toast', () => ({ useToast: () => ({ toast: mocks.toast }) }));
vi.mock('@/lib/auth', () => ({
  readSession: () => mocks.session,
  hasOnboarded: () => mocks.onboarded,
  hasOnboardingGitHubReturn: () => false,
  useAuth: () => ({ sessionExpired: mocks.sessionExpired }),
}));

vi.mock('@/lib/feature-flags', async (original) => {
  const actual = await original<typeof import('@/lib/feature-flags')>();
  return { ...actual, featureFlags: { ...actual.featureFlags, onboardingV2: false } };
});

const { Route } = await import('./dashboard');

beforeEach(() => {
  mocks.navigate.mockReset();
  mocks.toast.mockReset();
  mocks.renderShell.mockReset();
  mocks.sessionExpired = false;
  mocks.session = null;
  mocks.onboarded = true;
});

describe('Dashboard session', () => {
  it('returns a signed-out visitor to the page they asked for after sign-in', () => {
    const location = {
      pathname: '/dashboard/apps/alpha',
      search: {},
      href: '/dashboard/apps/alpha?tab=Logs',
    };
    let thrown: unknown;
    try {
      Route.options.beforeLoad?.({ location } as never);
    } catch (error) {
      thrown = error;
    }
    expect(isRedirect(thrown)).toBe(true);
    expect((thrown as { options: { to: string; search: unknown } }).options).toMatchObject({
      to: '/login',
      search: { next: '/dashboard/apps/alpha?tab=Logs' },
    });
  });

  it('lets a new account choose a plan and create its organization before the first deploy', () => {
    mocks.session = { email: 'ada@example.com' };
    mocks.onboarded = false;
    const open = (pathname: string, search = {}) => {
      try {
        Route.options.beforeLoad?.({ location: { pathname, search, href: pathname } } as never);
        return null;
      } catch (error) {
        return (error as { options: { to: string } }).options.to;
      }
    };
    expect(open('/dashboard/plans')).toBeNull();
    expect(open('/dashboard/settings', { section: 'organization' })).toBeNull();
    expect(open('/dashboard/settings', { section: 'members' })).toBeNull();
    expect(open('/dashboard/settings')).toBe('/onboarding');
    expect(open('/dashboard')).toBe('/onboarding');
  });

  it('sends a session that expires mid-use to sign in, keeping the current page', async () => {
    mocks.sessionExpired = true;
    const Layout = Route.options.component!;
    render(<Layout />);
    expect(mocks.renderShell).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(mocks.navigate).toHaveBeenCalledWith({
        to: '/login',
        search: { next: '/dashboard/apps/alpha?tab=Logs' },
      })
    );
    expect(mocks.toast).toHaveBeenCalledWith(
      expect.objectContaining({ title: expect.stringMatching(/session expired/i) })
    );
  });
});
