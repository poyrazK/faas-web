import type { ReactNode } from 'react';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SandboxJob } from '@/lib/api/sandbox-jobs';
import { problem, renderWithProviders, routeApi, type Handlers } from '@/test/monetization';

const navigate = vi.fn();
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ account: { id: 'acct-1' } }) }));
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => navigate,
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

afterEach(() => {
  vi.restoreAllMocks();
  navigate.mockReset();
});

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
          schedule: { cron: '0 3 * * *', branch: 'main', last_error: 'branch_deleted' },
        };
      },
    });
    const list = await screen.findByRole('list', { name: 'Saved jobs' });
    const [ci, fresh, nightly] = within(list).getAllByRole('listitem');
    expect(ci).toHaveTextContent('Revision 3, draft revision 4');
    expect(await within(ci).findByText('Every pull request')).toBeInTheDocument();
    expect(ci).toHaveTextContent('Runs the pipeline release');
    expect(ci).toHaveTextContent('4 jobs for each commit');
    expect(await within(fresh).findByText(/Starts only when you run it/)).toBeInTheDocument();
    expect(
      await within(nightly).findByText(/did not start: the branch does not exist/)
    ).toBeInTheDocument();
    expect(nightly).not.toHaveTextContent('pull request');

    await userEvent.click(within(nightly).getByRole('button', { name: 'Show runs: nightly' }));
    expect(onFilter).toHaveBeenCalledWith({ definition: 'nightly' });
  });

  it('runs a draft by its number on the chosen source', async () => {
    const bodies: unknown[] = [];
    open({
      'GET /v1/sandbox-job-definitions': () => ({
        items: null,
        drafts: [{ name: 'new', revision: 2 }],
      }),
      'GET /v1/sandbox-job-definitions/{name}/trigger': () =>
        problem(404, 'sandbox_job_trigger_not_found'),
      'POST /v1/sandbox-job-definitions/{name}/run': ({ body }) => {
        bodies.push(body);
        return job(9);
      },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Run: new' }));
    const dialog = await screen.findByRole('dialog', { name: 'Run new' });
    // A draft has nothing a trigger could start.
    expect(screen.queryByRole('button', { name: 'Add triggers: new' })).not.toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Run job' }));
    expect(
      await within(dialog).findByText('Enter a repository as owner/name.')
    ).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText('Repository'), 'acme/api');
    await userEvent.type(within(dialog).getByLabelText('Branch, tag or commit'), 'next');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Run job' }));
    await waitFor(() => expect(navigate).toHaveBeenCalled());
    expect(bodies).toEqual([{ repository: 'acme/api', ref: 'next', revision: 2 }]);
  });

  it('edits a trigger without losing what the dialog does not show', async () => {
    const stored: unknown[] = [];
    let trigger: unknown = {
      repository: 'acme/api',
      installation_id: 7,
      matrix: { NODE: ['20', '22'] },
      merge_result: true,
    };
    open({
      'GET /v1/sandbox-job-definitions': () => ({ items: [{ name: 'ci', revision: 3 }] }),
      'GET /v1/sandbox-job-definitions/{name}/trigger': () =>
        trigger ?? problem(404, 'sandbox_job_trigger_not_found'),
      'PUT /v1/sandbox-job-definitions/{name}/trigger': ({ body }) => {
        stored.push(body);
        return (trigger = body);
      },
      'DELETE /v1/sandbox-job-definitions/{name}/trigger': () => {
        trigger = null;
      },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Edit triggers: ci' }));
    let dialog = await screen.findByRole('dialog', { name: 'What starts ci' });
    expect(dialog).toHaveTextContent('Kept as it is: matrix, merge result.');
    await userEvent.click(within(dialog).getByRole('checkbox', { name: 'Pushes' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await within(dialog).findByText('Enter at least one branch.')).toBeInTheDocument();
    expect(stored).toEqual([]);
    await userEvent.type(within(dialog).getByLabelText('Branches'), 'main, release');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Pushes to main, release')).toBeInTheDocument();
    expect(stored).toEqual([
      {
        repository: 'acme/api',
        installation_id: 7,
        matrix: { NODE: ['20', '22'] },
        merge_result: true,
        push_branches: ['main', 'release'],
      },
    ]);

    await userEvent.click(await screen.findByRole('button', { name: 'Edit triggers: ci' }));
    dialog = await screen.findByRole('dialog', { name: 'What starts ci' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Remove' }));
    const confirm = await screen.findByRole('dialog', { name: 'Stop starting ci from GitHub?' });
    await userEvent.click(within(confirm).getByRole('button', { name: 'Stop' }));
    expect(await screen.findByRole('button', { name: 'Add triggers: ci' })).toBeInTheDocument();
  });

  it('does not overwrite a trigger that changed meanwhile', async () => {
    let trigger: object = { repository: 'acme/api', base_branches: ['main'] };
    const spies = open({
      'GET /v1/sandbox-job-definitions': () => ({ items: [{ name: 'ci', revision: 3 }] }),
      'GET /v1/sandbox-job-definitions/{name}/trigger': () => trigger,
      'PUT /v1/sandbox-job-definitions/{name}/trigger': ({ body }) => body,
    }).spies;
    await userEvent.click(await screen.findByRole('button', { name: 'Edit triggers: ci' }));
    let dialog = await screen.findByRole('dialog', { name: 'What starts ci' });
    trigger = { repository: 'acme/api', base_branches: ['next'] };
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await within(dialog).findByText(/Someone changed these settings/)).toBeInTheDocument();
    expect(spies.PUT).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getAllByRole('button', { name: 'Close' })[0]);
    await userEvent.click(screen.getByRole('button', { name: 'Edit triggers: ci' }));
    dialog = await screen.findByRole('dialog', { name: 'What starts ci' });
    expect(within(dialog).getByLabelText('Only into these branches')).toHaveValue('next');
  });

  it('says that a run by hand has no matrix values', async () => {
    open({
      'GET /v1/sandbox-job-definitions': () => ({ items: [{ name: 'ci', revision: 3 }] }),
      'GET /v1/sandbox-job-definitions/{name}/trigger': () => ({
        repository: 'acme/api',
        matrix: { NODE: ['20', '22'] },
      }),
    });
    const button = await screen.findByRole('button', { name: 'Run: ci' });
    await waitFor(() => expect(button).toBeEnabled());
    await userEvent.click(button);
    expect(await screen.findByRole('dialog', { name: 'Run ci' })).toHaveTextContent(
      'without a value for NODE'
    );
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
