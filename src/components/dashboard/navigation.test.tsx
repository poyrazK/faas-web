import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
  useRouterState,
} from '@tanstack/react-router';
import { describe, expect, it, vi } from 'vitest';
import { featureFlags } from '@/lib/feature-flags';
import { DashboardShell } from './shell';
import type { Workflow } from '@/lib/mock-data';
import { validateSettingsSearch } from './settings-search';
import type { ReactNode } from 'react';
import { keys, type App } from '@/lib/api/queries';
import type { components } from '@/lib/api/schema';

const app: Workflow = {
  id: 'api',
  name: 'Public API',
  runtime: 'node24',
  memoryMb: 256,
  state: 'running',
  url: 'https://api.example.test',
  invocations24h: 10,
  avgDurationMs: 20,
  coldStartP50Ms: 100,
  errorRatePct: 0,
  lastDeployedAt: 0,
  version: '1',
};

vi.mock('@/lib/store', () => ({ useData: () => ({ workflows: [app] }) }));
vi.mock('@/lib/auth', () => ({
  readWorkspace: () => 'acme',
  useAuth: () => ({
    apiReachable: true,
    refreshAccount: vi.fn(),
    signOut: vi.fn(),
    user: { email: 'operator@example.com', initials: 'OP', name: 'Operator' },
  }),
}));
vi.mock('@/components/sweep-link', () => ({ useSweepNavigate: () => vi.fn() }));
vi.mock('@/components/ui/toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
// The decorative beam injects animated CSS custom properties that jsdom cannot
// parse reliably. Keep the real search, results and router beneath that wrapper.
vi.mock('border-beam', () => ({
  BorderBeam: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

function Page() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return <p data-testid="page">{pathname}</p>;
}

async function renderShell(
  initialEntry = '/dashboard',
  content?: ReactNode,
  queryClient?: QueryClient
) {
  const root = createRootRoute({ component: Outlet });
  const dashboard = createRoute({
    getParentRoute: () => root,
    path: '/dashboard',
    component: () => (
      <DashboardShell>
        {content}
        <Outlet />
      </DashboardShell>
    ),
  });
  const index = createRoute({ getParentRoute: () => dashboard, path: '/', component: Page });
  const page = createRoute({ getParentRoute: () => dashboard, path: '$', component: Page });
  const settings = createRoute({
    getParentRoute: () => dashboard,
    path: 'settings',
    component: Page,
    validateSearch: validateSettingsSearch,
  });
  const router = createRouter({
    routeTree: root.addChildren([dashboard.addChildren([index, settings, page])]),
    history: createMemoryHistory({ initialEntries: [initialEntry] }),
  });
  const client = queryClient ?? new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router as never} />
    </QueryClientProvider>
  );
  await screen.findByTestId('page');
  return router;
}

function attentionClient() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  client.setQueryData<App[]>(keys.apps, [
    {
      id: 'app-api',
      slug: 'api',
      visibility: 'public',
      status: 'active',
      type: 'app',
      ram_mb: 256,
      vcpu: 1,
      cpu_millicores: 250,
      configured_resources: { memory_mb: 256, cpu_millicores: 250 },
      max_concurrency: 1,
      concurrency_per_vm: 80,
      min_instances: 0,
      effective_limits: {
        memory_limit_mb: 256,
        plan_memory_max_mb: 256,
        ephemeral_disk_max_mb: 1024,
        guest_vcpus: 1,
        cpu_limit_millicores: 250,
        plan_cpu_max_millicores: 250,
        cpu_weight: 100,
        max_instances: 1,
        concurrency_per_instance: 80,
        concurrency_queue_depth: 10,
        concurrency_queue_wait_ms: 5000,
        app_request_rate_rps: 10,
        app_request_burst: 20,
        account_request_rate_rpm: 100,
        request_budget_ms: 30000,
        request_budget_max_ms: 30000,
        response_write_timeout_s: 30,
        request_body_max_bytes: 10_485_760,
      },
      build_cache_hit_rate_pct: 0,
      url: 'https://api.example.test',
      manifest: { entrypoint: ['node', 'server.js'], head_wakes: false, crawler_policy: 'wake' },
      autoscale_target_rps: 0,
      autoscale_target_cpu_pct: 0,
    },
  ]);
  // App status is a lifecycle state with no failure value, so the live check
  // that needs attention here is the app's recent failed deployment.
  client.setQueryData<components['schemas']['DeploymentListResponse']>([...keys.deployments, 50], {
    items: [
      {
        id: 'dep-api',
        app_id: 'app-api',
        image_digest: 'sha256:0123',
        kind: 'github',
        status: 'failed',
        created_at: new Date(Date.now() - 60 * 60_000).toISOString(),
      },
    ],
  });
  client.setQueryData<components['schemas']['UsageSummaryResponse']>(keys.usageSummary, {
    month: '2026-10',
    used_gb_hours: 45,
    included_gb_hours: 50,
    overage_gb_hours: 0,
    overage_cents: 0,
  });
  return client;
}

