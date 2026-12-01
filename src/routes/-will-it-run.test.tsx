import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { components } from '@/lib/api/schema';
import { MIN_TRANSITION_MS, Route as WillItRun } from './will-it-run';
import { spyApi } from '@/test/api';

type Report = components['schemas']['PreflightReport'];

/**
 * The page holds the result behind the transition on purpose, so assertions on
 * a verdict have to outlast that hold. Derived from the constant rather than
 * hard-coded: a longer transition must not silently push the suite past
 * waitFor's 1000ms default and start flaking on a loaded runner.
 */
const settleTimeout = { timeout: MIN_TRANSITION_MS + 2000 };

const budgets: Report['plan_budgets'] = [
  {
    plan: 'hobby',
    ram_mb: 256,
    billed_ram_mb: 264,
    included_running_minutes: 11636,
    included_gb_hours: 50,
    price_millicents: 900_000,
    overage_millicents_per_gb_hour: 1_000,
  },
];

function reportWith(verdict: Report['verdict']): Report {
  return {
    source: { owner: 'gregale', repo: 'api' },
    commit_sha: '0123456789abcdef0123456789abcdef01234567',
    verdict,
    plan_budgets: budgets,
    checked_at: '2026-09-21T10:00:00Z',
  };
}

async function renderPage(search: string) {
  const root = createRootRoute({ component: Outlet });
  const route = createRoute({
    getParentRoute: () => root,
    path: 'will-it-run',
    component: WillItRun.options.component,
    validateSearch: WillItRun.options.validateSearch,
  });
  const router = createRouter({
    routeTree: root.addChildren([route]),
    history: createMemoryHistory({ initialEntries: [`/will-it-run${search}`] }),
  });
  await router.load();
  await act(async () => {
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}
      >
        <RouterProvider router={router} />
      </QueryClientProvider>
    );
  });
}

function mockReport(report: Report) {
  spyApi('GET').mockImplementation(
    async () => ({ data: report, response: new Response(null, { status: 200 }) }) as never
  );
}

function mockProblem(code: string, status: number) {
  const body = { type: 'about:blank', title: 'Problem', status, code };
  spyApi('GET').mockImplementation(
    async () =>
      ({
        error: body,
        response: new Response(JSON.stringify(body), {
          status,
          headers: { 'content-type': 'application/problem+json' },
        }),
      }) as never
  );
}

beforeEach(() => {
  vi.restoreAllMocks();
});

afterEach(() => {
  cleanup();
});

