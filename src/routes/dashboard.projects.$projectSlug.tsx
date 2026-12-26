import { useEffect } from 'react';
import { createFileRoute, Link, useRouter } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { useEnvironmentScope } from '@/lib/environment-scope';
import { ArrowUpRight } from 'iconoir-react';
import { useAuth } from '@/lib/auth';
import { useData } from '@/lib/store';
import { useProject, useProjectEnvironments } from '@/lib/api/projects';
import { canonicalApprovalId } from '@/lib/approval-id';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/field';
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
import type { ReadinessSearch } from '@/components/dashboard/projects/environment-readiness';
import { ProjectPreviews } from '@/components/dashboard/projects/preview-workload-set';
import { ProjectSourceSettings } from '@/components/dashboard/projects/project-source-settings';
import { ProjectDangerZone } from '@/components/dashboard/projects/project-danger-zone';
import { ProductAnalytics } from '@/components/dashboard/projects/product-analytics';
import { ProductAnalyticsDashboards } from '@/components/dashboard/projects/product-analytics-dashboards';
import { ProductEventPaths } from '@/components/dashboard/projects/product-event-paths';
import { ProductAnalyticsCohorts } from '@/components/dashboard/projects/product-analytics-cohorts';
import { RetentionFollowUpInbox } from '@/components/dashboard/projects/retention-follow-up-inbox';
import { ProductReleaseReviews } from '@/components/dashboard/projects/product-release-reviews';
import { ReleaseRecoveryRetention } from '@/components/dashboard/projects/release-recovery-retention';
import type { FixRetentionSource, RetentionFollowUpSelection } from '@/lib/api/product-analytics';
import { useWorkspaceTarget } from '@/lib/api/workspace-apps';
import { useOrgs } from '@/lib/api/queries';
import { setActiveOrg } from '@/lib/workspace';
import { Route as ProjectsRoute } from './dashboard.projects';

/**
 * The URL selects a project's overview, environments, previews, analytics,
 * or settings. A link from before the tabs
 * existed carries only the selection it was about, so the tab is read from
 * that: an environment or a promotion means Environments, a preview means
 * PR previews.
 */
const TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'environments', label: 'Environments' },
  { key: 'previews', label: 'PR previews' },
  { key: 'analytics', label: 'Product analytics' },
  { key: 'settings', label: 'Settings' },
] as const;
type ProjectTab = (typeof TABS)[number]['key'];
const isTab = (value: unknown): value is ProjectTab => TABS.some((tab) => tab.key === value);

