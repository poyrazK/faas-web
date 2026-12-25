import { useApps, useLatestAppDeployments, type App } from '@/lib/api/queries';

const CHECK_EVERY_MS = 10_000;

/** No app is serving yet: there are none, or none has a live deployment. */
function awaitsFirstLive(apps: App[] | undefined): boolean {
  return Boolean(apps?.every((app) => app.deployment_availability === 'no_live_deployment'));
}

/**
 * Keeps the Overview current until an account's first app is live, so a deploy
 * from the terminal shows up, and turns live, without a reload. Lives with the
 * page rather than the first-run card, which goes away once the app exists.
 * Quiet while the tab is hidden.
 *
 * `noApps` is what the last good read said, so one failed check in between
 * does not take the instructions away.
 */
export function useFirstAppWatch(): { noApps: boolean } {
  const apps = useApps({
    refetchInterval: (query) => (awaitsFirstLive(query.state.data) ? CHECK_EVERY_MS : false),
  });
  const latest = useLatestAppDeployments();
  // An app can read as live before the deployment list has heard of it.
  const behind = Boolean(apps.data?.length) && latest.data?.items.length === 0;
  useLatestAppDeployments(awaitsFirstLive(apps.data) || behind ? CHECK_EVERY_MS : undefined);
  return { noApps: apps.data?.length === 0 };
}
