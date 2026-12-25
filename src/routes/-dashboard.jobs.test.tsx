import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Route as Jobs } from './dashboard.jobs';
import { Route as Crons } from './dashboard.crons';
import { Route as Triggers } from './dashboard.triggers';
// The page follows the top bar's environment; these tests are about
// production, where it lists and creates exactly as before.
vi.mock('@/lib/environment-scope', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/environment-scope')>()),
  useEnvironmentScope: () => ({
    applies: false,
    environment: 'production',
    name: 'Production',
    kind: 'production',
    choices: null,
    available: true,
    list: { isPending: false, isError: false, refetch: () => undefined },
  }),
}));

// No project chosen: these pages behave as they did before project scoping.
vi.mock('@/lib/project-scope', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/project-scope')>()),
  useProjectScope: () => ({
    project: null,
    label: '',
    appSlugs: null,
    settled: true,
    choices: [],
  }),
}));
const lists = vi.hoisted(() => ({
  cronCommand: false,
  cronOccurrence: null as Record<string, unknown> | null,
  cronTask: undefined as Record<string, unknown> | undefined,
  manualRequest: undefined as Record<string, unknown> | undefined,
  empty: false,
  triggersAllowed: true,
  appsRead: 'ready',
  historyError: false,
  jobsError: false,
  jobsHasNext: false,
  jobsNextError: false,
  retryApps: vi.fn(),
  retryHistory: vi.fn(),
  retryJobs: vi.fn(),
  fetchNextJobs: vi.fn(),
}));
beforeEach(() => {
  lists.empty = false;
  lists.cronCommand = false;
  lists.cronOccurrence = null;
  lists.cronTask = undefined;
  lists.manualRequest = undefined;
  lists.triggersAllowed = true;
  lists.appsRead = 'ready';
  lists.historyError = false;
  lists.jobsError = false;
  lists.jobsHasNext = false;
  lists.jobsNextError = false;
  lists.retryApps.mockReset();
  lists.retryHistory.mockReset();
  lists.retryJobs.mockReset();
  lists.fetchNextJobs.mockReset().mockResolvedValue(undefined);
});