describe('global Needs attention dropdown', () => {
  it('opens live attention checks from a non-overview page and restores focus on Escape', async () => {
    const user = userEvent.setup();
    await renderShell('/dashboard/usage', undefined, attentionClient());
    expect(screen.queryByRole('region', { name: 'Needs attention' })).not.toBeInTheDocument();
    const trigger = screen.getByRole('button', { name: 'Needs attention' });
    await user.click(trigger);
    const dialog = screen.getByRole('dialog', { name: 'Needs attention' });
    expect(dialog).not.toHaveAttribute('aria-modal', 'true');
    expect(document.body.style.overflow).not.toBe('hidden');
    expect(screen.queryByRole('button', { name: 'Close dialog' })).not.toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: 'View deployment dep-api' })).toHaveAttribute(
      'href',
      '/dashboard/releases/dep-api'
    );
    expect(within(dialog).getByRole('link', { name: 'Review usage' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Needs attention' })).not.toBeInTheDocument()
    );
    expect(trigger).toHaveFocus();
  });

  it('dismisses the dropdown when an investigation link navigates to the failed deployment', async () => {
    const user = userEvent.setup();
    const router = await renderShell('/dashboard', undefined, attentionClient());
    await user.click(screen.getByRole('button', { name: 'Needs attention' }));
    await user.click(screen.getByRole('link', { name: 'View deployment dep-api' }));
    await waitFor(() => expect(router.state.location.href).toBe('/dashboard/releases/dep-api'));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Needs attention' })).not.toBeInTheDocument()
    );
  });

  it('can close and reopen checks using the dropdown close button', async () => {
    const user = userEvent.setup();
    await renderShell('/dashboard', undefined, attentionClient());
    const trigger = screen.getByRole('button', { name: 'Needs attention' });
    await user.click(trigger);
    await user.click(
      within(screen.getByRole('dialog', { name: 'Needs attention' })).getByRole('button', {
        name: 'Close',
      })
    );
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Needs attention' })).not.toBeInTheDocument()
    );
    await user.click(trigger);
    expect(screen.getByRole('dialog', { name: 'Needs attention' })).toBeInTheDocument();
  });

  it('toggles the dropdown closed on a second click of the Needs attention button', async () => {
    const user = userEvent.setup();
    await renderShell('/dashboard', undefined, attentionClient());
    const trigger = screen.getByRole('button', { name: 'Needs attention' });
    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await user.click(trigger);
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Needs attention' })).not.toBeInTheDocument()
    );
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('dismisses on an outside click without blocking the underlying page', async () => {
    const user = userEvent.setup();
    await renderShell('/dashboard', <button type="button">Page action</button>, attentionClient());
    await user.click(screen.getByRole('button', { name: 'Needs attention' }));
    const action = screen.getByRole('button', { name: 'Page action' });
    await user.click(action);
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Needs attention' })).not.toBeInTheDocument()
    );
    expect(action).toHaveFocus();
  });
});

/**
 * Every rail row, in order — hubs and the sections nested under them.
 *
 * Consolidating pages into hubs must not consolidate navigation: a destination
 * that exists only after guessing which hub owns it is a destination nobody
 * finds. This list is the contract that the second level stays visible.
 */
/** The rail before a project is chosen: the way in, and the account's pages at its foot. */
const RAIL = [
  'Overview',
  'Projects',
  'Sandbox jobs',
  'Usage',
  'Spending limits',
  'Invoices',
  'Plans',
  // Held back by the `agents` build flag; tests build with it off.
  ...(featureFlags.agents ? ['Agents'] : []),
  'Audit log',
  'Support',
  'Settings',
];

