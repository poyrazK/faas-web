import { VerifyEmailNotice } from '@/components/onboarding/verify-email-notice';
import { useEffect } from 'react';
import { organicLive } from '@/lib/organic-analytics';
import { onboardingEvent } from '@/lib/onboarding-events';
import { hasOnboardingRecovery } from '@/lib/onboarding-draft';
import { OnboardingResume } from '@/components/onboarding/onboarding-resume';
import { featureFlags } from '@/lib/feature-flags';
import { OnboardingFlow } from '@/components/onboarding/onboarding-flow';
import { FreeCliStart } from '@/components/onboarding/free-cli-start';
import { createFileRoute, redirect } from '@tanstack/react-router';
import { useSweepNavigate } from '@/components/sweep-link';
import { NewAppWizard } from '@/components/dashboard/new-app-wizard';
import { Button } from '@/components/ui/button';
import { ConfirmProvider } from '@/components/ui/confirm';
import { PixelBeams } from '@/components/landing/shaders/pixel-beams';
import { beginOnboardingGitHubConnect, markOnboarded, readSession, useAuth } from '@/lib/auth';
import { DataProvider } from '@/lib/store';
import { pageHead } from '@/lib/seo';
import { validateNewAppSearch } from '@/components/dashboard/new-app-source';

export const Route = createFileRoute('/onboarding')({
  head: () => pageHead({ title: 'Get started' }),
  validateSearch: validateNewAppSearch,
  beforeLoad: ({ location }) => {
    if (!readSession()) throw redirect({ to: '/login', search: { next: location.href } });
  },
  component: OnboardingLayout,
});

function OnboardingLayout() {
  return (
    <DataProvider>
      <OnboardingBoundary />
    </DataProvider>
  );
}

function OnboardingBoundary() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { account, user } = useAuth();
  if (featureFlags.onboardingV2)
    return (
      <OnboardingFlow
        search={search}
        onSearchChange={(next, options) => void navigate({ search: next, ...options })}
      />
    );
  if (search.recovery) return <OnboardingPage />;
  if (
    account?.id &&
    user?.email?.toLowerCase() === account.email?.toLowerCase() &&
    hasOnboardingRecovery(account.id)
  )
    return <OnboardingResume account={account.id} fallback={<OnboardingPage />} />;
  return <OnboardingPage />;
}

function OnboardingPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const sweepNavigate = useSweepNavigate();
  const { account, user } = useAuth();
  const showFreeCliStart =
    account?.plan === 'free' &&
    Boolean(user?.email) &&
    user?.email?.toLowerCase() === account.email?.toLowerCase() &&
    !Object.values(search).some(Boolean);

  const accountId = account?.id;
  const plan = account?.plan;
  const source = search.source === 'template' ? 'sample' : 'git';
  const once = (app?: string, deployment?: string) =>
    accountId ? { owner: { account: accountId, workspace: null }, app, deployment } : undefined;
  useEffect(() => {
    if (accountId)
      onboardingEvent('start', { plan }, { owner: { account: accountId, workspace: null } });
  }, [accountId, plan]);

  const finishDeployment = () => {
    markOnboarded();
  };

  const skip = () => {
    onboardingEvent('setup_dismissed', { source, plan });
    markOnboarded();
    sweepNavigate('/dashboard');
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-background text-foreground">
      <PixelBeams className="inset-0" intensity={0.32} />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(to right, rgba(251,252,251,0.28) 0%, rgba(251,252,251,0.94) 24%, rgba(251,252,251,0.94) 76%, rgba(251,252,251,0.28) 100%)',
        }}
      />

      <header className="relative flex items-center justify-between border-b border-border px-5 py-4 sm:px-8">
        <img src="/logo.png" alt="Gregale" className="h-7 w-auto" />
        <div className="flex items-center gap-3">
          <span className="hidden text-xs text-muted-foreground sm:inline">{user?.email}</span>
          <Button variant="ghost" size="sm" onClick={skip}>
            Skip for now
          </Button>
        </div>
      </header>

      <main className="relative px-5 py-10 sm:py-14">
        <div className="mx-auto mb-8 max-w-3xl empty:hidden">
          <VerifyEmailNotice />
        </div>
        {showFreeCliStart && (
          <div className="mx-auto mb-8 max-w-3xl">
            <FreeCliStart />
          </div>
        )}
        <ConfirmProvider>
          <NewAppWizard
            onboarding
            // Git leads onboarding; a starter is the one other way in, offered
            // from the Git source when the catalog has starters that deploy
            // on create.
            search={{ ...search, source: search.source === 'template' ? 'template' : 'git' }}
            onSearchChange={(next, options) => {
              // Git is preselected, so a source counts as picked once its setup is done.
              if (next.step === 'configure' && !options?.replace)
                onboardingEvent('path_selected', { source, plan }, once(source));
              void navigate({ search: next, ...options });
            }}
            onDeploymentRequested={() => onboardingEvent('deployment_requested', { source, plan })}
            onDeploymentFailed={(code, deployment) => {
              // A restored build can settle before the account loads. Its effect runs
              // again once it has, with the key that stops a duplicate.
              if (deployment && !accountId) return;
              onboardingEvent(
                'deployment_failed',
                { source, plan, code },
                deployment && once(deployment.app_id, deployment.id)
              );
            }}
            onDeploymentAccepted={finishDeployment}
            onDeploymentLive={(deployment) => {
              if (!accountId) return;
              organicLive(accountId, deployment.status);
              onboardingEvent(
                'deployment_live',
                { source, plan },
                once(deployment.app_id, deployment.id)
              );
            }}
            onAppCreated={markOnboarded}
            onConnectGitHub={beginOnboardingGitHubConnect}
          />
        </ConfirmProvider>
      </main>
    </div>
  );
}