vi.mock('@/components/dashboard/automations-body', () => ({
  AutomationsBody: () => <p>Automations body</p>,
}));
vi.mock('@/components/ui/toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
// Workloads sit behind the workflows-and-jobs capability; its own tests cover the gate.
vi.mock('@/lib/api/capabilities', () => ({
  useCapabilityAccess: () => ({ access: 'on', refresh: vi.fn() }),
  useCapabilityStage: () => 'Beta',
}));
vi.mock('@/lib/api/jobs', () => ({
  isManagedArtifact: () => false,
  useRetryJobTask: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useReplayFailedJobRun: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDownloadJobArtifact: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateJobSchedule: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useJobRegistryCredentials: () => ({
    data: { credentials: [], quota_max: 5, count: 0 },
    isPending: false,
    error: null,
    refetch: vi.fn(),
  }),
  useSetJobRegistryCredential: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteJobRegistryCredential: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock('@/components/ui/confirm', () => ({ useConfirm: () => vi.fn() }));
vi.mock('@/lib/auth', () => ({
  useAuth: () => ({
    account: {
      plan: lists.triggersAllowed ? 'pro' : 'free',
      limits: { triggers_allowed: lists.triggersAllowed },
    },
    loading: false,
    apiReachable: true,
  }),
}));
vi.mock('@/lib/api/cron-receipt', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/cron-receipt')>()),
  useCronReceiptOccurrence: () => ({ data: lists.cronOccurrence, isPending: false, error: null }),
  useCronCommandReceipt: () => ({ data: lists.cronTask, isPending: false, error: null }),
}));
vi.mock('@/lib/api/queries', () => {
  const ok = (data: unknown) => ({ data, isPending: false, error: null, refetch: vi.fn() });
  const mutation = () => ({ mutateAsync: vi.fn(), isPending: false });
  const job = {
    id: 'job-1',
    name: 'nightly-export',
    kind: 'batch',
    status: 'active',
    image_ref: 'registry/export:v1',
    command: ['export'],
    ram_mb: 512,
    max_parallelism: 2,
    retry_max: 1,
    task_timeout_sec: 60,
    updated_at: '2026-09-11T00:00:00Z',
  };
  const run = {
    id: 'run-1',
    aggregate_status: 'succeeded',
    trigger_kind: 'manual',
    tasks: 1,
    tasks_succeeded: 1,
    tasks_failed: 0,
    tasks_running: 0,
    tasks_cancelled: 0,
    dead_letter_count: 0,
  };
  const trigger = {
    id: 'trigger-1',
    kind: 'kafka',
    slug: 'orders',
    app_id: 'app-1',
    enabled: true,
    batch_size_max: 10,
    batch_window_ms: 100,
    max_attempts: 3,
    config: { topic: 'orders' },
  };
  return {
    useJobs: () => ok({ jobs: lists.empty ? [] : [job] }),
    useInfiniteJobs: () => ({
      data: { pages: [{ jobs: lists.empty ? [] : [job] }] },
      isPending: false,
      error: lists.jobsError ? new Error('Workloads offline') : null,
      refetch: lists.retryJobs,
      hasNextPage: lists.jobsHasNext,
      isFetchingNextPage: false,
      isFetchNextPageError: lists.jobsNextError,
      fetchNextPage: lists.fetchNextJobs,
    }),
    useJob: () => ok(job),
    useJobRuns: () => ok({ runs: [run] }),
    useJobRun: () => ok(run),
    useCancelJobRun: mutation,
    useStartJobRun: mutation,
    useDeleteJob: mutation,
    useSetJobStatus: mutation,
    useJobTasks: () =>
      ok({ tasks: [{ run_id: 'run-1', task_index: 0, status: 'succeeded', attempt: 1 }] }),
    useJobTaskLog: () => ok({ log_content: 'export complete', truncated: false, max_bytes: 65536 }),
    useApps: () => ({
      ...ok(
        lists.appsRead === 'ready'
          ? [{ id: 'app-1', slug: 'api' }]
          : lists.appsRead === 'empty'
            ? []
            : undefined
      ),
      isPending: lists.appsRead === 'pending',
      error: lists.appsRead === 'error' ? new Error('App lookup offline') : null,
      refetch: lists.retryApps,
    }),
    useCrons: () =>
      ok(
        lists.empty
          ? []
          : [
              {
                id: 'schedule-1',
                app_id: 'app-1',
                schedule: '*/15 * * * *',
                path: '/refresh',
                kind: lists.cronCommand ? 'command' : 'http',
                enabled: true,
              },
            ]
      ),
    useCronRuns: () => ({
      ...ok({
        runs: [
          {
            id: 'execution-1',
            outcome: 'success',
            started_at: '2026-09-11T00:00:00Z',
            duration_ms: 200,
            attempts: 1,
          },
        ],
      }),
      error: lists.historyError ? new Error('Run history offline') : null,
      refetch: lists.retryHistory,
    }),
    useCreateCron: mutation,
    useRunCron: mutation,
    useDeleteCron: mutation,
    useUpdateCron: mutation,
    useFireNowRequest: () => ok(lists.manualRequest),
    useTriggers: () => ok(lists.empty ? [] : [trigger]),
    useTrigger: () => ok(trigger),
    useSetTriggerEnabled: mutation,
    useTriggerMetrics: () =>
      ok({
        pending_count: 0,
        claimed_count: 0,
        succeeded_count: 1,
        retry_count: 0,
        dead_letter_count: 0,
      }),
    useTriggerRecords: () => ok({ records: [] }),
    useTriggerDeadLetter: () => ok({ records: [] }),
  };
});

async function mount(entry = '/dashboard/jobs') {
  const root = createRootRoute({ component: Outlet });
  const dashboard = createRoute({
    getParentRoute: () => root,
    path: 'dashboard',
    component: Outlet,
  });
  const routes = [Jobs, Crons, Triggers].map((route, index) =>
    createRoute({
      getParentRoute: () => dashboard,
      path: ['jobs', 'crons', 'triggers'][index],
      component: route.options.component,
      validateSearch: route.options.validateSearch,
      beforeLoad: (context) => route.options.beforeLoad?.(context as never),
    })
  );
  const router = createRouter({
    routeTree: root.addChildren([dashboard.addChildren(routes)]),
    history: createMemoryHistory({ initialEntries: [entry] }),
  });
  await router.load();
  await act(async () => {
    render(<RouterProvider router={router} />);
  });
  return router;
}

describe('Jobs hub', () => {
  it('offers trigger creation from the canonical Triggers section', async () => {
    await mount('/dashboard/jobs?section=triggers');
    expect(await screen.findByRole('link', { name: /create trigger/i })).toHaveAttribute(
      'href',
      '/dashboard/triggers/new'
    );
  });

  it('sends accounts without trigger capability to plan comparison', async () => {
    lists.triggersAllowed = false;
    await mount('/dashboard/jobs?section=triggers');
    expect(await screen.findByRole('link', { name: /compare plans/i })).toHaveAttribute(
      'href',
      '/dashboard/plans'
    );
    expect(screen.queryByRole('link', { name: /create trigger/i })).not.toBeInTheDocument();
  });

  it('keeps full trigger management reachable from the inline Jobs detail', async () => {
    await mount('/dashboard/jobs?section=triggers');
    await userEvent.click(await screen.findByRole('button', { name: 'orders' }));
    expect(await screen.findByRole('link', { name: /manage trigger/i })).toHaveAttribute(
      'href',
      '/dashboard/triggers/trigger-1'
    );
  });

  it.each(['pending', 'error'])(
    'does not mistake an %s app lookup for an empty app list',
    async (state) => {
      lists.empty = true;
      lists.appsRead = state;
      await mount('/dashboard/jobs?section=scheduled');
      await userEvent.click(screen.getByRole('button', { name: 'New scheduled request' }));
      expect(
        screen.getByText(state === 'pending' ? 'Loading apps…' : 'App lookup offline')
      ).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Create scheduled request' })).toBeDisabled();
      expect(screen.queryByRole('link', { name: 'Create an app' })).not.toBeInTheDocument();
      if (state === 'error') {
        await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
        expect(lists.retryApps).toHaveBeenCalledOnce();
      }
    }
  );

  it('offers app creation only after an empty app lookup succeeds', async () => {
    lists.empty = true;
    lists.appsRead = 'empty';
    await mount('/dashboard/jobs?section=scheduled');
    expect(screen.getByRole('link', { name: 'Create an app' })).toHaveAttribute(
      'href',
      '/dashboard/apps/new'
    );
  });

  it('keeps the run-history error and offers a retry', async () => {
    lists.historyError = true;
    await mount('/dashboard/jobs?section=scheduled&schedule=schedule-1');
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Run history offline');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Try again' }));
    expect(lists.retryHistory).toHaveBeenCalledOnce();
  });

  it('offers creation from empty workloads and the CLI guide from empty triggers', async () => {
    lists.empty = true;
    await mount('/dashboard/jobs?section=workloads');
    expect(screen.getByRole('button', { name: 'Create your first workload' })).toBeEnabled();
    await userEvent.click(screen.getByRole('link', { name: 'Triggers' }));
    expect(screen.getByRole('link', { name: 'Read the CLI guide' })).toHaveAttribute(
      'href',
      '/docs/cli'
    );
  });

  it('focuses schedule creation from an empty list', async () => {
    lists.empty = true;
    await mount('/dashboard/jobs?section=scheduled');
    await userEvent.click(
      screen.getByRole('button', { name: 'Create your first scheduled request' })
    );
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Schedule' })).toHaveFocus());
  });

  it('uses compact workload columns and discoverable schedule actions', async () => {
    await mount('/dashboard/jobs?section=workloads');
    expect(screen.getByRole('columnheader', { name: 'Image' })).toHaveClass(
      'hidden',
      'md:table-cell'
    );
    await userEvent.click(screen.getByRole('link', { name: 'Scheduled requests' }));
    expect(screen.getByRole('columnheader', { name: 'Last fired' })).toHaveClass(
      'hidden',
      'md:table-cell'
    );
    await userEvent.hover(screen.getByRole('button', { name: 'Run history for */15 * * * *' }));
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Run history for */15 * * * *');
  });

  it('loads older workloads on demand', async () => {
    lists.jobsHasNext = true;
    await mount('/dashboard/jobs?section=workloads');

    await userEvent.click(await screen.findByRole('button', { name: 'Load older jobs' }));
    expect(lists.fetchNextJobs).toHaveBeenCalledOnce();
  });

  it('keeps loaded workloads visible when an older page fails and offers retry', async () => {
    lists.jobsError = true;
    lists.jobsNextError = true;
    await mount('/dashboard/jobs?section=workloads');

    expect(await screen.findByRole('button', { name: 'nightly-export' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Workloads offline');
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(lists.fetchNextJobs).toHaveBeenCalledOnce();
  });

  it('composes model-specific sections with accessible navigation', async () => {
    const router = await mount('/dashboard/jobs?campaign=handoff#details');
    const navigation = screen.getByRole('navigation', { name: 'Jobs sections' });
    expect(within(navigation).getByRole('link', { name: 'Automations' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(screen.getByText('Automations body')).toBeInTheDocument();
    await userEvent.click(within(navigation).getByRole('link', { name: 'Workloads' }));
    expect(within(navigation).getByRole('link', { name: 'Workloads' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Workloads' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Image' })).toBeInTheDocument();
    await userEvent.click(within(navigation).getByRole('link', { name: 'Scheduled requests' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Scheduled requests' })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'New scheduled request' })).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Path' })).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Image' })).not.toBeInTheDocument();
    expect(router.state.location.search).toMatchObject({
      section: 'scheduled',
      campaign: 'handoff',
    });
    expect(router.state.location.hash).toBe('details');
    await userEvent.click(within(navigation).getByRole('link', { name: 'Triggers' }));
    expect(await screen.findByRole('button', { name: 'orders' })).toBeInTheDocument();
  });

  it.each([
    [
      '/dashboard/crons?schedule=schedule-1&execution=execution-1&campaign=handoff#history',
      'scheduled',
    ],
    ['/dashboard/triggers?trigger=trigger-1&campaign=handoff#config', 'triggers'],
  ])(
    'redirects the old bookmark %s without losing detail, search or hash',
    async (entry, section) => {
      const router = await mount(entry);
      expect(router.state.location.pathname).toBe('/dashboard/jobs');
      expect(router.state.location.search).toMatchObject({ section, campaign: 'handoff' });
      expect(router.state.location.hash).toBe(entry.split('#')[1]);
      if (section === 'scheduled')
        expect(
          await screen.findByRole('heading', { name: 'Execution execution-1' })
        ).toBeInTheDocument();
      else expect(await screen.findByText('Configuration')).toBeInTheDocument();
    }
  );

  it('shows when an execution was created as a time, with the exact time on hover', async () => {
    await mount('/dashboard/jobs?section=scheduled&schedule=schedule-1&execution=execution-1');
    await screen.findByRole('heading', { name: 'Execution execution-1' });

    const started = screen.getByText('Run created').nextElementSibling!.querySelector('time');
    expect(started).toHaveAttribute('dateTime', '2026-09-11T00:00:00.000Z');
    expect(started).toHaveAttribute('title', expect.stringContaining('2026'));
    expect(started?.textContent).not.toBe('2026-09-11T00:00:00Z');
  });

  it('shows a scheduled command receipt and copies a URL that restores it', async () => {
    lists.cronCommand = true;
    lists.cronOccurrence = {
      id: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
      scheduled_for: '2026-09-10T23:58:00Z',
      start_deadline_at: '2026-09-11T00:02:00Z',
      status: 'running',
      app_task_id: 'execution-1',
      reason: 'waiting for resources',
    };
    lists.cronTask = {
      attempt_count: 2,
      retry_at: '2026-09-11T00:01:00Z',
      exit_code: 0,
      stderr_tail: 'retained receipt output',
      output_truncated: true,
    };
    const user = userEvent.setup();
    const router = await mount(
      '/dashboard/jobs?section=scheduled&schedule=schedule-1&execution=execution-1'
    );
    expect(await screen.findByText('Scheduled', { exact: true })).toBeInTheDocument();
    expect(screen.getByText('Due').nextElementSibling?.querySelector('time')).toHaveAttribute(
      'dateTime',
      '2026-09-10T23:58:00.000Z'
    );
    expect(screen.getByText('Waiting to retry')).toBeInTheDocument();
    expect(screen.getByText('Exit code').nextElementSibling).toHaveTextContent('0');
    expect(screen.getByText('retained receipt output')).toBeInTheDocument();
    expect(screen.getByText('Only the captured output tail is available.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Copy receipt link' }));
    expect(await screen.findByRole('button', { name: 'Link copied' })).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toBe(
      new URL(router.state.location.href, window.location.origin).href
    );
    cleanup();
    await mount(router.state.location.href);
    expect(await screen.findByText('retained receipt output')).toBeInTheDocument();
  });

  it('shows an occurrence that skipped without inventing an execution or output', async () => {
    const id = 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';
    lists.cronOccurrence = {
      id,
      scheduled_for: '2026-09-10T23:58:00Z',
      status: 'skipped_overlap',
      reason: 'previous run active',
    };
    await mount(`/dashboard/jobs?schedule=schedule-1&cronOccurrence=${id}`);
    expect(await screen.findByText('Skipped: still running')).toBeInTheDocument();
    expect(screen.getByText('previous run active')).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'View invocation evidence' })
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Exit code')).not.toBeInTheDocument();
  });

  it('labels manual only when the request and cron match, with no assumed actor', async () => {
    const id = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
    lists.manualRequest = {
      request_id: id,
      cron_id: 'schedule-1',
      requested_at: '2026-09-10T23:59:00Z',
      status: 'succeeded',
      invocation_id: 'execution-1',
      account_id: 'must-not-be-treated-as-actor',
    };
    await mount(`/dashboard/jobs?schedule=schedule-1&cronRequest=${id}`);
    expect(await screen.findByText('Manual (Run now)')).toBeInTheDocument();
    expect(screen.getByText('Requested')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View invocation evidence' })).toHaveAttribute(
      'href',
      '/dashboard/invocations?invocation=execution1'
    );
    expect(screen.queryByText('must-not-be-treated-as-actor')).not.toBeInTheDocument();
    cleanup();
    lists.manualRequest.cron_id = 'another-cron';
    await mount(`/dashboard/jobs?schedule=schedule-1&cronRequest=${id}`);
    expect(
      await screen.findByText('This receipt could not be verified for this cron.')
    ).toBeInTheDocument();
    expect(screen.queryByText('Manual (Run now)')).not.toBeInTheDocument();
  });

  it('does not assume a historic run with no matching receipt was manual', async () => {
    await mount('/dashboard/jobs?schedule=schedule-1&execution=execution-1');
    expect(await screen.findByText('Not recorded')).toBeInTheDocument();
    expect(screen.queryByText('Manual (Run now)')).not.toBeInTheDocument();
  });

  it('shows each run-history start time with the exact time on hover', async () => {
    await mount('/dashboard/jobs?section=scheduled&schedule=schedule-1');
    const row = (await screen.findByRole('button', { name: 'Execution execution-1' })).closest(
      'li'
    )!;

    const started = within(row).getByRole('time');
    expect(started).toHaveAttribute('dateTime', '2026-09-11T00:00:00.000Z');
    expect(started).toHaveAttribute('title', expect.stringContaining('2026'));
    expect(started).toHaveTextContent(/ago$/);
  });

  it('restores workload, run and task from a copied URL, refresh, Back and Forward', async () => {
    const router = await mount('/dashboard/jobs?section=workloads&campaign=handoff');
    await userEvent.click(screen.getByRole('button', { name: 'nightly-export' }));
    await userEvent.click(await screen.findByRole('button', { name: 'run-1' }));
    await userEvent.click(await screen.findByRole('button', { name: 'task 0' }));
    expect(router.state.location.search).toMatchObject({
      job: 'job-1',
      run: 'run-1',
      task: 0,
      campaign: 'handoff',
    });
    const copied = router.state.location.href;
    expect(screen.getByText('export complete')).toBeInTheDocument();
    await act(async () => router.history.back());
    await waitFor(() => expect(screen.queryByText('export complete')).not.toBeInTheDocument());
    await act(async () => router.history.forward());
    expect(await screen.findByText('export complete')).toBeInTheDocument();
    cleanup();
    await mount(copied);
    expect(await screen.findByText('export complete')).toBeInTheDocument();
  });

  it('records schedule and execution selection in history and closes through Back', async () => {
    const router = await mount('/dashboard/jobs?section=scheduled');
    await userEvent.click(screen.getByRole('button', { name: 'Run history for */15 * * * *' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Execution execution-1' }));
    expect(router.state.location.search).toMatchObject({
      schedule: 'schedule-1',
      execution: 'execution-1',
    });
    expect(screen.getByRole('heading', { name: 'Execution execution-1' })).toBeInTheDocument();
    await act(async () => router.history.back());
    await waitFor(() =>
      expect(
        screen.queryByRole('heading', { name: 'Execution execution-1' })
      ).not.toBeInTheDocument()
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('opens on Automations, the first section, unless the URL names another', async () => {
    await mount('/dashboard/jobs');
    const navigation = screen.getByRole('navigation', { name: 'Jobs sections' });
    expect(within(navigation).getAllByRole('link')[0]).toHaveTextContent('Automations');
    expect(within(navigation).getByRole('link', { name: 'Automations' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(screen.getByText('Automations body')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'nightly-export' })).not.toBeInTheDocument();
    cleanup();
    await mount('/dashboard/jobs?section=workloads');
    expect(screen.getByRole('button', { name: 'nightly-export' })).toBeInTheDocument();
  });

  it('keeps a workload link without a section on Workloads after closing it', async () => {
    const router = await mount('/dashboard/jobs?job=job-1');
    expect(screen.getByRole('link', { name: 'Workloads' })).toHaveAttribute('aria-current', 'page');
    await userEvent.click(await screen.findByRole('button', { name: 'run-1' }));
    expect(router.state.location.search).toMatchObject({
      section: 'workloads',
      job: 'job-1',
      run: 'run-1',
    });
  });

  it('restores section and trigger selection through history', async () => {
    const router = await mount('/dashboard/jobs');
    await userEvent.click(screen.getByRole('link', { name: 'Triggers' }));
    await userEvent.click(await screen.findByRole('button', { name: 'orders' }));
    expect(router.state.location.search).toMatchObject({
      section: 'triggers',
      trigger: 'trigger-1',
    });
    expect(screen.getByText('Configuration')).toBeInTheDocument();
    await act(async () => router.history.back());
    await waitFor(() => expect(screen.queryByText('Configuration')).not.toBeInTheDocument());
    await act(async () => router.history.back());
    expect(await screen.findByText('Automations body')).toBeInTheDocument();
    await act(async () => router.history.forward());
    expect(await screen.findByRole('button', { name: 'orders' })).toBeInTheDocument();
  });

  it.each([
    ['job=missing&run=run-1&task=0', 'Workload not found'],
    ['job=job-1&run=missing&task=0', 'Run not found'],
    ['job=job-1&run=run-1&task=9', 'Task not found'],
    ['section=scheduled&schedule=missing', 'Scheduled request not found'],
    ['section=scheduled&schedule=schedule-1&execution=missing', 'Execution not found'],
    ['section=triggers&trigger=missing', 'Trigger not found'],
  ])('falls back safely for unknown IDs: %s', async (search, message) => {
    const router = await mount(`/dashboard/jobs?${search}&campaign=handoff`);
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.queryByText('export complete')).not.toBeInTheDocument();
    expect(router.state.location.search.campaign).toBe('handoff');
  });

  it('validates malformed section and detail parameters without losing unrelated search', async () => {
    const router = await mount(
      '/dashboard/jobs?section=bogus&job=123&run=false&task=-1&campaign=handoff'
    );
    expect(screen.getByRole('link', { name: 'Automations' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(router.state.matches.at(-1)?.search).toMatchObject({ campaign: 'handoff' });
    expect(router.state.matches.at(-1)?.search).toMatchObject({
      task: undefined,
      job: undefined,
      run: undefined,
    });
  });
});