describe('will-it-run', () => {
  it('asks for a repository when nothing has been checked', async () => {
    await renderPage('');
    expect(screen.getByPlaceholderText('github.com/owner/repo')).toBeInTheDocument();
  });

  it('shows all six public guide and source pairs without starting a check', async () => {
    const get = spyApi('GET');
    await renderPage('');
    expect(
      screen.getByRole('region', { name: 'Deployment guides and runnable examples' })
    ).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /^Read guide:/ })).toHaveLength(8);
    expect(screen.getAllByRole('link', { name: /^View source on GitHub:/ })).toHaveLength(8);
    expect(
      screen.getByRole('link', { name: 'Read guide: Use Python packages in n8n Cloud' })
    ).toHaveAttribute('href', '/articles/n8n-cloud-python-libraries-fastapi');
    expect(
      screen.getByRole('link', { name: 'View source on GitHub: Use Python packages in n8n Cloud' })
    ).toHaveAttribute('href', 'https://github.com/gregale-dev/n8n-python-pdf-fastapi');
    expect(get).not.toHaveBeenCalled();
  });

  it('offers a read-only Supabase planning entry', async () => {
    const get = spyApi('GET');
    await renderPage('?intent=supabase');
    expect(screen.getByRole('heading', { name: 'Connect Supabase' })).toBeInTheDocument();
    expect(screen.getByText(/No database password or Supabase key/)).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });

  it('separates the Supabase signals from runtime proof and deployment blockers', async () => {
    mockReport(
      reportWith({
        level: 'red',
        profile: { framework: 'oci' },
        findings: [
          {
            code: 'supabase_auth',
            level: 'green',
            title: 'Supabase Auth',
            detail: 'Auth usage was found.',
            remedy: 'Keep Supabase Auth and check the access policies.',
            sources: ['src/auth.ts'],
          },
          {
            code: 'durable_disk',
            level: 'red',
            title: 'Durable volume required',
            detail: 'Dockerfile declares a volume.',
          },
        ],
      })
    );
    await renderPage('?intent=supabase&source=gregale/api');
    await waitFor(() => {
      expect(screen.getByText('Runtime verification: not run')).toBeInTheDocument();
    }, settleTimeout);
    expect(screen.getAllByText('Supabase Auth')).toHaveLength(1);
    expect(screen.getByText('src/auth.ts')).toBeInTheDocument();
    expect(screen.getByText('Durable volume required')).toBeInTheDocument();
    expect(screen.queryByText('Deploy this commit')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Run the two-user access check' })).toHaveAttribute(
      'href',
      '/articles/host-python-fastapi-with-supabase#4-verify-that-two-users-see-different-results'
    );
  });

  it('does not infer Supabase support from an empty result', async () => {
    mockReport(reportWith({ level: 'green', profile: { framework: 'express' } }));
    await renderPage('?intent=supabase&source=gregale/api');
    await waitFor(() => {
      expect(screen.getByText(/No Supabase signals were returned/)).toBeInTheDocument();
    }, settleTimeout);
    expect(screen.getByText('Runtime verification: not run')).toBeInTheDocument();
    expect(screen.queryByText('Deploy this commit')).not.toBeInTheDocument();
  });

  // The honest "no" is the feature: a blocker must name what stops the app and
  // what to do about it, not just refuse.
  it('names the blocker and its remedy when the app cannot run', async () => {
    mockReport(
      reportWith({
        level: 'red',
        profile: { framework: 'oci', port: 8080 },
        findings: [
          {
            code: 'durable_local_disk',
            level: 'red',
            title: 'Expects durable local disk',
            detail: 'The Dockerfile declares a VOLUME.',
            remedy: 'Move persistent state to object storage.',
            sources: ['Dockerfile'],
          },
        ],
      })
    );

    await renderPage('?source=gregale/api');
    expect(
      screen.queryByRole('region', { name: 'Deployment guides and runnable examples' })
    ).not.toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText("This won't run here.")).toBeInTheDocument();
    }, settleTimeout);
    expect(screen.getByText('Expects durable local disk')).toBeInTheDocument();
    expect(screen.getByText('Move persistent state to object storage.')).toBeInTheDocument();
    expect(screen.getByText('Dockerfile')).toBeInTheDocument();
  });

  // Cost is reported as what a plan includes, never as a guess at the app's
  // memory use, so the running-time allowance has to reach the page.
  it('reports each plan allowance as running time when the app runs', async () => {
    mockReport(
      reportWith({
        level: 'green',
        profile: { framework: 'express', start_command: 'npm run start', port: 3000 },
      })
    );

    await renderPage('?source=gregale/api');

    await waitFor(() => {
      expect(screen.getByText('This should run as it is.')).toBeInTheDocument();
    }, settleTimeout);
    expect(screen.getByText('npm run start')).toBeInTheDocument();
    // 11,636 included minutes is 194 hours of running time.
    expect(screen.getByText('194 h')).toBeInTheDocument();
  });

  // The verdict is held behind the transition on purpose. A cached answer
  // returns near-instantly, and without the floor the decode would flash and
  // vanish — which reads as a glitch rather than as a transition.
  it('holds the verdict behind the transition while checking', async () => {
    mockReport(reportWith({ level: 'green', profile: { framework: 'express' } }));

    await renderPage('?source=gregale/api');

    expect(screen.getByText(/Reading gregale\/api/)).toBeInTheDocument();
    expect(screen.queryByText('This should run as it is.')).not.toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('This should run as it is.')).toBeInTheDocument();
    }, settleTimeout);
    expect(screen.queryByText(/Reading gregale\/api/)).not.toBeInTheDocument();
  });

  // Errors are branched on the stable code, never the prose or the status.
  it('explains a private repository without claiming it does not exist', async () => {
    mockProblem('preflight_repo_not_found', 404);

    await renderPage('?source=gregale/private');

    await waitFor(() => {
      expect(screen.getByText(/may be private/i)).toBeInTheDocument();
    }, settleTimeout);
  });
});
