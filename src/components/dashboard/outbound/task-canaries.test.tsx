import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { spyApi } from '@/test/api';
import { Launch } from './task-canaries';

function setup(planner = false, agents = false, quality = false, trials = false) {
  const start = vi.fn();
  const post = spyApi('POST');
  const routes = ['control', 'candidate'].map((id) => ({
    id,
    name: id,
    format: 'openai' as const,
    strategy: 'ordered' as const,
    targets: [{ integration_id: 'demo', model: id }],
    created_at: '',
    updated_at: '',
  }));
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Launch
        routes={routes}
        slug="tickets"
        options={{
          items: [],
          planner_enabled: planner,
          agent_checks_enabled: agents,
          quality_cost_enabled: quality,
          agent_trials_enabled: trials,
        }}
        start={start}
        busy={false}
        error={null}
      />
    </QueryClientProvider>
  );
  fireEvent.change(screen.getByLabelText('Live deployment ID'), {
    target: { value: 'deployment' },
  });
  fireEvent.change(screen.getByLabelText('Managed prompt ID'), { target: { value: 'prompt' } });
  return { post, start };
}

afterEach(() => {
  vi.restoreAllMocks();
});

it('pins a zero tolerance independently of the planner', () => {
  const { start, post } = setup(false, false, true);
  fireEvent.change(screen.getByLabelText(/Maximum pass-rate drop/), { target: { value: '0' } });
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(screen.getByText('Start task canary'));
  expect(start).toHaveBeenCalledWith(expect.objectContaining({ max_pass_loss_pp: 0 }));
  expect(post).not.toHaveBeenCalled();
});

it('compares both rules on the same simulated trials without launching', async () => {
  const { post, start } = setup(true, false, true);
  post.mockResolvedValueOnce({
    data: {
      status: 'in_reach',
      eligible_tasks: 20000,
      assignments_per_arm: 1000,
      completions_per_arm: 900,
      quality_minimum: 73,
      quality_minimum_one_more: 110,
      review_after_minutes: 1500,
      minimum_enrollment_minutes: 240,
      completion_lower_percent: 88,
      quality_lower_percent: 90,
      control_spend_millicents: 9000000,
      candidate_spend_millicents: 8640000,
      quality_cost: {
        control: { tasks: 1000, passed: 891, pass_percent: 89.1, millicents_per_pass: 10101 },
        candidate: { tasks: 1000, passed: 828, pass_percent: 82.8, millicents_per_pass: 10434.8 },
        passes_to_beat_control: 856,
        additional_passes: 28,
        break_even_status: 'more_passes',
        pass_gap_pp: -6.3,
      },
      simulation: {
        trials: 100,
        clear: 64,
        control_tasks: 1000,
        candidate_tasks: 1000,
        quality_cost_clear: 0,
      },
    },
    response: new Response(),
  });
  fireEvent.change(screen.getByLabelText(/Maximum pass-rate drop/), { target: { value: '1.5' } });
  fireEvent.change(screen.getByLabelText('Control quality failures'), { target: { value: '9' } });
  fireEvent.change(screen.getByLabelText('Candidate quality failures'), {
    target: { value: '72' },
  });
  fireEvent.click(screen.getByText('Estimate sample and spend'));
  expect(await screen.findByText(/856 passes to beat control/)).toHaveTextContent('28 more');
  expect(screen.getByText(/Projected pass-rate change/)).toHaveTextContent(
    'exceeds the 1.5 point limit'
  );
  expect(screen.getByText(/64 of 100 simulations/)).toHaveTextContent('cleared 0 of the same 100');
  expect(post).toHaveBeenCalledWith(
    '/v1/apps/{slug}/ai-rollouts/plan',
    expect.objectContaining({
      body: expect.objectContaining({
        control_quality_failures: 9,
        quality_failures: 72,
        config: expect.objectContaining({ max_pass_loss_pp: 1.5 }),
      }),
    })
  );
  expect(start).not.toHaveBeenCalled();
});

it('keeps all previews absent on existing canaries', () => {
  const { post } = setup();
  expect(screen.queryByLabelText(/Maximum pass-rate drop/)).toBeNull();
  expect(screen.queryByText('Estimate sample and spend')).toBeNull();
  expect(screen.queryByText('Get revisions for CI')).toBeNull();
  expect(screen.getByText(/50 candidate tasks/)).toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
});

