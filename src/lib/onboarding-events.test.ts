import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({
  track: vi.fn(),
  product: vi.fn(),
  active: true,
  flags: { onboardingV2: true },
}));
vi.mock('@vercel/analytics', () => ({ track: mocks.track }));
vi.mock('./telemetry', () => ({
  track: mocks.product,
  telemetryActive: () => mocks.active,
}));
vi.mock('./feature-flags', () => ({ featureFlags: mocks.flags }));
beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  mocks.active = true;
  mocks.flags.onboardingV2 = true;
  vi.stubEnv('PROD', true);
});
it('sends only approved coarse fields and keeps account, repo and endpoint identifiers local', async () => {
  const { onboardingEvent } = await import('./onboarding-events');
  onboardingEvent(
    'deployment_live',
    { source: 'sample', plan: 'free' },
    {
      owner: { account: 'private-account', workspace: 'private-company' },
      app: 'private-app',
      deployment: 'private-id',
    }
  );
  expect(mocks.track).toHaveBeenCalledExactlyOnceWith('onboarding_deployment_live', {
    source: 'sample',
    plan: 'free',
  });
});
it('deduplicates a completion across remounts and reloads for the same actor/app/attempt', async () => {
  const receipt = {
    owner: { account: 'actor', workspace: null },
    app: 'hello-test',
    deployment: 'a'.repeat(32),
  };
  const { onboardingEvent } = await import('./onboarding-events');
  onboardingEvent('deployment_live', {}, receipt);
  onboardingEvent('deployment_live', {}, receipt);
  vi.resetModules();
  (await import('./onboarding-events')).onboardingEvent('deployment_live', {}, receipt);
  expect(mocks.track).toHaveBeenCalledOnce();
});
it('measures the original onboarding page too: the flag only gates the Vercel copy', async () => {
  mocks.flags.onboardingV2 = false;
  (await import('./onboarding-events')).onboardingEvent('start', { plan: 'free' });
  expect(mocks.product).toHaveBeenCalledExactlyOnceWith('onboarding_start', { plan: 'free' });
  expect(mocks.track).not.toHaveBeenCalled();
});
it('leaves nothing behind once the tab is closed', async () => {
  const { onboardingEvent } = await import('./onboarding-events');
  onboardingEvent('start', {}, { owner: { account: 'actor', workspace: null } });
  expect(localStorage).toHaveLength(0);
});
it('stores nothing for a visitor who opted out', async () => {
  mocks.active = false;
  const { onboardingEvent, firstDeployLive } = await import('./onboarding-events');
  onboardingEvent('start', {}, { owner: { account: 'actor', workspace: null } });
  const now = new Date().toISOString();
  firstDeployLive(
    { id: 'actor', created_at: now },
    [{ id: 'app-1' }],
    [{ app_id: 'app-1', status: 'live', created_at: now }]
  );
  expect(sessionStorage).toHaveLength(0);
  expect(localStorage).toHaveLength(0);
});
it('says why a deployment failed, to product analytics only', async () => {
  const { onboardingEvent } = await import('./onboarding-events');
  onboardingEvent('deployment_failed', { source: 'git', code: 'source_invalid' });
  expect(mocks.product).toHaveBeenCalledExactlyOnceWith('onboarding_deployment_failed', {
    source: 'git',
    code: 'source_invalid',
  });
  expect(mocks.track).toHaveBeenCalledExactlyOnceWith('onboarding_deployment_failed', {
    source: 'git',
  });
});

describe('firstDeployLive', () => {
  const account = { id: 'a1', plan: 'free', created_at: new Date().toISOString() };
  const app = { id: 'app-1' };
  const live = { app_id: 'app-1', status: 'live' as const, created_at: account.created_at };

  it('reports a new account once, however it deployed', async () => {
    const { firstDeployLive } = await import('./onboarding-events');
    firstDeployLive(account, [app], [{ ...live, status: 'building' }]);
    expect(mocks.product).not.toHaveBeenCalled();
    firstDeployLive(account, [app], [live]);
    firstDeployLive(account, [app], [live]);
    expect(mocks.product).toHaveBeenCalledExactlyOnceWith('first_deploy_live', { plan: 'free' });
  });

  it('does not credit a new account with the last person’s cached app', async () => {
    const { firstDeployLive } = await import('./onboarding-events');
    const before = new Date(Date.parse(account.created_at) - 60_000).toISOString();
    firstDeployLive(account, [app], [{ ...live, created_at: before }]);
    expect(mocks.product).not.toHaveBeenCalled();
    firstDeployLive(account, [app], [live]);
    expect(mocks.product).toHaveBeenCalledOnce();
  });

  it('ignores older accounts, unknown ages and preview apps', async () => {
    const { firstDeployLive } = await import('./onboarding-events');
    firstDeployLive({ ...account, created_at: '2020-01-01T00:00:00Z' }, [app], [live]);
    firstDeployLive({ ...account, created_at: undefined }, [app], [live]);
    firstDeployLive(account, [{ ...app, preview_of_slug: 'main-app' }], [live]);
    expect(mocks.product).not.toHaveBeenCalled();
  });
});
it('does not let analytics failure affect deployment', async () => {
  mocks.track.mockImplementationOnce(() => {
    throw new Error('unavailable');
  });
  const { onboardingEvent } = await import('./onboarding-events');
  expect(() => onboardingEvent('deployment_requested', { source: 'git' })).not.toThrow();
});

afterEach(() => vi.unstubAllEnvs());
