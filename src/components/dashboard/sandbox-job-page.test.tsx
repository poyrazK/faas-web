import type { ReactNode } from 'react';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SandboxJob } from '@/lib/api/sandbox-jobs';
import { problem, renderWithProviders, routeApi, type Handlers } from '@/test/monetization';

const navigate = vi.fn();
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => navigate,
  Link: ({ children, params }: { children: ReactNode; params: { jobId: string } }) => (
    <a href={`/dashboard/sandbox-jobs/${params.jobId}`}>{children}</a>
  ),
}));

const { jobAnswer, SandboxJobPage } = await import('./sandbox-job-page');

const JOB: SandboxJob = {
  id: '00000000-0000-4000-8000-000000000001',
  state: 'failed',
  definition: { name: 'ci', revision: 3 },
  matrix: { SHARD: '2' },
  repository: 'acme/api',
  checkout: { commit_sha: 'abcdef0123456789abcdef0123456789abcdef01', ref: 'main' },
  steps: [
    { name: 'install', state: 'succeeded', duration_ms: 4200, exit_code: 0 },
    { name: 'test', state: 'failed', duration_ms: 61_000, exit_code: 1, attempts: 2 },
    { name: 'report', state: 'skipped' },
  ],
  failure: { message: 'a command failed', next_action: 'Read the log and fix the command.' },
  created_at: '2026-12-26T10:00:00Z',
  updated_at: '2026-12-26T10:02:00Z',
};

const bytes = (...values: number[]) => btoa(String.fromCharCode(...values));
const page = (over: object) => ({
  stdout: null,
  stderr: null,
  stdout_offset: 0,
  stderr_offset: 0,
  done: true,
  ...over,
});

function open(
  job: SandboxJob,
  logs: Handlers[string & keyof Handlers] = () => page({}),
  writes: Handlers = {}
) {
  const spies = routeApi({
    'GET /v1/sandbox-jobs/{id}': () => job,
    'GET /v1/sandbox-jobs/{id}/logs': logs,
    ...writes,
  });
  renderWithProviders(<SandboxJobPage jobId={job.id} />);
  return spies;
}

afterEach(() => {
  vi.restoreAllMocks();
  navigate.mockReset();
});

describe('the sandbox job page', () => {
  it('leads with the failed step and opens its log, page after page', async () => {
    const asked: unknown[] = [];
    // The "é" is split between two pages, and the colour codes are not text.
    open(JOB, ({ params }) => {
      asked.push(params?.query);
      return params?.query?.stdout_offset === 0
        ? page({
            stdout: bytes(0x1b, 0x5b, 0x33, 0x31, 0x6d, 0x63, 0xc3),
            stdout_offset: 7,
            done: false,
          })
        : page({ stdout: bytes(0xa9), stdout_offset: 8, stderr: btoa('boom'), stderr_offset: 4 });
    });
    expect(await screen.findByRole('status', { name: 'Job result' })).toHaveTextContent(
      'Step test failed with exit code 1.'
    );
    expect(await screen.findByLabelText('Output of test')).toHaveTextContent(/^cé$/);
    expect(screen.getByLabelText('Error output of test')).toHaveTextContent('boom');
    expect(asked).toEqual([
      { stdout_offset: 0, stderr_offset: 0, step: 'test' },
      { stdout_offset: 7, stderr_offset: 0, step: 'test' },
    ]);
    expect(screen.getByRole('link', { name: 'abcdef0' })).toHaveAttribute(
      'href',
      `https://github.com/acme/api/commit/${JOB.checkout!.commit_sha}`
    );
    expect(screen.getByText('SHARD=2')).toBeInTheDocument();
    expect(screen.getByText('exit code 1 · 1 min 1 s · 2 attempts')).toBeInTheDocument();
  });

  it('reads another step only when it is opened, and offers none for a skipped one', async () => {
    const spies = open(JOB);
    const steps = await screen.findAllByRole('listitem');
    await waitFor(() => expect(spies.GET).toHaveBeenCalledTimes(2));
    await userEvent.click(within(steps[0]).getByText('install'));
    await waitFor(() => expect(spies.GET).toHaveBeenCalledTimes(3));
    expect(spies.GET.mock.calls[2][1]).toMatchObject({ params: { query: { step: 'install' } } });
    expect(steps[2].querySelector('details')).toBeNull();
  });

  it('shows the output of a job without steps', async () => {
    const asked: unknown[] = [];
    open({ ...JOB, steps: undefined, state: 'succeeded' }, ({ params }) => {
      asked.push(params?.query);
      return page({ stdout: btoa('ok\n'), stdout_offset: 3 });
    });
    expect(await screen.findByLabelText('Output of ci')).toHaveTextContent('ok');
    expect(asked).toEqual([{ stdout_offset: 0, stderr_offset: 0 }]);
  });

  it('explains a job of another account', async () => {
    routeApi({ 'GET /v1/sandbox-jobs/{id}': () => problem(404, 'sandbox_not_found') });
    renderWithProviders(<SandboxJobPage jobId={JOB.id} />);
    expect(await screen.findByText(/This account has no such job/)).toBeInTheDocument();
  });

  it.each([
    [{ state: 'succeeded' }, 'The job passed.'],
    [{ state: 'cancelled' }, 'The job was cancelled.'],
    [{ state: 'queued' }, 'The job is waiting for its turn.'],
    [{ state: 'running', steps: [{ name: 'test', state: 'running' }] }, 'Step test is running.'],
    [{ state: 'starting', steps: undefined }, 'The job is running.'],
    [{ steps: undefined }, 'a command failed'],
  ])('says what happened: %o', (over, text) => {
    expect(jobAnswer({ ...JOB, ...over }).text).toBe(text);
  });
});

