import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SandboxJob } from '@/lib/api/sandbox-jobs';
import { problem, renderWithProviders, routeApi, type Handlers } from '@/test/monetization';
import { jobAnswer, SandboxJobPage } from './sandbox-job-page';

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

function open(job: SandboxJob, logs: Handlers[string & keyof Handlers] = () => page({})) {
  const spies = routeApi({
    'GET /v1/sandbox-jobs/{id}': () => job,
    'GET /v1/sandbox-jobs/{id}/logs': logs,
  });
  renderWithProviders(<SandboxJobPage jobId={job.id} />);
  return spies;
}

afterEach(() => vi.restoreAllMocks());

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