/** The rail on a project page (here across all apps): led by the way back out. */
const PROJECT_RAIL = [
  'Back to Overview',
  'Releases',
  'Jobs',
  'Instances',
  'Object storage',
  'Postgres',
  'Domains',
  'Edge rules',
  'Events',
  'Integrations',
  'Customers',
  'Analytics',
  'Invocations',
];

/**
 * Hubs that disclose a group rather than link to one.
 *
 * Their landing page rides along as the group's first child, which is what lets
 * the parent be a button: the router marks every active link
 * `aria-current="page"` last and unconditionally, so a second link to the same
 * URL would be a second current page that no prop can suppress.
 */
const RAIL_PARENTS = ['Billing'];

/** The project rail's headings and the links filed under each, in order. */
const RAIL_GROUP_ROWS: Record<string, string[]> = {
  Compute: ['Releases', 'Jobs', 'Instances'],
  Storage: ['Object storage', 'Postgres'],
  Networking: ['Domains', 'Edge rules'],
  Messaging: ['Events', 'Integrations'],
  Monetize: ['Customers'],
  Observe: ['Analytics', 'Invocations'],
};

/** The rows under one rail heading: the wrapper that holds the heading and its list. */
function railGroup(main: HTMLElement, title: string) {
  // A heading may carry a note after its name ("Storage · shared").
  const heading = within(main).getByText(new RegExp(`^${title}`), { selector: 'p' });
  return within(heading.parentElement!.parentElement!);
}

/**
 * Where a hub's sections live. They are rail rows for every hub but Settings,
 * whose eight `?section=` panels stay the page's own tabs.
 */
function sectionsNav(hub: string) {
  return screen.getByRole('navigation', {
    name: hub === 'Settings' ? 'Settings sections' : 'Main',
  });
}
const GROUPS = [
  {
    hub: 'Billing',
    anchor: '/dashboard/usage',
    links: [
      ['Usage', '/dashboard/usage'],
      ['Spending limits', '/dashboard/limits'],
      ['Invoices', '/dashboard/invoices'],
      ['Plans', '/dashboard/plans'],
    ],
  },
  {
    hub: 'Settings',
    anchor: '/dashboard/settings',
    links: [
      ['General', '/dashboard/settings?section=general'],
      ['Organization', '/dashboard/settings?section=organization'],
      ['Members', '/dashboard/settings?section=members'],
      ['API keys', '/dashboard/settings?section=api-keys'],
      ['Security', '/dashboard/settings?section=security'],
      ['Integrations', '/dashboard/settings?section=integrations'],
      ['Platform limits', '/dashboard/settings?section=platform-limits'],
      ['Data and privacy', '/dashboard/settings?section=data-and-privacy'],
    ],
  },
];