it('forecasts without launching and clears stale results on edits', async () => {
  const { post, start } = setup(true);
  post.mockResolvedValueOnce({
    data: {
      status: 'short_sample',
      eligible_tasks: 1000,
      assignments_per_arm: 50,
      completions_per_arm: 45,
      quality_minimum: 73,
      quality_minimum_one_more: 110,
      review_after_minutes: 1500,
      minimum_enrollment_minutes: 2400,
      completion_lower_percent: 78,
      quality_lower_percent: 92,
      control_spend_millicents: null,
      candidate_spend_millicents: 600000,
    },
    response: new Response(),
  });
  fireEvent.change(screen.getByLabelText('Candidate spend per task (USD)'), {
    target: { value: '0.12' },
  });
  fireEvent.click(screen.getByText('Estimate sample and spend'));
  expect(await screen.findByText(/projected sample is too small/)).toBeInTheDocument();
  expect(screen.getByText(/With one more failure/)).toHaveTextContent('110');
  expect(post).toHaveBeenCalledWith(
    '/v1/apps/{slug}/ai-rollouts/plan',
    expect.objectContaining({
      body: expect.objectContaining({ candidate_millicents: 12000, eligible_per_day: 1000 }),
    })
  );
  expect(screen.queryByText('Get revisions for CI')).toBeNull();
  fireEvent.change(screen.getByLabelText('Minimum quality (%)'), { target: { value: '100' } });
  await waitFor(() => expect(screen.queryByText(/projected sample is too small/)).toBeNull());
  expect(start).not.toHaveBeenCalled();
});

it('gets pins independently and requires the receipt and exposure approval to launch', async () => {
  const { post, start } = setup(false, true);
  post.mockResolvedValueOnce({ data: { commit_sha: 'test-commit' }, response: new Response() });
  expect(screen.queryByText('Estimate sample and spend')).toBeNull();
  fireEvent.click(screen.getByText('Get revisions for CI'));
  expect(await screen.findByLabelText(/CI input/)).toHaveValue(
    JSON.stringify({ commit_sha: 'test-commit' }, null, 2)
  );
  expect(post).toHaveBeenCalledTimes(1);
  const button = screen.getByText('Start task canary');
  fireEvent.click(button);
  expect(start).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Signed agent rehearsal receipt'), {
    target: { value: 'signed' },
  });
  fireEvent.click(button);
  expect(start).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(button);
  expect(start).toHaveBeenCalledWith(
    expect.objectContaining({ deployment_id: 'deployment', agent_receipt: 'signed' })
  );
});

it('keeps the trial hidden with other releases enabled', () => {
  const { post } = setup(true, true, true);
  expect(screen.queryByText(/Test model choices/)).toBeNull();
  expect(post).not.toHaveBeenCalled();
});

it('binds spend to the reviewed inputs, shows duplicate writes and never starts the canary', async () => {
  const { post, start } = setup(false, false, false, true);
  const get = spyApi('GET');
  const request = { id: 'trial', quote: 'approved', budget_millicents: 100000, max_seconds: 300 };
  const plan = {
    request,
    max_calls: 72,
    max_millicents: 90000,
    control: { model: 'primary' },
    candidate: { model: 'next' },
  };
  const arm = {
    passed: 9,
    failed: 0,
    inconclusive: 0,
    consistent_cases: 3,
    charged_or_reserved_millicents: 1000,
    trials: [],
  };
  const data = { state: 'ready', plan };
  post
    .mockResolvedValueOnce({ response: new Response(), data })
    .mockResolvedValueOnce({ response: new Response(), data })
    .mockResolvedValueOnce({ response: new Response(), data: { state: 'pending', plan } });
  get.mockResolvedValueOnce({
    response: new Response(),
    data: {
      state: 'done',
      plan,
      report: {
        action: 'hold',
        calls: 40,
        control: arm,
        candidate: {
          ...arm,
          failed: 1,
          passed: 8,
          consistent_cases: 2,
          trials: [
            {
              case: 'refund_timeout',
              repeat: 2,
              status: 'failed',
              steps: [
                { step: 3, action: 'refund', reason: 'duplicate_write', simulated_writes: 2 },
              ],
            },
          ],
        },
      },
    },
  });
  fireEvent.click(screen.getByText('Test model choices with simulated tools'));
  fireEvent.click(screen.getByText('Review trial cost'));
  await screen.findByText('Run paid simulation');
  expect((post.mock.calls[0][1] as { body: unknown }).body).toMatchObject({
    suite: { version: 1, order: 1, refund_cents: 1200 },
    repeats: 3,
    budget_millicents: 100000,
  });
  expect(screen.getByText('Run paid simulation')).toHaveProperty('disabled', true);
  fireEvent.click(screen.getByLabelText(/I approve sending/));
  fireEvent.change(screen.getByLabelText('Live prompt version'), { target: { value: '2' } });
  expect(screen.queryByText('Run paid simulation')).toBeNull();
  fireEvent.click(screen.getByText('Review trial cost'));
  fireEvent.click(await screen.findByLabelText(/I approve sending/));
  fireEvent.click(screen.getByText('Run paid simulation'));
  await screen.findByText('Hold this change');
  expect(screen.getByText(/duplicate write/)).toBeTruthy();
  expect((post.mock.calls[2][1] as { body: unknown }).body).toEqual(request);
  expect(start).not.toHaveBeenCalled();
});
