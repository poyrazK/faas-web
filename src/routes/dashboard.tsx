import { MetricInspectorProvider } from '@/components/dashboard/metric-inspector';
import '@/components/dashboard/microinteractions.css';
import { validateMetricDetailSearch } from '@/components/dashboard/metric-detail-search';
import { featureFlags } from '@/lib/feature-flags';
import { useEffect } from 'react';
import {
  createFileRoute,
  Outlet,
  redirect,
  retainSearchParams,
  useNavigate,
  useRouterState,
} from '@tanstack/react-router';
import { validateProjectSearch } from '@/lib/project-scope';
import { retainEnvironment, validateEnvironmentSearch } from '@/lib/environment-scope';
import { DataProvider } from '@/lib/store';
import { DashboardShell } from '@/components/dashboard/shell';
import { useToast } from '@/components/ui/toast';
import { hasOnboarded, hasOnboardingGitHubReturn, readSession, useAuth } from '@/lib/auth';
import { validateSettingsSearch } from '@/components/dashboard/settings-search';
import { validateNewAppSearch } from '@/components/dashboard/new-app-source';

export const Route = createFileRoute('/dashboard')({
  validateSearch: (search: Record<string, unknown>) => ({
    ...validateMetricDetailSearch(search),
    ...validateProjectSearch(search),
    ...validateEnvironmentSearch(search),
  }),
  // The chosen project and environment ride along as you move between pages,
  // the way Supabase keeps you inside a project until you leave it. Links
  // that leave (Overview, Projects, account pages) clear the project
  // explicitly, which drops the environment too; switching project drops it.
  search: { middlewares: [retainSearchParams(['project']), retainEnvironment] },
  // Guards run before the route loads, so a signed-out visitor never sees a
  // flash of the shell. Session lives in localStorage, so this stays sync.
  beforeLoad: ({ location }) => {
    if (!readSession()) throw redirect({ to: '/login', search: { next: location.href } });
    // GitHub's callback is fixed to /dashboard/account. Let only that route
    // and its Settings destination through during onboarding, then Integrations consumes the marker
    // and sends the customer back to their first deployment.
    const returningFromOnboardingGitHub =
      (location.pathname === '/dashboard/account' ||
        (location.pathname === '/dashboard/settings' &&
          validateSettingsSearch(location.search).section === 'integrations')) &&
      hasOnboardingGitHubReturn();
    // A saved receipt must still open its app when the new entry flag is rolled back.
    // The API continues to authorize the slug; this exception only skips setup presentation.
    const inspectingApp = /^\/dashboard\/apps\/(?!new(?:\/|$))[^/]+(?:\/.*)?$/.test(
      location.pathname
    );
    // "Choose Pro" on the pricing page sends a new account here before its first deploy.
    // A team creates its organization first, in Settings.
    const choosingPlan =
      location.pathname === '/dashboard/plans' ||
      (location.pathname === '/dashboard/settings' &&
        ['organization', 'members'].includes(
          validateSettingsSearch(location.search).section ?? ''
        ));
    if (
      !featureFlags.onboardingV2 &&
      !hasOnboarded() &&
      !choosingPlan &&
      !returningFromOnboardingGitHub &&
      !inspectingApp
    ) {
      throw redirect({
        to: '/onboarding',
        search:
          location.pathname === '/dashboard/apps/new' ? validateNewAppSearch(location.search) : {},
      });
    }
  },
  component: DashboardLayout,
});

function DashboardLayout() {
  const { sessionExpired } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const href = useRouterState({ select: (state) => state.location.href });
  // A 401 mid-use clears the session, but the guard above only runs on the
  // next navigation. Until then every panel would show an error it cannot
  // explain, so leave for sign-in now and come back to this page after.
  useEffect(() => {
    if (!sessionExpired) return;
    toast({ kind: 'info', title: 'Session expired', description: 'Sign in again to continue.' });
    void navigate({ to: '/login', search: { next: href } });
    // Leave once per expiry; `href` changing under it must not navigate again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionExpired]);
  // Do not mount the account queries while redirecting an expired session.
  if (sessionExpired) return null;
  return (
    <DataProvider>
      <DashboardShell>
        <MetricInspectorProvider>
          <Outlet />
        </MetricInspectorProvider>
      </DashboardShell>
    </DataProvider>
  );
}
