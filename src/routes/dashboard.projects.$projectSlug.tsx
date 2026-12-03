import { useEffect } from 'react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useEnvironmentScope } from '@/lib/environment-scope';
import { ArrowUpRight } from 'iconoir-react';
import { useAuth } from '@/lib/auth';
import { useData } from '@/lib/store';
import { useProject } from '@/lib/api/projects';
import {
  isLiveProjectReleaseChangeKind,
  type PinnedProjectReleaseReview,
} from '@/lib/api/project-release-activations';
import { canonicalApprovalId } from '@/lib/api/environment-readiness';
import { Button } from '@/components/ui/button';
import { ErrorState, LoadingState } from '@/components/dashboard/primitives';
import { TabNav, tabClassName } from '@/components/dashboard/tabs';
import {
  ProjectApps,
  ProjectEnvironmentCards,
} from '@/components/dashboard/projects/project-overview';
import { projectSummary } from '@/components/dashboard/projects/project-words';
import { ProjectStatus } from '@/components/dashboard/projects/project-status';
import { isPaidPlan } from '@/lib/plan';
import { ProjectEnvironments } from '@/components/dashboard/projects/environment-selector';
import {
  validApprovalId,
  type ReadinessSearch,
} from '@/components/dashboard/projects/environment-readiness';
import { ProjectPreviews } from '@/components/dashboard/projects/preview-workload-set';
import { ProjectSourceSettings } from '@/components/dashboard/projects/project-source-settings';
import { ProjectDangerZone } from '@/components/dashboard/projects/project-danger-zone';
import { ProjectReleaseHistory } from '@/components/dashboard/projects/project-release-history';
import { isDeploymentId } from '@/components/dashboard/release-page/panels';
import { Route as ProjectsRoute } from './dashboard.projects';

/**
 * Project tabs cover the workloads, environment configuration, release
 * history, pull-request previews, and settings. A link from before the tabs
 * existed carries only the selection it was about, so the tab is read from
 * that: an environment or a promotion means Environments, a preview means
 * PR previews.
 */
const TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'environments', label: 'Environments' },
  { key: 'releases', label: 'Release history' },
  { key: 'previews', label: 'PR previews' },
  { key: 'settings', label: 'Settings' },
] as const;
type ProjectTab = (typeof TABS)[number]['key'];
const isTab = (value: unknown): value is ProjectTab => TABS.some((tab) => tab.key === value);

type ProjectReviewSearch = {
  projectReviewActivation?: string;
  projectReviewThrough?: string;
  projectReviewKind?: string;
  projectReviewWorkspace?: string;
};

function readPinnedReview({
  projectReviewActivation: activation,
  projectReviewThrough: through,
  projectReviewKind: kind,
  projectReviewWorkspace: workspace,
}: ProjectReviewSearch): PinnedProjectReleaseReview | null | undefined {
  if ([activation, through, kind, workspace].every((value) => value === undefined)) {
    return undefined;
  }
  if (
    !isDeploymentId(activation) ||
    !through ||
    (kind !== undefined && !isLiveProjectReleaseChangeKind(kind))
  ) {
    return null;
  }
  // Retain sub-millisecond precision when normalizing the API's UTC timestamp.
  const timestamp = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,9}))?Z$/.exec(through);
  const time = Date.parse(through);
  if (
    !timestamp ||
    !Number.isFinite(time) ||
    new Date(time).toISOString().slice(0, 19) !== timestamp[1]
  ) {
    return null;
  }
  const org = /^org:([a-z0-9][a-z0-9-]{1,30}[a-z0-9])$/.exec(workspace ?? '')?.[1];
  if (workspace !== 'personal' && !org) return null;
  const fraction = timestamp[2]?.replace(/0+$/, '');
  return {
    activation,
    through: `${timestamp[1]}${fraction ? `.${fraction}` : ''}Z`,
    kind,
    org: org ?? null,
  };
}

