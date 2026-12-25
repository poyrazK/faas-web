import { useEffect, useState } from 'react';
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

  // The two lists are read separately, so the deployments on hand can predate
  // the live app. Once it is seen live, keep reading them until a read that
  // started after that succeeds.
  const [waited, setWaited] = useState(false);
  const [liveSeenAt, setLiveSeenAt] = useState(0);
  if (waiting && !waited) setWaited(true);
  if (waited && apps.data && !waiting) {
    setWaited(false);
    setLiveSeenAt(apps.dataUpdatedAt);
  }
  useLatestAppDeployments((readAt) =>
    waiting || (liveSeenAt > 0 && readAt <= liveSeenAt) ? CHECK_EVERY_MS : false
  );
  useEffect(() => {
    // Replaces a read already under way, which may have started too early.
    if (liveSeenAt) void queryClient.invalidateQueries({ queryKey: keys.latestDeploymentsByApp });
  }, [liveSeenAt, queryClient]);

  return { noApps: apps.data?.length === 0 };
}
