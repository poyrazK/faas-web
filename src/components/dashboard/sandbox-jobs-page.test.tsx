import type { ReactNode } from 'react';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SandboxJob } from '@/lib/api/sandbox-jobs';
import { problem, renderWithProviders, routeApi, type Handlers } from '@/test/monetization';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, params }: { children: ReactNode; params: { jobId: string } }) => (
    <a href={`/dashboard/sandbox-jobs/${params.jobId}`}>{children}</a>
  ),
}));

const { SandboxJobsPage, triggerLines } = await import('./sandbox-jobs-page');

const job = (n: number, over: Partial<SandboxJob> = {}): SandboxJob => ({
  id: `0000000${n}-0000-4000-8000-000000000000`,
  state: 'succeeded',
  definition: { name: 'ci', revision: 3 },
  repository: 'acme/api',
  checkout: { commit_sha: 'abcdef0123456789abcdef0123456789abcdef01', ref: 'main' },
  created_at: '2026-12-26T10:00:00Z',
  updated_at: '2026-12-26T10:02:00Z',
  ...over,
});

function open(handlers: Handlers = {}, filter = {}) {
  const onFilter = vi.fn();
  const spies = routeApi({
    'GET /v1/sandbox-jobs': () => ({ items: [] }),
    'GET /v1/sandbox-job-definitions': () => ({ items: [] }),
    ...handlers,
  });
  renderWithProviders(<SandboxJobsPage filter={filter} onFilter={onFilter} />);
  return { onFilter, spies };
}

afterEach(() => vi.restoreAllMocks());

describe('the sandbox jobs page', () => {
  it('lists jobs with their result and reads older ones on request', async () => {
    const asked: unknown[] = [];
    open({
      'GET /v1/sandbox-jobs': ({ params }) => {
        asked.push(params?.query);
        return params?.query?.before
          ? { items: [job(3, { definition: undefined, checkout: undefined })] }
          : {
              items: [
                job(1, {
                  state: 'failed',
                  matrix: { NODE: '22' },
                  steps: [{ name: 'test', state: 'failed', exit_code: 1 }],
                }),
                job(2, { workflow_step: 'build' }),
              ],
              next_before: job(2).id,
            };
      },
    });
    const list = await screen.findByRole('list', { name: 'Recent jobs' });
    const [failed, passed] = within(list).getAllByRole('listitem');
    expect(failed).toHaveTextContent('Step test failed with exit code 1.');
    expect(failed).toHaveTextContent('NODE=22 · acme/api at abcdef0');
    expect(within(failed).getByRole('link', { name: 'ci' })).toHaveAttribute(
      'href',
      `/dashboard/sandbox-jobs/${job(1).id}`
    );
    expect(passed).toHaveTextContent('stage build');

    await userEvent.click(screen.getByRole('button', { name: 'Show older jobs' }));
    expect(await within(list).findByRole('link', { name: 'job 00000003' })).toBeInTheDocument();
    expect(asked).toEqual([{ limit: 25 }, { limit: 25, before: job(2).id }]);
    expect(screen.queryByRole('button', { name: 'Show older jobs' })).not.toBeInTheDocument();
  });

  it('shows what starts each saved job, and its runs', async () => {
    const { onFilter } = open({
      'GET /v1/sandbox-job-definitions': () => ({
        items: [
          { name: 'nightly', revision: 2 },
          { name: 'ci', revision: 3 },
        ],
        drafts: [
          { name: 'ci', revision: 4 },
          { name: 'new', revision: 1 },
        ],
      }),
      'GET /v1/sandbox-job-definitions/{name}/trigger': ({ params }) => {
        if (params?.path?.name === 'new') return problem(404, 'sandbox_job_trigger_not_found');
        if (params?.path?.name === 'ci')
          return {
            repository: 'acme/api',
            matrix: { NODE: ['20', '22'], OS: ['a', 'b'] },
            workflow: 'release',
          };
        return {
          repository: 'acme/web',
          skip_pull_requests: true,
          schedule: { cron: '0 3 * * *', branch: 'main', last_error: 'the branch does not exist' },
        };
      },
    });
    const list = await screen.findByRole('list', { name: 'Saved jobs' });
    const [ci, fresh, nightly] = within(list).getAllByRole('listitem');
    expect(ci).toHaveTextContent('Revision 3, draft revision 4');
    expect(await within(ci).findByText('Every pull request')).toBeInTheDocument();
    expect(ci).toHaveTextContent('Runs the pipeline release');
    expect(ci).toHaveTextContent('4 jobs for each commit');
    expect(await within(fresh).findByText(/Starts only from the CLI/)).toBeInTheDocument();
    expect(
      await within(nightly).findByText(/did not start: the branch does not exist/)
    ).toBeInTheDocument();
    expect(nightly).not.toHaveTextContent('pull request');

    await userEvent.click(within(nightly).getByRole('button', { name: 'Show runs of nightly' }));
    expect(onFilter).toHaveBeenCalledWith({ definition: 'nightly' });
  });

  it('asks the server for the chosen job and result', async () => {
    const asked: unknown[] = [];
    const { onFilter } = open(
      {
        'GET /v1/sandbox-jobs': ({ params }) => {
          asked.push(params?.query);
          return { items: [] };
        },
      },
      { definition: 'ci', state: 'failed' }
    );
    expect(await screen.findByText('No matching jobs.')).toBeInTheDocument();
    expect(asked).toEqual([{ limit: 25, definition: 'ci', state: 'failed' }]);
    await userEvent.click(screen.getByRole('button', { name: 'Show all jobs' }));
    expect(onFilter).toHaveBeenCalledWith({ definition: undefined, state: 'failed' });
  });

  it('says how to save a first job, and does not call a failed read empty', async () => {
    open({ 'GET /v1/sandbox-jobs': () => problem(403, 'forbidden', 'Not for this key.') });
    expect(await screen.findByText(/gregale sandbox job definition set/)).toBeInTheDocument();
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByText('No jobs yet.')).not.toBeInTheDocument();
  });
});

it('describes every way a trigger starts a job', () => {
  expect(
    triggerLines({
      repository: 'acme/api',
      base_branches: ['main', 'next'],
      push_branches: ['a', 'b', 'c', 'd'],
      schedule: { cron: '0 3 * * *', timezone: 'Europe/Istanbul', branch: 'main' },
    })
  ).toEqual([
    'Pull requests into main, next',
    'Pushes to 4 branches',
    'Schedule on main: at 03:00 (Europe/Istanbul)',
  ]);
});
