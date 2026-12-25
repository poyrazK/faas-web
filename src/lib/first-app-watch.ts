import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { keys, useApps, useLatestAppDeployments, type App } from '@/lib/api/queries';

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
  const queryClient = useQueryClient();
  const apps = useApps({
    refetchInterval: (query) => (awaitsFirstLive(query.state.data) ? CHECK_EVERY_MS : false),
  });
  const waiting = awaitsFirstLive(apps.data);
  useLatestAppDeployments(waiting ? CHECK_EVERY_MS : undefined);

  // The two lists are read separately, so the deployments on hand can predate
  // the live app. Read them once more, starting after the app was seen live.
  const waited = useRef(false);
  useEffect(() => {
    if (waiting) waited.current = true;
    else if (waited.current) {
      waited.current = false;
      void queryClient.invalidateQueries({ queryKey: keys.latestDeploymentsByApp });
    }
  }, [waiting, queryClient]);

  return { noApps: apps.data?.length === 0 };
}