export const Route = createFileRoute('/dashboard/projects/$projectSlug')({
  component: ProjectPage,
  validateSearch: (
    search: Record<string, unknown>
  ): ReadinessSearch &
    ProjectReviewSearch & {
      tab?: ProjectTab;
      environment?: string;
      compare?: string;
      projectActivation?: string;
      projectAgainstActivation?: string;
      projectInterveningBefore?: string;
      preview?: string;
      queueWorkload?: string;
    } => {
    const selection = (value: unknown) =>
      value === undefined ? undefined : typeof value === 'string' ? value : '__invalid__';
    const projectActivation = isDeploymentId(search.projectActivation)
      ? search.projectActivation
      : undefined;
    const projectAgainstActivation =
      projectActivation && isDeploymentId(search.projectAgainstActivation)
        ? search.projectAgainstActivation
        : undefined;
    return {
      tab: isTab(search.tab) && search.tab !== 'overview' ? search.tab : undefined,
      environment: selection(search.environment),
      compare: selection(search.compare),
      projectActivation,
      projectAgainstActivation,
      projectReviewActivation: selection(search.projectReviewActivation),
      projectReviewThrough: selection(search.projectReviewThrough),
      projectReviewKind: selection(search.projectReviewKind),
      projectReviewWorkspace: selection(search.projectReviewWorkspace),
      projectInterveningBefore:
        projectAgainstActivation &&
        typeof search.projectInterveningBefore === 'string' &&
        search.projectInterveningBefore.length <= 4096
          ? search.projectInterveningBefore
          : undefined,
      preview: selection(search.preview),
      queueWorkload: selection(search.queueWorkload),
      promotion:
        typeof search.promotion === 'string' && /^[a-zA-Z0-9-]{1,128}$/.test(search.promotion)
          ? search.promotion
          : undefined,
      approval:
        typeof search.approval === 'string' && validApprovalId(search.approval)
          ? canonicalApprovalId(search.approval)
          : undefined,
      promotionBefore:
        typeof search.promotionBefore === 'string' && search.promotionBefore.length <= 4096
          ? search.promotionBefore
          : undefined,
      promotionStatus: ['running', 'succeeded', 'failed'].includes(search.promotionStatus as string)
        ? (search.promotionStatus as ReadinessSearch['promotionStatus'])
        : undefined,
    };
  },
});
function ProjectPage() {
  const { projectSlug } = Route.useParams();
  const { account } = useAuth();
  const { workflows, deployments } = useData();
  const { q } = ProjectsRoute.useSearch();
  const search = Route.useSearch();
  const { compare, preview, queueWorkload } = search;
  const navigate = Route.useNavigate();
  // The environment is the top bar's (`?env=`). A link from before that
  // carried `?environment=`: move it to `?env=` once, replacing the entry.
  const environment = useEnvironmentScope().environment;
  const legacy = search.environment;
  const pinnedReview = readPinnedReview(search);
  const tab: ProjectTab =
    search.tab ??
    (search.projectActivation || pinnedReview !== undefined
      ? 'releases'
      : legacy || compare || search.promotion || search.approval
        ? 'environments'
        : preview
          ? 'previews'
          : 'overview');
  const review = tab === 'releases' ? pinnedReview : undefined;
  const query = useProject(account?.id ?? '', projectSlug, review?.org);
  useEffect(() => {
    if (legacy === undefined) return;
    void navigate({
      replace: true,
      resetScroll: false,
      search: (current) =>
        ({
          ...current,
          environment: undefined,
          env: legacy === 'production' || legacy === '__invalid__' ? undefined : legacy,
          tab: 'environments',
        }) as never,
    });
  }, [legacy, navigate]);
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (!account || query.isPending) return <LoadingState message="Loading project…" />;
  const project = query.data;
  if (!project || project.slug !== projectSlug)
    return (
      <ErrorState
        error={new Error('The project response does not match this selection.')}
        onRetry={() => void query.refetch()}
      />
    );
  const apps = new Map(workflows.map((app) => [app.id, app]));
  const summary = projectSummary({ project, apps, deployments: deployments ?? [] });
  const repo = project.repo_full_name;
  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-4">
        <Link
          to="/dashboard/projects"
          search={{ q }}
          className="w-fit text-sm text-muted-foreground hover:text-foreground"
        >
          All projects
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-1.5">
            <h1 className="text-[28px] leading-[34px] font-semibold tracking-[-0.02em] [overflow-wrap:anywhere]">
              {project.slug}
            </h1>
            {/* The answer: what this is, where it deploys from, and whether
                anything needs a look. Built only from what the API returned. */}
            <p className="max-w-2xl text-[15px] text-muted-foreground">
              <span className="text-foreground">{summary.what}</span> {summary.source}{' '}
              {summary.problems.length > 0 ? (
                <>
                  {/* Red for what failed, amber for what is only under way. */}
                  {summary.problems.map((problem, index) => (
                    <span
                      key={problem.text}
                      className={
                        problem.tone === 'critical' ? 'text-status-critical' : 'text-status-warning'
                      }
                    >
                      {index > 0 && '; '}
                      {problem.text}
                    </span>
                  ))}
                  <span className="text-status-warning">
                    {summary.extra > 0 && `; ${summary.extra} more`}.
                  </span>
                </>
              ) : (
                summary.good && <span className="text-brand">{summary.good}</span>
              )}
            </p>
          </div>
          {repo ? (
            <Button asChild size="sm" variant="outline" className="gap-1.5">
              <a href={`https://github.com/${repo}`} target="_blank" rel="noopener noreferrer">
                Open {repo}
                <ArrowUpRight aria-hidden className="h-3.5 w-3.5" />
              </a>
            </Button>
          ) : (
            tab !== 'settings' && (
              <Button asChild size="sm">
                <Link
                  to="/dashboard/projects/$projectSlug"
                  params={{ projectSlug }}
                  search={(current) => ({ ...current, tab: 'settings' as const })}
                >
                  Connect a repository
                </Link>
              </Button>
            )
          )}
        </div>
        <TabNav label="Project sections">
          {TABS.map((item) => (
            <Link
              key={item.key}
              to="/dashboard/projects/$projectSlug"
              params={{ projectSlug }}
              // Overview is the project's front page: going back to it drops
              // the selections the other tabs keep in the URL.
              search={
                item.key === 'overview' ? { q } : (current) => ({ ...current, tab: item.key })
              }
              resetScroll={false}
              aria-current={tab === item.key ? 'page' : undefined}
              className={tabClassName(tab === item.key)}
            >
              {item.label}
            </Link>
          ))}
        </TabNav>
      </header>

      {tab === 'overview' && (
        <div className="flex flex-col gap-6">
          <ProjectStatus
            projectSlug={projectSlug}
            workloads={project.workloads}
            apps={apps}
            paid={isPaidPlan(account.plan)}
            planKnown
          />
          <ProjectApps project={project} apps={apps} deployments={deployments ?? []} />
          <ProjectEnvironmentCards
            accountId={account.id}
            projectId={project.id}
            slug={projectSlug}
          />
        </div>
      )}

      {tab === 'environments' && (
        <div className="flex flex-col gap-6">
          <ProjectEnvironments
            accountId={account.id}
            plan={account.plan}
            projectId={project.id}
            slug={projectSlug}
            environment={environment}
            compare={compare}
            queueWorkload={queueWorkload}
            readinessSearch={search}
            onReadinessSearch={(patch) =>
              void navigate({ search: (current) => ({ ...current, ...patch }), resetScroll: false })
            }
            onChange={(next) =>
              void navigate({
                search: (current) => ({
                  ...current,
                  compare: next.compare,
                  promotion: undefined,
                  approval: undefined,
                  promotionBefore: undefined,
                  promotionStatus: undefined,
                }),
                resetScroll: false,
              })
            }
            onSelectQueueWorkload={(slug) =>
              void navigate({
                search: (current) => ({ ...current, queueWorkload: slug }),
                resetScroll: false,
              })
            }
          />
        </div>
      )}

      {tab === 'releases' &&
        (review === null ? (
          <p role="alert" className="text-sm text-destructive">
            This release review link is incomplete or invalid.
          </p>
        ) : (
          <ProjectReleaseHistory
            key={`${project.id}:${environment}`}
            accountId={account.id}
            slug={projectSlug}
            environment={environment}
            activation={search.projectActivation}
            against={search.projectAgainstActivation}
            before={search.projectInterveningBefore}
            review={review}
            onAgainstChange={(id) =>
              void navigate({
                search: (current) => ({
                  ...current,
                  projectAgainstActivation: id,
                  projectInterveningBefore: undefined,
                }),
                resetScroll: false,
              })
            }
          />
        ))}

      {tab === 'previews' && (
        <ProjectPreviews
          key={`previews:${account.id}:${project.id}`}
          accountId={account.id}
          projectId={project.id}
          projectSlug={projectSlug}
          parents={project.workloads.map((workload) => workload.slug)}
          selected={preview}
          defaultOpen
          onSelect={(slug) =>
            void navigate({
              search: (current) => ({ ...current, preview: slug }),
              resetScroll: false,
            })
          }
        />
      )}

      {tab === 'settings' && (
        <div className="flex flex-col gap-6">
          <ProjectSourceSettings
            key={`settings:${account.id}:${project.id}:${project.updated_at}`}
            accountId={account.id}
            project={project}
          />
          <ProjectDangerZone
            key={`danger:${account.id}:${project.id}`}
            accountId={account.id}
            project={project}
            onDeleted={() => void navigate({ to: '/dashboard/projects', search: { q } })}
          />
        </div>
      )}
    </div>
  );
}