export const Route = createFileRoute('/dashboard/projects/$projectSlug')({
  component: ProjectPage,
  validateSearch: (
    search: Record<string, unknown>
  ): ReadinessSearch & {
    tab?: ProjectTab;
    environment?: string;
    compare?: string;
    preview?: string;
    queueWorkload?: string;
    report?: string;
    analyticsOrg?: string;
    analyticsAccount?: string;
    analyticsCohort?: string;
    retentionCohort?: string;
    retentionFix?: FixRetentionSource;
    funnelPeriods?: boolean;
    funnelAlert?: string;
    retentionAlert?: string;
    retentionFollowUp?: RetentionFollowUpSelection;
    releaseRecovery?: string;
    analyticsView?:
      | 'trends'
      | 'retention'
      | 'follow-ups'
      | 'release-reviews'
      | 'dashboards'
      | 'paths'
      | 'cohorts';
  } => {
    const selection = (value: unknown) =>
      value === undefined ? undefined : typeof value === 'string' ? value : '__invalid__';
    const view = search.analyticsView;
    const funnelView = view === undefined;
    const reviewView = view === 'release-reviews';
    const trendsView = view === 'trends';
    const dashboardView = view === 'dashboards';
    const pathsView = view === 'paths';
    const cohortsView = view === 'cohorts';
    const followUpsView = view === 'follow-ups';
    const uuidPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
    const reportPattern = reviewView || dashboardView ? uuidPattern : /^[a-z][a-z0-9_-]{0,63}$/;
    const report =
      !pathsView &&
      !cohortsView &&
      !followUpsView &&
      typeof search.report === 'string' &&
      reportPattern.test(search.report)
        ? search.report
        : undefined;
    const retentionDraft = search.tab === 'analytics' && view === 'retention' && !report;
    const fix =
      search.retentionFix && typeof search.retentionFix === 'object'
        ? (search.retentionFix as Record<string, unknown>)
        : undefined;
    const savedDays: FixRetentionSource['savedDays'] =
      fix?.savedDays === 1 || fix?.savedDays === 3 || fix?.savedDays === 7
        ? fix.savedDays
        : undefined;
    const retentionFix: FixRetentionSource | undefined =
      retentionDraft &&
      fix &&
      typeof fix.review === 'string' &&
      uuidPattern.test(fix.review) &&
      typeof fix.recovery === 'string' &&
      uuidPattern.test(fix.recovery) &&
      typeof fix.activation === 'string' &&
      uuidPattern.test(fix.activation) &&
      typeof fix.segment === 'number' &&
      Number.isSafeInteger(fix.segment) &&
      fix.segment >= 0
        ? {
            review: fix.review,
            recovery: fix.recovery,
            activation: fix.activation,
            segment: fix.segment,
            ...(savedDays ? { savedDays } : {}),
          }
        : undefined;
    const savedFunnel =
      funnelView &&
      search.tab === 'analytics' &&
      typeof search.report === 'string' &&
      reportPattern.test(search.report);
    const funnelAlert =
      savedFunnel && typeof search.funnelAlert === 'string' && uuidPattern.test(search.funnelAlert)
        ? search.funnelAlert
        : undefined;
    const retentionAlert =
      view === 'retention' &&
      search.tab === 'analytics' &&
      report &&
      typeof search.retentionAlert === 'string' &&
      uuidPattern.test(search.retentionAlert)
        ? search.retentionAlert
        : undefined;
    const followUp =
      search.retentionFollowUp && typeof search.retentionFollowUp === 'object'
        ? (search.retentionFollowUp as Record<string, unknown>)
        : undefined;
    const retentionFollowUp =
      retentionAlert &&
      typeof followUp?.cohort_id === 'string' &&
      uuidPattern.test(followUp.cohort_id) &&
      typeof followUp.baseline_cohort_id === 'string' &&
      uuidPattern.test(followUp.baseline_cohort_id) &&
      followUp.cohort_id !== followUp.baseline_cohort_id
        ? { cohort_id: followUp.cohort_id, baseline_cohort_id: followUp.baseline_cohort_id }
        : undefined;
    return {
      tab: isTab(search.tab) && search.tab !== 'overview' ? search.tab : undefined,
      environment: selection(search.environment),
      compare: selection(search.compare),
      preview: selection(search.preview),
      queueWorkload: selection(search.queueWorkload),
      report,
      retentionCohort:
        retentionDraft &&
        !retentionFix &&
        typeof search.retentionCohort === 'string' &&
        uuidPattern.test(search.retentionCohort)
          ? search.retentionCohort
          : undefined,
      retentionFix,
      analyticsOrg:
        typeof search.analyticsOrg === 'string' &&
        /^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$/.test(search.analyticsOrg)
          ? search.analyticsOrg
          : undefined,
      analyticsAccount:
        (trendsView ||
          dashboardView ||
          funnelView ||
          reviewView ||
          followUpsView ||
          view === 'retention') &&
        typeof search.analyticsAccount === 'string' &&
        /^[a-zA-Z0-9_-]{1,128}$/.test(search.analyticsAccount)
          ? search.analyticsAccount
          : undefined,
      analyticsCohort:
        trendsView &&
        typeof search.analyticsCohort === 'string' &&
        /^[a-z][a-z0-9_-]{0,63}$/.test(search.analyticsCohort)
          ? search.analyticsCohort
          : undefined,
      funnelPeriods:
        savedFunnel &&
        !funnelAlert &&
        (search.funnelPeriods === true || search.funnelPeriods === 'true')
          ? true
          : undefined,
      funnelAlert,
      retentionAlert,
      retentionFollowUp,
      releaseRecovery:
        reviewView &&
        typeof search.report === 'string' &&
        uuidPattern.test(search.report) &&
        typeof search.releaseRecovery === 'string' &&
        uuidPattern.test(search.releaseRecovery)
          ? search.releaseRecovery
          : undefined,
      analyticsView:
        reviewView ||
        trendsView ||
        dashboardView ||
        pathsView ||
        cohortsView ||
        followUpsView ||
        view === 'retention'
          ? view
          : undefined,
      promotion:
        typeof search.promotion === 'string' && /^[a-zA-Z0-9-]{1,128}$/.test(search.promotion)
          ? search.promotion
          : undefined,
      approval:
        typeof search.approval === 'string' ? canonicalApprovalId(search.approval) : undefined,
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
  const cache = useQueryClient();
  const router = useRouter();
  const workspace = useWorkspaceTarget(account?.id);
  const { workflows, deployments } = useData();
  const { q } = ProjectsRoute.useSearch();
  const search = Route.useSearch();
  const { compare, preview, queueWorkload } = search;
  const hasLinkedAnalytics =
    search.tab === 'analytics' &&
    Boolean(
      search.report ||
      search.retentionCohort ||
      search.retentionFix ||
      search.analyticsView === 'follow-ups'
    );
  const linkedOrg = hasLinkedAnalytics ? search.analyticsOrg : undefined;
  const linkedAccount = hasLinkedAnalytics && !linkedOrg ? search.analyticsAccount : undefined;
  const deniedPersonal = Boolean(linkedAccount && account && account.id !== linkedAccount);
  const needsOrg = Boolean(linkedOrg && workspace.org !== linkedOrg);
  const needsPersonal = Boolean(linkedAccount && workspace.org);
  const needsWorkspace = needsOrg || needsPersonal || deniedPersonal;
  const memberships = useOrgs({ enabled: needsOrg });
  const query = useProject(needsWorkspace ? '' : (account?.id ?? ''), projectSlug);
  const orgEnvironments = useProjectEnvironments(
    search.tab === 'analytics' && workspace.org && !needsWorkspace ? (account?.id ?? '') : '',
    projectSlug
  );
  const navigate = Route.useNavigate();
  // The environment is the top bar's (`?env=`). A link from before that
  // carried `?environment=`: move it to `?env=` once, replacing the entry.
  const environmentScope = useEnvironmentScope();
  const { environment } = environmentScope;
  const analyticsAvailable = workspace.org
    ? (orgEnvironments.data?.some((entry) => entry.slug === environment) ?? null)
    : environmentScope.available;
  const analyticsEnvironmentError = workspace.org
    ? orgEnvironments.error
    : environmentScope.list.isError
      ? new Error('Could not load project environments.')
      : null;
  const legacy = search.environment;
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
  if (needsWorkspace) {
    if (needsOrg && memberships.isPending)
      return <LoadingState message="Checking workspace access…" />;
    if (needsOrg && memberships.isError)
      return <ErrorState error={memberships.error} onRetry={() => void memberships.refetch()} />;
    const target = memberships.data?.orgs.find(
      (org) => org.slug === linkedOrg && !org.personal && org.status !== 'deleted_pending'
    );
    const linkedItem = search.retentionFix
      ? 'fix retention comparison'
      : search.analyticsView === 'release-reviews'
        ? 'release review'
        : search.analyticsView === 'retention'
          ? search.retentionCohort
            ? 'account cohort'
            : 'retention report'
          : search.analyticsView === 'trends'
            ? 'trend report'
            : search.analyticsView === 'dashboards'
              ? 'dashboard'
              : search.analyticsView === 'follow-ups'
                ? 'retention follow-ups'
                : 'funnel';
    const workspaceName = target
      ? target.name || target.slug
      : needsPersonal
        ? 'Personal'
        : undefined;
    return (
      <div className="surface flex flex-col items-start gap-3 rounded-xl p-5">
        <h1 className="font-semibold">Saved {linkedItem}</h1>
        {workspaceName && !deniedPersonal ? (
          <Button
            disabled={!workspace.ready}
            onClick={() => {
              setActiveOrg(target?.slug ?? null);
              void cache.invalidateQueries();
            }}
          >
            Open in {workspaceName}
          </Button>
        ) : (
          <p className="text-sm text-muted-foreground">
            This {linkedItem} belongs to a workspace you cannot access.
          </p>
        )}
      </div>
    );
  }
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
  const tab: ProjectTab =
    search.tab ??
    (legacy || compare || search.promotion || search.approval
      ? 'environments'
      : preview
        ? 'previews'
        : 'overview');
  const apps = new Map(workflows.map((app) => [app.id, app]));
  const summary = projectSummary({ project, apps, deployments: deployments ?? [] });
  const repo = project.repo_full_name;
  const analyticsScope = {
    accountId: account.id,
    slug: projectSlug,
    environment,
    organization: workspace.org ?? undefined,
  };
  const analyticsKey = [account.id, workspace.org, project.id, environment].join('/');
  const shareWorkspace = workspace.org
    ? { analyticsOrg: workspace.org }
    : { analyticsAccount: account.id };
  const workspaceScopedView =
    search.analyticsView === undefined ||
    search.analyticsView === 'trends' ||
    search.analyticsView === 'retention' ||
    search.analyticsView === 'release-reviews' ||
    search.analyticsView === 'dashboards';
  const shareUrl =
    tab === 'analytics' &&
    workspaceScopedView &&
    (search.report || search.retentionFix?.savedDays) &&
    typeof globalThis.location !== 'undefined'
      ? new URL(
          router.buildLocation({
            to: '/dashboard/projects/$projectSlug',
            params: { projectSlug },
            search: {
              tab: 'analytics',
              analyticsView: search.analyticsView,
              report: search.report,
              funnelPeriods: search.funnelPeriods,
              funnelAlert: search.funnelAlert,
              retentionAlert: search.retentionAlert,
              retentionFollowUp: search.retentionFollowUp,
              releaseRecovery: search.releaseRecovery,
              retentionFix: search.retentionFix,
              env: environment === 'production' ? undefined : environment,
              ...shareWorkspace,
            },
          }).href,
          globalThis.location.origin
        ).href
      : undefined;
  const openAnalyticsItem = (report?: string) =>
    void navigate({
      search: (current) => ({
        ...current,
        tab: 'analytics',
        report,
        funnelPeriods: undefined,
        funnelAlert: undefined,
        retentionAlert: undefined,
        retentionFollowUp: undefined,
        releaseRecovery: undefined,
        analyticsCohort: undefined,
        retentionCohort: undefined,
        retentionFix: undefined,
        analyticsOrg: report ? (workspace.org ?? undefined) : undefined,
        analyticsAccount: report && workspaceScopedView && !workspace.org ? account.id : undefined,
      }),
      resetScroll: false,
    });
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

      {tab === 'analytics' && (
        <div className="flex min-w-0 flex-col gap-4">
          <TabNav label="Product analytics reports">
            {(
              [
                { key: 'dashboards', label: 'Dashboards' },
                { key: undefined, label: 'Funnels' },
                { key: 'trends', label: 'Trends' },
                { key: 'retention', label: 'Retention' },
                { key: 'follow-ups', label: 'Follow-ups' },
                { key: 'paths', label: 'Paths' },
                { key: 'cohorts', label: 'Cohorts' },
                { key: 'release-reviews', label: 'Release reviews' },
              ] as const
            ).map(({ key, label }) => (
              <Link
                key={label}
                to="/dashboard/projects/$projectSlug"
                params={{ projectSlug }}
                search={(current) =>
                  current.analyticsView === key
                    ? current
                    : {
                        ...current,
                        analyticsView: key,
                        report: undefined,
                        analyticsOrg: undefined,
                        analyticsAccount: undefined,
                        analyticsCohort: undefined,
                        retentionCohort: undefined,
                        retentionFix: undefined,
                        funnelAlert: undefined,
                        retentionAlert: undefined,
                        retentionFollowUp: undefined,
                        releaseRecovery: undefined,
                      }
                }
                resetScroll={false}
                aria-current={search.analyticsView === key ? 'page' : undefined}
                className={tabClassName(search.analyticsView === key)}
              >
                {label}
              </Link>
            ))}
          </TabNav>
          {workspace.org && orgEnvironments.data && (
            <label className="flex w-fit items-center gap-2 text-sm font-medium">
              Environment
              <Select
                value={analyticsAvailable ? environment : ''}
                onChange={(event) => {
                  const env = event.target.value;
                  void navigate({
                    search: (current) => ({
                      ...current,
                      env: env === 'production' ? undefined : env,
                      report: undefined,
                      analyticsOrg: undefined,
                      analyticsAccount: undefined,
                      analyticsCohort: undefined,
                      retentionCohort: undefined,
                      retentionFix: undefined,
                      funnelAlert: undefined,
                      retentionAlert: undefined,
                      retentionFollowUp: undefined,
                      releaseRecovery: undefined,
                    }),
                    resetScroll: false,
                  });
                }}
              >
                {!analyticsAvailable && (
                  <option value="" disabled>
                    Select environment
                  </option>
                )}
                {orgEnvironments.data.map((entry) => (
                  <option key={entry.slug} value={entry.slug}>
                    {entry.slug}
                  </option>
                ))}
              </Select>
            </label>
          )}
          {analyticsAvailable === false ? (
            <p className="text-sm text-muted-foreground">
              This project has no {environment} environment.
            </p>
          ) : !workspace.ready || analyticsAvailable === null ? (
            analyticsEnvironmentError ? (
              <ErrorState
                error={analyticsEnvironmentError}
                onRetry={
                  workspace.org
                    ? () => void orgEnvironments.refetch()
                    : environmentScope.list.refetch
                }
              />
            ) : (
              <LoadingState message="Loading environment…" />
            )
          ) : search.analyticsView === 'cohorts' ? (
            <ProductAnalyticsCohorts key={analyticsKey} scope={analyticsScope} />
          ) : search.analyticsView === 'follow-ups' ? (
            <RetentionFollowUpInbox key={analyticsKey} scope={analyticsScope} />
          ) : search.analyticsView === 'paths' ? (
            <ProductEventPaths key={analyticsKey} scope={analyticsScope} />
          ) : search.analyticsView === 'dashboards' ? (
            <ProductAnalyticsDashboards
              key={analyticsKey}
              scope={analyticsScope}
              dashboardId={search.report}
              shareUrl={shareUrl}
              onDashboard={openAnalyticsItem}
            />
          ) : search.analyticsView === 'release-reviews' ? (
            <ProductReleaseReviews
              key={analyticsKey}
              scope={analyticsScope}
              reviewId={search.report}
              recoveryId={search.releaseRecovery}
              shareUrl={shareUrl}
              onReview={openAnalyticsItem}
              onRecovery={(releaseRecovery) => {
                void navigate({
                  search: (current) => ({ ...current, releaseRecovery }),
                  resetScroll: false,
                });
              }}
            />
          ) : search.retentionFix ? (
            <ReleaseRecoveryRetention
              key={`${analyticsKey}/${Object.values(search.retentionFix).join('/')}`}
              scope={analyticsScope}
              source={search.retentionFix}
              shareUrl={shareUrl}
              onSaved={(savedDays) => {
                void navigate({
                  search: (current) => ({
                    ...current,
                    retentionFix: current.retentionFix
                      ? { ...current.retentionFix, savedDays }
                      : undefined,
                    ...shareWorkspace,
                  }),
                  resetScroll: false,
                });
              }}
              onNew={() => openAnalyticsItem()}
            />
          ) : (
            <ProductAnalytics
              key={analyticsKey}
              scope={analyticsScope}
              view={search.analyticsView}
              reportKey={search.report}
              cohortKey={search.analyticsCohort}
              retentionCohort={search.retentionCohort}
              reportUrl={shareUrl}
              initialComparePrevious={search.funnelPeriods}
              funnelAlertId={search.funnelAlert}
              retentionAlertId={search.retentionAlert}
              onReport={openAnalyticsItem}
            />
          )}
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
