import { track } from '@vercel/analytics';
import { featureFlags } from './feature-flags';
import { onboardingKey, type OnboardingOwner } from './onboarding-draft';
import type { App, Deployment } from './api/queries';
import { track as trackProduct } from './telemetry';

type Event =
  | 'start'
  | 'path_selected'
  | 'deployment_requested'
  | 'deployment_live'
  | 'deployment_failed'
  | 'endpoint_opened'
  | 'setup_dismissed';
type Source = 'sample' | 'git' | 'existing';
const sent = new Set<string>();

/** True the first time this tab reports `key`; survives a reload, gone with the tab. */
function firstInTab(key: string): boolean {
  if (sent.has(key)) return false;
  sent.add(key);
  try {
    if (sessionStorage.getItem(key)) return false;
    sessionStorage.setItem(key, '1');
  } catch {
    /* In-memory deduplication still works without storage. */
  }
  return true;
}

/**
 * Coarse events only. Resource/account identifiers remain local deduplication keys.
 * Product analytics gets them from both onboarding pages; `onboardingV2` picks the
 * page, not whether we measure it.
 */
export function onboardingEvent(
  event: Event,
  details: { source?: Source; plan?: string; code?: string } = {},
  once?: { owner: OnboardingOwner; app?: string; deployment?: string }
) {
  if (!import.meta.env.PROD) return;
  const key = once
    ? `${onboardingKey(once.owner)}.event.${event}.${once.app ?? ''}.${once.deployment ?? ''}`
    : undefined;
  if (key && !firstInTab(key)) return;
  const props = {
    ...(details.source && ['sample', 'git', 'existing'].includes(details.source)
      ? { source: details.source }
      : {}),
    ...(details.plan && ['free', 'hobby', 'pro', 'scale', 'unknown'].includes(details.plan)
      ? { plan: details.plan }
      : {}),
  };
  trackProduct(`onboarding_${event}`, {
    ...props,
    ...(event === 'deployment_failed' && details.code ? { code: details.code } : {}),
  });
  if (!featureFlags.onboardingV2) return;
  try {
    track(`onboarding_${event}`, props);
  } catch {
    /* Analytics never blocks deployment or recovery. */
  }
}

const NEW_ACCOUNT_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * A new account's first live app, however it was deployed: onboarding, the console or
 * the CLI. Most people skip onboarding, so its own events cannot see this. Older
 * accounts are left out; their first deploy is not news.
 */
export function firstDeployLive(
  account: { id: string; created_at?: string; plan?: string },
  apps: Pick<App, 'id' | 'preview_of_slug' | 'preview_pr_number'>[],
  deployments: Pick<Deployment, 'app_id' | 'status'>[]
) {
  if (!import.meta.env.PROD) return;
  const created = Date.parse(account.created_at ?? '');
  if (!Number.isFinite(created) || Date.now() - created > NEW_ACCOUNT_MS) return;
  const own = new Set(
    apps.filter((app) => !app.preview_of_slug && app.preview_pr_number == null).map((app) => app.id)
  );
  if (!deployments.some((d) => d.status === 'live' && own.has(d.app_id))) return;
  if (!firstInTab(`gregale.first-deploy.${account.id}`)) return;
  trackProduct('first_deploy_live', account.plan ? { plan: account.plan } : {});
}
