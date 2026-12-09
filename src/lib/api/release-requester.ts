import { useQuery } from '@tanstack/react-query';
import { api, unwrap } from './client';
import { activityResourceId, scopedActivity, useActivityWorkspace } from './resource-activity';

const REQUEST_PAGE_LIMIT = 4;

export async function readReleaseRequest(
  orgSlug: string,
  appId: string,
  deploymentId: string,
  signal?: AbortSignal
) {
  if (!activityResourceId(appId) || !activityResourceId(deploymentId)) return null;
  const seen = new Set<string>();
  let before: string | undefined;
  for (let pageNumber = 0; pageNumber < REQUEST_PAGE_LIMIT; pageNumber++) {
    const page = await unwrap(
      api.GET('/v1/orgs/{slug}/activity', {
        params: {
          path: { slug: orgSlug },
          query: { app_id: appId, kind_prefix: 'deploy.requested', limit: 50, before },
        },
        signal,
      })
    );
    const event = scopedActivity([page], appId, deploymentId).find(
      (row) => row.kind === 'deploy.requested'
    );
    if (event) return event;
    if (!page.next_before || seen.has(page.next_before)) return null;
    before = page.next_before;
    seen.add(before);
  }
  return null;
}

export function useReleaseRequester(
  accountId: string | undefined,
  appId: string,
  deploymentId: string,
  createdAt?: string
) {
  const valid = Boolean(activityResourceId(appId) && activityResourceId(deploymentId));
  const workspace = useActivityWorkspace(accountId, valid ? appId : '');
  const orgSlug = workspace.data?.slug;
  const enabled = Boolean(accountId && orgSlug && valid);
  const request = useQuery({
    queryKey: ['release-requester', accountId, orgSlug, appId, deploymentId],
    queryFn: ({ signal }) => readReleaseRequest(orgSlug!, appId, deploymentId, signal),
    enabled,
    retry: false,
    staleTime: 60_000,
    // The projection may arrive just after the deployment. Stop polling once found
    // or once we have had a short chance to see it on a newly created release.
    refetchInterval: ({ state }) =>
      !state.error &&
      state.data === null &&
      Math.abs(Date.now() - Date.parse(createdAt ?? '')) < 60_000 &&
      state.dataUpdateCount < 3
        ? 5_000
        : false,
  });
  return {
    event: request.data ?? null,
    pending: Boolean(accountId && valid && (workspace.isPending || (enabled && request.isPending))),
  };
}

export function requesterLabel(actor: { type: string; label: string }): string | null {
  const label = actor.label.trim();
  if (!label || /^unknown\b/i.test(label)) return null;
  switch (actor.type) {
    case 'user':
    case 'operator':
      return label;
    case 'api_key':
      return label === 'API key' ? label : `API key · ${label}`;
    case 'github':
      // The current producer also labels GitHub App pushes “GitHub Actions”.
      return 'GitHub';
    case 'system':
      return label;
    default:
      return null;
  }
}
