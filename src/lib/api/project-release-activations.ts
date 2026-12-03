import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { api, unwrap } from './client';
import { projectKeys, validEnvironment } from './projects';
import { retryPolicy } from './queries';
import type { components } from './schema';
import { useWorkspaceTarget, workspaceHeaderOverride } from './workspace-apps';

export type ProjectReleaseActivationDiff = components['schemas']['ProjectReleaseActivationDiff'];
export type ProjectReleaseActivation = components['schemas']['ProjectReleaseActivation'];
export type LiveProjectReleaseChangeKind = Exclude<
  components['schemas']['ProjectReleaseChangeKind'],
  'activation'
>;

export function isLiveProjectReleaseChangeKind(
  value: unknown
): value is LiveProjectReleaseChangeKind {
  return (
    value === 'config' ||
    value === 'flag' ||
    value === 'gateway' ||
    value === 'sealed' ||
    value === 'workload_config'
  );
}

export type PinnedProjectReleaseReview = {
  activation: string;
  through: string;
  kind?: LiveProjectReleaseChangeKind;
  org: string | null;
};

export type ProjectActivationScope = {
  accountId: string;
  slug: string;
  environment: string;
  org?: string | null;
};

export function useProjectReleaseActivations({
  accountId,
  slug,
  environment,
  org: selectedOrg,
}: ProjectActivationScope) {
  const workspace = useWorkspaceTarget(accountId);
  const org = selectedOrg === undefined ? workspace.org : selectedOrg;
  const ready = selectedOrg !== undefined || workspace.ready;
  return useInfiniteQuery({
    queryKey: [...projectKeys.detail(accountId, slug), 'release-activations', org, environment],
    enabled: ready && Boolean(accountId && slug) && validEnvironment(environment),
    initialPageParam: '',
    queryFn: ({ signal, pageParam }) => {
      const query = { limit: 20, before: pageParam || undefined };
      const options = { signal, ...workspaceHeaderOverride(selectedOrg) };
      return org
        ? unwrap(
            api.GET(
              '/v1/orgs/{organization}/projects/{slug}/environments/{environment}/release-sets/activations',
              {
                params: { path: { organization: org, slug, environment }, query },
                ...options,
              }
            )
          )
        : unwrap(
            api.GET('/v1/projects/{slug}/environments/{environment}/release-sets/activations', {
              params: { path: { slug, environment }, query },
              ...options,
            })
          );
    },
    getNextPageParam: (page) => page.next_before || undefined,
    retry: retryPolicy,
    staleTime: 30_000,
  });
}

type ProjectActivationDiffOptions = {
  against?: string;
  before?: string;
  review?: 'impact' | 'timeline';
  flagBefore?: number;
  gatewayBefore?: string;
  configBefore?: number;
  sealedBefore?: string;
  changeKind?: components['schemas']['ProjectReleaseChangeKind'];
  changeBefore?: string;
  sinceActivation?: boolean;
  changeThrough?: string;
  changeWindowRevision?: number;
};

export function useProjectReleaseActivationDiff(
  { accountId, slug, environment, org: selectedOrg }: ProjectActivationScope,
  activation: string,
  {
    against,
    before,
    review,
    flagBefore,
    gatewayBefore,
    configBefore,
    sealedBefore,
    changeKind,
    changeBefore,
    sinceActivation,
    changeThrough,
    changeWindowRevision,
  }: ProjectActivationDiffOptions = {}
) {
  const workspace = useWorkspaceTarget(accountId);
  const org = selectedOrg === undefined ? workspace.org : selectedOrg;
  const ready = selectedOrg !== undefined || workspace.ready;
  const changeTimeline =
    review === 'timeline' &&
    !before &&
    !flagBefore &&
    !gatewayBefore &&
    !configBefore &&
    !sealedBefore;
  return useQuery({
    queryKey: [
      ...projectKeys.detail(accountId, slug),
      'release-activations',
      org,
      environment,
      activation,
      against ?? '',
      before ?? '',
      review ?? '',
      flagBefore ?? 0,
      gatewayBefore ?? '',
      configBefore ?? 0,
      sealedBefore ?? '',
      changeKind ?? '',
      changeBefore ?? '',
      ...(sinceActivation
        ? ['since-activation', changeThrough ?? '', changeWindowRevision ?? 0]
        : []),
    ],
    enabled: ready && Boolean(accountId && slug && activation) && validEnvironment(environment),
    queryFn: ({ signal }) => {
      const options = { signal, ...workspaceHeaderOverride(selectedOrg) };
      const query =
        against || review || sinceActivation
          ? {
              ...(against && { against_activation: against, intervening_before: before }),
              ...(review === 'impact' && { impact: true }),
              ...(review === 'timeline' && !sinceActivation && { impact_timeline: true }),
              ...(flagBefore && { flag_before: flagBefore }),
              ...(gatewayBefore && { gateway_before: gatewayBefore }),
              ...(configBefore && { config_before: configBefore }),
              ...(sealedBefore && { sealed_before: sealedBefore }),
              ...((changeTimeline || sinceActivation) && {
                change_timeline: true,
                change_kind: changeKind,
                change_before: changeBefore,
              }),
              ...(sinceActivation && { since_activation: true, change_through: changeThrough }),
            }
          : undefined;
      return org
        ? unwrap(
            api.GET(
              '/v1/orgs/{organization}/projects/{slug}/environments/{environment}/release-sets/activations/{activation}',
              {
                params: { path: { organization: org, slug, environment, activation }, query },
                ...options,
              }
            )
          )
        : unwrap(
            api.GET(
              '/v1/projects/{slug}/environments/{environment}/release-sets/activations/{activation}',
              {
                params: { path: { slug, environment, activation }, query },
                ...options,
              }
            )
          );
    },
    retry: retryPolicy,
    staleTime: sinceActivation ? 'static' : 30_000,
  });
}