describe('what a person can do with a job', () => {
  it('runs a finished job again with one key, and opens the new job', async () => {
    let lost = true;
    const spies = open(JOB, undefined, {
      'POST /v1/sandbox-jobs/{id}/rerun': () => {
        if (lost) {
          lost = false;
          return problem(503, 'capacity', 'Try again.');
        }
        return { ...JOB, id: 'next', state: 'queued', rerun_of: JOB.id };
      },
    });
    const again = await screen.findByRole('button', { name: 'Run again' });
    await userEvent.click(again);
    expect(await screen.findByText('Could not run the job again')).toBeInTheDocument();
    expect(navigate).not.toHaveBeenCalled();
    await userEvent.click(again);
    await waitFor(() =>
      expect(navigate).toHaveBeenCalledWith({
        to: '/dashboard/sandbox-jobs/$jobId',
        params: { jobId: 'next' },
      })
    );
    const keys = spies.POST.mock.calls.map(
      ([, init]) => (init as { headers: Record<string, string> }).headers['Idempotency-Key']
    );
    expect(keys).toHaveLength(2);
    expect(keys[0]).toMatch(/^[0-9a-f-]{36}$/);
    expect(keys[1]).toBe(keys[0]);
  });

  it('stops a running job after a confirmation', async () => {
    const running: SandboxJob = { ...JOB, state: 'running', steps: [], failure: undefined };
    const spies = open(running, undefined, {
      'POST /v1/sandbox-jobs/{id}/cancel': () => ({ ...running, cancel_requested: true }),
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Stop job' }));
    expect(spies.POST).not.toHaveBeenCalled();
    const dialog = await screen.findByRole('dialog', { name: 'Stop this job?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Stop job' }));
    await waitFor(() =>
      expect(screen.getByRole('status', { name: 'Job result' })).toHaveTextContent('is stopping')
    );
    expect(screen.queryByRole('button', { name: 'Run again' })).not.toBeInTheDocument();
  });

  it('links a repeated job to the earlier one', async () => {
    open({ ...JOB, rerun_of: 'first' });
    expect(await screen.findByRole('link', { name: 'an earlier job' })).toHaveAttribute(
      'href',
      '/dashboard/sandbox-jobs/first'
    );
  });
});