describe('dashboard navigation foundation', () => {
  it('shows the project menu on project pages, grouped, with a way back out', async () => {
    await renderShell('/dashboard/releases');
    const main = screen.getByRole('navigation', { name: 'Main' });
    expect(
      within(main)
        .getAllByRole('link')
        .map((link) => link.getAttribute('aria-label') ?? link.textContent)
    ).toEqual(PROJECT_RAIL);
    for (const [title, rows] of Object.entries(RAIL_GROUP_ROWS))
      expect(
        railGroup(main, title)
          .getAllByRole('link')
          .map((link) => link.textContent)
      ).toEqual(rows);
    expect(within(main).getByText(/^Storage/, { selector: 'p' })).toHaveTextContent('shared');
    expect(within(main).getByRole('link', { name: 'Back to Overview' })).toHaveAttribute(
      'href',
      '/dashboard'
    );
  });

  it('takes the logo to the account Overview, leaving the project, not the landing page', async () => {
    const router = await renderShell('/dashboard/releases?project=shop&env=staging');
    const logo = screen.getByRole('link', { name: 'Gregale — go to Overview' });
    expect(logo).toHaveAttribute('href', '/dashboard');
    await userEvent.click(logo);
    await waitFor(() => expect(screen.getByTestId('page').textContent).toBe('/dashboard'));
    expect(router.state.location.search).not.toHaveProperty('project');
    expect(router.state.location.search).not.toHaveProperty('env');
  });

  it('keeps the environment on the way back to the project overview', async () => {
    await renderShell('/dashboard/releases?project=shop&env=staging');
    const main = screen.getByRole('navigation', { name: 'Main' });
    const home = within(main).getByRole('link', { name: 'Project overview' });
    expect(home.getAttribute('href')).toContain('env=staging');
    // Leaving the project still drops it.
    expect(
      within(main).getByRole('link', { name: 'Back to Overview' }).getAttribute('href')
    ).not.toContain('env=');
  });

  it('keeps every account destination visible before a project, desktop and mobile', async () => {
    await renderShell();
    const main = screen.getByRole('navigation', { name: 'Main' });
    expect(
      within(main)
        .getAllByRole('link')
        .map((link) => link.getAttribute('aria-label') ?? link.textContent)
    ).toEqual(RAIL);
    for (const parent of RAIL_PARENTS) {
      expect(within(main).queryByRole('link', { name: parent })).toBeNull();
      expect(within(main).getByRole('button', { name: parent })).toHaveAttribute(
        'aria-expanded',
        'true'
      );
    }
    expect(within(main).getByRole('link', { name: 'Overview' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(main.querySelectorAll('[aria-current="page"]')).toHaveLength(1);

    await userEvent.click(screen.getByRole('button', { name: 'Open navigation' }));
    const drawer = screen.getByRole('dialog', { name: 'Navigation' });
    const mobile = within(drawer).getByRole('navigation', { name: 'Main' });
    expect(
      within(mobile)
        .getAllByRole('link')
        .map((link) => link.textContent)
    ).toEqual(RAIL);
    await userEvent.click(within(mobile).getByRole('link', { name: 'Projects' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Navigation' })).not.toBeInTheDocument()
    );
    expect(screen.getByTestId('page')).toHaveTextContent('/dashboard/projects');
  });

  it('marks Analytics as the sole active destination and names its breadcrumb', async () => {
    await renderShell('/dashboard/analytics');
    const main = screen.getByRole('navigation', { name: 'Main' });
    expect(within(main).getByRole('link', { name: 'Analytics' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(main.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(breadcrumb).getByText('Analytics')).toHaveAttribute('aria-current', 'page');
  });

  it('shuts a disclosure, remembers it, and leaves the rest of the rail open', async () => {
    await renderShell();
    const main = screen.getByRole('navigation', { name: 'Main' });
    const billing = within(main).getByRole('button', { name: 'Billing' });

    expect(within(main).getByRole('link', { name: 'Invoices' })).toBeInTheDocument();
    await userEvent.click(billing);
    expect(billing).toHaveAttribute('aria-expanded', 'false');
    // The panel collapses on an exit animation, so the rows leave the document
    // when it finishes rather than on the click. aria-expanded flips at once,
    // which is what assistive tech reads.
    await waitFor(() => expect(within(main).queryByRole('link', { name: 'Invoices' })).toBeNull());
    // Shutting Billing must not touch the rows around it.
    expect(within(main).getByRole('link', { name: 'Settings' })).toBeInTheDocument();

    // Stored as the closed set, so a hub nobody has shut stays open — including
    // one that does not exist yet.
    expect(JSON.parse(window.localStorage.getItem('gregale.sidebar.closedGroups') ?? '[]')).toEqual(
      ['/dashboard/usage']
    );

    await userEvent.click(billing);
    expect(billing).toHaveAttribute('aria-expanded', 'true');
    await waitFor(() =>
      expect(within(main).getByRole('link', { name: 'Invoices' })).toBeInTheDocument()
    );
    expect(JSON.parse(window.localStorage.getItem('gregale.sidebar.closedGroups') ?? '[]')).toEqual(
      []
    );
  });

  it('ignores closed-group entries saved by the previous rail', async () => {
    // Data, Observe and Projects were disclosures before the regroup. A reader
    // who shut one must not lose rows that are plain links now.
    window.localStorage.setItem(
      'gregale.sidebar.closedGroups',
      JSON.stringify(['/dashboard/storage', '/dashboard/debug', '/dashboard/projects'])
    );
    await renderShell();
    const main = screen.getByRole('navigation', { name: 'Main' });
    expect(
      within(main)
        .getAllByRole('link')
        .map((link) => link.textContent)
    ).toEqual(RAIL);
    expect(within(main).getByRole('button', { name: 'Billing' })).toHaveAttribute(
      'aria-expanded',
      'true'
    );
  });

  it('keeps every top-level row reachable by name in the collapsed rail', async () => {
    window.localStorage.setItem('gregale.sidebar.collapsed', '1');
    await renderShell();
    const main = screen.getByRole('navigation', { name: 'Main' });
    expect(main.closest('aside')).toHaveClass('w-16');
    // Collapsed, labels move to aria-label and the second level folds away.
    expect(
      within(main)
        .getAllByRole('link')
        .map((link) => link.getAttribute('aria-label'))
    ).toEqual(
      RAIL.filter((label) => !['Usage', 'Spending limits', 'Invoices', 'Plans'].includes(label))
    );
    expect(within(main).getByRole('button', { name: 'Billing' })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
  });

  it.each(GROUPS)(
    'keeps every $hub destination accessible and marks its hub active',
    async ({ hub, anchor, links }) => {
      await renderShell(anchor);
      const user = userEvent.setup();
      for (const [label, path] of links) {
        const link = within(sectionsNav(hub)).getByRole('link', { name: label });
        expect(link).toHaveAttribute('href', path);
        await user.click(link);
        await waitFor(() =>
          expect(screen.getByTestId('page').textContent).toBe(path.split('?')[0])
        );
        expect(within(sectionsNav(hub)).getByRole('link', { name: label })).toHaveAttribute(
          'aria-current',
          'page'
        );
        // One marker, on the page itself. Marking the hub too would leave a
        // screen reader with two current pages and no way to tell them apart.
        const main = screen.getByRole('navigation', { name: 'Main' });
        expect(main.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
      }
    }
  );

  it('keeps the app sections strip on per-app pages beside the project menu', async () => {
    await renderShell('/dashboard/logs');
    const sections = screen.getByRole('navigation', { name: 'App sections' });
    for (const [label, path] of [
      ['Logs', 'logs'],
      ['Routes', 'routes'],
      ['Upstreams', 'upstreams'],
      ['Edge rules', 'edge-rules'],
      ['OpenAPI', 'openapi'],
    ]) {
      expect(within(sections).getByRole('link', { name: label })).toHaveAttribute(
        'href',
        `/dashboard/${path}`
      );
    }
    const main = screen.getByRole('navigation', { name: 'Main' });
    // Logs has no rail row, so nothing in the project menu claims the page.
    expect(main.querySelectorAll('[aria-current="page"]')).toHaveLength(0);

    await userEvent.click(within(sections).getByRole('link', { name: 'Edge rules' }));
    await waitFor(() =>
      expect(screen.getByTestId('page')).toHaveTextContent('/dashboard/edge-rules')
    );
    // Edge rules is a project menu row now, and it lights.
    expect(within(main).getByRole('link', { name: 'Edge rules' })).toHaveAttribute(
      'aria-current',
      'page'
    );
  });

  it.each([
    ['/dashboard/instances', 'Instances'],
    ['/dashboard/postgres', 'Postgres'],
  ])('lights %s as its own rail row', async (path, label) => {
    await renderShell(path);
    const main = screen.getByRole('navigation', { name: 'Main' });
    expect(within(main).getByRole('link', { name: label })).toHaveAttribute('aria-current', 'page');
    expect(main.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
    expect(screen.queryByRole('navigation', { name: 'App sections' })).not.toBeInTheDocument();
  });

  it('uses link keyboard navigation and restores hub selection with browser Back', async () => {
    const router = await renderShell('/dashboard/storage');
    const user = userEvent.setup();
    const sections = screen.getByRole('navigation', { name: 'Main' });
    const storage = within(sections).getByRole('link', { name: 'Object storage' });
    storage.focus();
    await user.tab();
    expect(within(sections).getByRole('link', { name: 'Postgres' })).toHaveFocus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard/postgres'));
    await act(async () => router.history.back());
    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard/storage'));
    expect(within(sections).getByRole('link', { name: 'Object storage' })).toHaveAttribute(
      'aria-current',
      'page'
    );
  });

  it('keeps a primary link focused when focusing the collapsed rail expands it', async () => {
    window.localStorage.setItem('gregale.sidebar.collapsed', '1');
    const router = await renderShell('/dashboard/releases');
    const main = screen.getByRole('navigation', { name: 'Main' });
    await act(async () => within(main).getByRole('link', { name: 'Jobs' }).focus());
    const jobs = within(main).getByRole('link', { name: 'Jobs' });
    expect(jobs).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard/jobs'));
  });

  it('collapses immediately when the toggle is clicked inside a hovered rail', async () => {
    await renderShell();
    const toggle = screen.getByRole('button', { name: 'Collapse sidebar' });
    const rail = toggle.closest('aside')!;
    await userEvent.hover(rail);
    await userEvent.click(toggle);
    expect(rail).toHaveClass('w-16');
    expect(toggle).toHaveFocus();
    expect(window.localStorage.getItem('gregale.sidebar.collapsed')).toBe('1');
  });

  it('honors keyboard collapse while focus is inside the rail', async () => {
    await renderShell();
    const main = screen.getByRole('navigation', { name: 'Main' });
    await act(async () => within(main).getByRole('link', { name: 'Invoices' }).focus());
    await userEvent.keyboard('{Control>}b{/Control}');
    expect(main.closest('aside')).toHaveClass('w-16');
    expect(within(main).getByRole('button', { name: 'Billing' })).toHaveFocus();
    expect(within(main).queryByRole('link', { name: 'Invoices' })).not.toBeInTheDocument();
  });

  it('keeps disclosure triggers mounted and focused while the compact rail expands', async () => {
    window.localStorage.setItem('gregale.sidebar.collapsed', '1');
    await renderShell();
    const main = screen.getByRole('navigation', { name: 'Main' });
    const billing = within(main).getByRole('button', { name: 'Billing' });
    await act(async () => billing.focus());
    expect(billing).toHaveFocus();
    expect(billing).toBe(within(main).getByRole('button', { name: 'Billing' }));
    expect(main.closest('aside')).toHaveClass('w-56');
    expect(window.localStorage.getItem('gregale.sidebar.collapsed')).toBe('1');
  });

  it('preserves search and hash state when the current section is reselected', async () => {
    const router = await renderShell('/dashboard/storage?q=assets&campaign=handoff#buckets');
    const link = within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', {
      name: 'Object storage',
    });
    await userEvent.click(link);
    expect(router.state.location.href).toBe('/dashboard/storage?q=assets&campaign=handoff#buckets');
  });

  it('names a rail row once in its breadcrumb', async () => {
    await renderShell('/dashboard/debug');
    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    // Observe is a heading now, not a hub, so it is not a crumb.
    expect(within(breadcrumb).queryByText('Observe')).not.toBeInTheDocument();
    expect(within(breadcrumb).getByText('Debugger')).toHaveAttribute('aria-current', 'page');
    expect(breadcrumb.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
  });

  it('names the Releases page once, as its own title does', async () => {
    await renderShell('/dashboard/releases');
    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(breadcrumb).getByText('Releases')).toHaveAttribute('aria-current', 'page');
    expect(within(breadcrumb).queryByText('Deployments')).not.toBeInTheDocument();
  });

  it('trails a release page through its app and Deployments', async () => {
    await renderShell('/dashboard/apps/api/releases/dep-1');
    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(breadcrumb).getByRole('link', { name: 'Deployments' })).toHaveAttribute(
      'href',
      '/dashboard/apps/api?tab=Deployments'
    );
    expect(within(breadcrumb).getByText('Release')).toHaveAttribute('aria-current', 'page');
    expect(breadcrumb.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
  });

  it('preserves a Projects bookmark when its primary destination is reselected', async () => {
    const router = await renderShell('/dashboard/projects?q=api#list');
    const link = within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', {
      name: 'Projects',
    });
    expect(link).toHaveAttribute('href', '/dashboard/projects?q=api#list');
    await userEvent.click(link);
    expect(router.state.location.href).toBe('/dashboard/projects?q=api#list');
  });

  it('swaps the rail for the app’s own sections on an app page', async () => {
    await renderShell('/dashboard/apps/api');
    const [rail] = screen.getAllByRole('navigation', { name: 'App' });
    expect(within(rail).getByRole('link', { name: 'Overview' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(within(rail).getByRole('link', { name: 'Logs' })).toHaveAttribute(
      'href',
      '/dashboard/apps/api?tab=Logs'
    );
    expect(screen.queryByRole('navigation', { name: 'Main' })).toBeNull();
  });

  it.each(['/dashboard/apps', '/dashboard/apps/'])(
    'omits app sections from the All apps page at %s',
    async (path) => {
      await renderShell(path);
      expect(screen.queryByText('App sections', { selector: 'summary' })).not.toBeInTheDocument();
      expect(screen.queryByRole('navigation', { name: 'App sections' })).not.toBeInTheDocument();
    }
  );

  it('keeps saved legacy page commands available as recent commands', async () => {
    window.localStorage.setItem(
      'gregale.palette.recent',
      JSON.stringify(['nav-/dashboard/builds', 'nav-app-logs'])
    );
    await renderShell();
    await userEvent.keyboard('{Control>}k{/Control}');
    await screen.findByRole('combobox', { name: 'Search commands' });
    expect(screen.getByText('Recent', { exact: true })).toBeInTheDocument();
    const options = screen.getAllByRole('option');
    expect(options.slice(0, 2).map((option) => option.textContent)).toEqual(['Builds', 'Logs']);
  });

  it('drops saved commands for removed hub aliases and keeps the rest', async () => {
    // "Data" and "Observe" were hub aliases with their own ids. Their pages are
    // still listed, under their own names.
    window.localStorage.setItem(
      'gregale.palette.recent',
      JSON.stringify([
        'hub-/dashboard/storage',
        'hub-/dashboard/debug',
        'nav-/dashboard/storage',
        'nav-/dashboard/templates',
      ])
    );
    await renderShell();
    await userEvent.keyboard('{Control>}k{/Control}');
    await screen.findByRole('combobox', { name: 'Search commands' });
    const options = screen.getAllByRole('option').map((option) => option.textContent);
    expect(options.slice(0, 2)).toEqual(['Object storage', 'Templates']);
    expect(options).not.toContain('Data');
    expect(options).not.toContain('Observe');
  });

  it('restores saved Team and Keys commands as canonical Settings destinations', async () => {
    window.localStorage.setItem(
      'gregale.palette.recent',
      JSON.stringify(['nav-/dashboard/team', 'nav-/dashboard/keys'])
    );
    const router = await renderShell();
    await userEvent.keyboard('{Control>}k{/Control}');
    await screen.findByRole('combobox', { name: 'Search commands' });
    expect(
      screen
        .getAllByRole('option')
        .slice(0, 2)
        .map((option) => option.textContent)
    ).toEqual(['Members', 'API keys']);
    await userEvent.click(screen.getAllByRole('option')[0]);
    await waitFor(() => expect(router.state.location.search).toEqual({ section: 'members' }));
  });

  it('retains the selected organization, key scope, extra search and hash between Settings palette commands', async () => {
    const router = await renderShell(
      '/dashboard/settings?section=organization&org=bravo&scope=organization&campaign=handoff#details'
    );
    for (const [label, section] of [
      ['Members', 'members'],
      ['API keys', 'api-keys'],
    ]) {
      await userEvent.keyboard('{Control>}k{/Control}');
      await userEvent.type(await screen.findByRole('combobox', { name: 'Search commands' }), label);
      await userEvent.click(
        within(screen.getByRole('dialog', { name: 'Command palette' })).getByRole('option', {
          name: label,
        })
      );
      await waitFor(() =>
        expect(router.state.location.search).toEqual({
          section,
          org: 'bravo',
          scope: 'organization',
          campaign: 'handoff',
        })
      );
      expect(router.state.location.pathname).toBe('/dashboard/settings');
      expect(router.state.location.hash).toBe('details');
      await waitFor(() =>
        expect(screen.queryByRole('combobox', { name: 'Search commands' })).not.toBeInTheDocument()
      );
    }
    await act(async () => router.history.back());
    await waitFor(() => expect(router.state.location.search.section).toBe('members'));
    expect(router.state.location.search.org).toBe('bravo');
    expect(router.state.location.hash).toBe('details');
    await act(async () => router.history.forward());
    await waitFor(() => expect(router.state.location.search.section).toBe('api-keys'));
    expect(router.state.location.search.scope).toBe('organization');
  });

  it('keeps Settings scope and the anchor when using the compact section picker', async () => {
    const router = await renderShell(
      '/dashboard/settings?section=organization&org=bravo&scope=organization&campaign=handoff#details'
    );

    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: 'Settings section' }),
      'members'
    );

    await waitFor(() =>
      expect(router.state.location.search).toEqual({
        section: 'members',
        org: 'bravo',
        scope: 'organization',
        campaign: 'handoff',
      })
    );
    expect(router.state.location.hash).toBe('details');
  });

  it('does not copy another route search or hash into a Settings palette destination', async () => {
    const router = await renderShell(
      '/dashboard/jobs?org=foreign&scope=organization&campaign=jobs&q=retry#tasks'
    );
    await userEvent.keyboard('{Control>}k{/Control}');
    await userEvent.type(
      await screen.findByRole('combobox', { name: 'Search commands' }),
      'Members'
    );
    await userEvent.click(
      screen.getAllByRole('option').find((option) => option.textContent === 'Members')!
    );
    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard/settings'));
    expect(router.state.location.search).toEqual({ section: 'members' });
    expect(router.state.location.hash).toBe('');
  });

  it.each([
    ['/dashboard/builds', 'Releases', 'Builds', '/dashboard/releases'],
    ['/dashboard/team', 'Settings', 'Team', '/dashboard/settings'],
    ['/dashboard/apps/api', 'Projects', 'Public API', '/dashboard/projects'],
    ['/dashboard/apps/missing', 'Projects', 'App', '/dashboard/projects'],
    ['/dashboard/apps/new', 'Projects', 'New app', '/dashboard/projects'],
    ['/dashboard/support/ticket', 'Support', 'Conversation', '/dashboard/support?scope=personal'],
    [
      '/dashboard/orgs/acme-corp/support/ticket',
      'Support',
      'Conversation',
      '/dashboard/orgs/acme-corp/support',
    ],
  ])(
    'shows a linked parent hub and meaningful current breadcrumb at %s',
    async (path, hub, current, anchor) => {
      await renderShell(path);
      const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
      expect(within(breadcrumb).getByRole('link', { name: hub })).toHaveAttribute('href', anchor);
      expect(within(breadcrumb).getByText(current, { exact: true })).toHaveAttribute(
        'aria-current',
        'page'
      );
    }
  );

  it('names apps consistently in the palette and keeps app action deep links', async () => {
    const router = await renderShell();
    const user = userEvent.setup();
    await user.keyboard('{Control>}k{/Control}');
    const input = await screen.findByRole('combobox', { name: 'Search commands' });
    expect(input).toHaveAttribute(
      'placeholder',
      'Search apps, deployments, domains, keys, or invocation IDs…'
    );
    expect(screen.queryByText('Workflows', { exact: true })).not.toBeInTheDocument();
    await user.type(input, 'Tail logs');
    const command = screen
      .getAllByRole('option')
      .find((option) => option.textContent === 'Tail logs — Public API');
    expect(command).toBeDefined();
    await user.click(command!);
    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard/apps/api'));
    expect(router.state.location.search).toEqual({ tab: 'Logs' });
  });

  it.each([
    ['Observe', ['Analytics', 'Invocations', 'Audit log']],
    ['Networking', ['Domains']],
    ['Storage', ['Object storage', 'Postgres']],
  ])('finds the pages filed under %s from the command palette', async (heading, labels) => {
    await renderShell();
    const user = userEvent.setup();
    await user.keyboard('{Control>}k{/Control}');
    await user.type(await screen.findByRole('combobox', { name: 'Search commands' }), heading);
    const options = screen.queryAllByRole('option').map((option) => option.textContent);
    expect(options).toEqual(expect.arrayContaining(labels));
    // The heading is a search term, not a destination, and never shows as text.
    expect(options).not.toContain(heading);
  });

  it.each([
    ['Releases', '/dashboard/releases'],
    ['Analytics', '/dashboard/analytics'],
    ['Builds', '/dashboard/builds'],
    ['Object storage', '/dashboard/storage'],
    ['Debugger', '/dashboard/debug'],
    ['Instances', '/dashboard/instances'],
    ['Templates', '/dashboard/templates'],
    ['Import', '/dashboard/import'],
    ['Billing', '/dashboard/usage'],
  ])('opens %s from the command palette without duplicate results', async (label, path) => {
    const router = await renderShell();
    const user = userEvent.setup();
    await user.keyboard('{Control>}k{/Control}');
    const input = await screen.findByRole('combobox', { name: 'Search commands' });
    await user.type(input, label);
    const options = screen
      .queryAllByRole('option')
      .filter((option) => option.textContent === label);
    expect(options).toHaveLength(1);
    await user.click(options[0]);
    await waitFor(() => expect(router.state.location.pathname).toBe(path));
  });
});

it('marks only the selected app section current on a deep link', async () => {
  await renderShell('/dashboard/apps/api?tab=Runtime');
  const rail = screen.getByRole('navigation', { name: 'App' });
  const current = within(rail).getAllByRole('link', { current: 'page' });
  expect(current).toHaveLength(1);
  expect(current[0]).toHaveTextContent('Runtime');
});
