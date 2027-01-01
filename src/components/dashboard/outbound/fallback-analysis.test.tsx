import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { spyApi } from '@/test/api';
import { FallbackAnalysis } from './fallback-analysis';
import { priceOptions, priceScenario, type Evidence } from './fallback-scenario';
import { DeploymentTaskCanaries } from './task-canaries';

const group = (tasks = 0, passed = 0, recorded_millicents = 0) => ({
  tasks,
  passed,
  recorded_millicents,
  unreported: 0,
});
function target(
  arm: string,
  integration_id: string,
  position: number,
  ai_spend_millicents: number,
  model = 'model'
) {
  return {
    arm,
    integration_id,
    model,
    position,
    ai_spend_millicents,
    calls: position === 1 ? 500 : 20,
    failures: 0,
  };
}
function example() {
  const arm = {
    primary_only: group(100, 95, 4000000),
    with_fallback: group(),
    unverified: group(),
    incomplete_settlements: 0,
    logical_calls: 500,
    fallback_calls: 0,
    backup_millicents: 0,
    primary_retries: 0,
    backup_retries: 0,
    primary_cache_hits: 0,
    backup_cache_hits: 0,
  };
  const metrics = {
    tasks: 100,
    quality_passed: 95,
    completion_percent: 100,
    quality_percent: 95,
    outcome_coverage_percent: 100,
    p95_completion_ms: 10,
    ai_millicents_per_completion: 40000,
  };
  return {
    open_calls: 0,
    fallback_analysis: {
      control: arm,
      candidate: {
        ...arm,
        primary_only: group(96, 91, 2880000),
        with_fallback: group(4, 4, 920000),
        fallback_calls: 20,
        backup_millicents: 800000,
        primary_retries: 2,
        backup_cache_hits: 1,
      },
    },
    report: {
      control: { ...metrics, ai_spend_millicents: 4000000, provider_attempts: 500 },
      candidate: {
        ...metrics,
        ai_spend_millicents: 3800000,
        ai_millicents_per_completion: 38000,
        provider_attempts: 521,
      },
    },
    targets: [
      target('control', 'old', 1, 4000000),
      target('candidate', 'new', 1, 3000000),
      target('candidate', 'backup', 2, 800000),
    ],
  };
}

afterEach(() => vi.restoreAllMocks());

it.each([
  [false, true],
  [true, false],
  [true, true],
])('requires both discovery (%s) and review data (%s)', async (discover, data) => {
  const review: Evidence = example();
  if (!data) delete review.fallback_analysis;
  const rollout = {
    id: 'test',
    state: 'running',
    config: { deployment_id: 'build', task_type: 'ticket' },
    revision: 7,
  };
  const get = spyApi('GET').mockImplementation(async (path) => ({
    response: new Response(),
    data: path.endsWith('/ai-rollouts')
      ? { items: [rollout], fallback_analysis_enabled: discover || undefined }
      : {
          ...review,
          rollout,
          control_fallback_percent: 0,
          candidate_fallback_percent: 4,
          report: {
            ...review.report,
            recommendation: {
              action: 'keep_control',
              reasons: [],
              estimated_savings_millicents_per_completion: null,
            },
          },
        },
  }));
  const post = spyApi('POST');
  render(
    <QueryClientProvider client={new QueryClient()}>
      <DeploymentTaskCanaries slug="support" deployment="build" />
    </QueryClientProvider>
  );
  fireEvent.click(screen.getByText('View task decisions'));
  await screen.findByRole('table', { name: 'Live task canary' });
  expect(!!screen.queryByRole('region', { name: 'Fallback analysis' })).toBe(discover && data);
  const input = screen.queryByLabelText('Price change (%)');
  expect(!!input).toBe(discover && data);
  if (input) fireEvent.change(input, { target: { value: '50' } });
  expect(get).toHaveBeenCalledTimes(2);
  expect(post).not.toHaveBeenCalled();
});

it('shows four tickets, twenty calls, whole-ticket spend, backup charges and the 25% break-even', () => {
  render(<FallbackAnalysis review={example()} />);
  expect(screen.getByText('4 / 100 (4.0%)')).toBeTruthy();
  expect(screen.getByText('4 / 95 (4.2%)')).toBeTruthy();
  expect(screen.getByText('20 / 500 (4.0%)')).toBeTruthy();
  expect(screen.getByText('$8.00')).toBeTruthy();
  expect(screen.getByText(/521 provider attempts/)).toBeTruthy();
  const candidate = within(screen.getByRole('table', { name: 'Candidate routing and outcomes' }));
  expect(candidate.getByText('$9.20')).toBeTruthy();
  expect(candidate.getByText('91')).toBeTruthy();
  const prices = within(screen.getByRole('table', { name: 'Estimated cost per quality pass' }));
  expect(prices.getByText('$0.40')).toBeTruthy();
  expect(prices.getByText(/\(5.00%\)/)).toBeTruthy();
  expect(prices.getByText('$0.00 (0.00%)')).toBeTruthy();
  expect(screen.getByText('Break-even price change · +25.00%')).toBeTruthy();
  const input = screen.getByLabelText('Price change (%)');
  fireEvent.change(input, { target: { value: '50' } });
  expect(prices.getByText(/\(-5.00%\)/)).toBeTruthy();
  fireEvent.change(screen.getByRole('combobox'), {
    target: { value: screen.getByRole('option', { name: 'model · old' }).getAttribute('value') },
  });
  expect(prices.getByText(/\(36.67%\)/)).toBeTruthy();
  fireEvent.change(input, { target: { value: '-100' } });
  expect(prices.getByText('$0.00')).toBeTruthy();
  expect(prices.queryByText(/Infinity/)).toBeNull();
  for (const value of ['-100.01', '', '1.234']) {
    fireEvent.change(input, { target: { value } });
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.queryByRole('table', { name: 'Estimated cost per quality pass' })).toBeNull();
  }
});

it('reprices every matching position on both routes and accounts for different pass counts', () => {
  const review = example();
  review.report.control.quality_passed = review.fallback_analysis.control.primary_only.passed = 80;
  review.targets = [
    target('control', 'shared', 1, 400000),
    target('control', 'other', 2, 3600000),
    target('candidate', 'shared', 1, 1000000, 'different'),
    target('candidate', 'other', 1, 2000000),
    target('candidate', 'shared', 2, 300000),
    target('candidate', 'shared', 3, 500000),
  ];
  const choices = priceOptions(review);
  if (typeof choices === 'string') throw Error(choices);
  const option = choices.options.find((o) => o.key === choices.preferred)!;
  expect(option.control).toBe(400000);
  expect(option.candidate).toBe(800000);
  const result = priceScenario(review.report, option, '12.50')!;
  expect(result.revised.control).toBe(4050000 / 80);
  expect(result.revised.candidate).toBe(3900000 / 95);
  expect(result.breakEven).toBeCloseTo(292.307692);
});

it('handles equal exposure, unattainable parity and very large products', () => {
  const report = example().report;
  const option = { key: 'k', model: 'm', integration: 'i', control: 500, candidate: 500 };
  expect(priceScenario(report, option, '0')?.breakEven).toBe('never');
  expect(priceScenario(report, { ...option, candidate: 0 }, '0')?.breakEven).toBe('never');
  report.candidate.ai_spend_millicents = report.control.ai_spend_millicents =
    Number.MAX_SAFE_INTEGER;
  expect(priceScenario(report, option, '0')?.breakEven).toBe('always');
  report.candidate.ai_spend_millicents--;
  expect(priceScenario(report, { ...option, candidate: 504 }, '0')?.breakEven).toBe(25);
});

it.each([
  'open',
  'unsettled',
  'unreported',
  'no passes',
  'missing target',
  'wrong total',
  'unsafe charge',
])('withholds price scenarios for %s', (reason) => {
  const review = example();
  const arm = review.fallback_analysis.candidate;
  if (reason === 'open') review.open_calls++;
  if (reason === 'unsettled') arm.incomplete_settlements++;
  if (reason === 'unreported') arm.primary_only.unreported++;
  if (reason === 'no passes')
    review.report.control.quality_passed = review.fallback_analysis.control.primary_only.passed = 0;
  if (reason === 'missing target') review.targets.pop();
  if (reason === 'wrong total') arm.primary_only.recorded_millicents++;
  if (reason === 'unsafe charge') review.targets[0].ai_spend_millicents = 2 ** 54;
  render(<FallbackAnalysis review={review} />);
  expect(screen.getByRole('region', { name: 'Fallback analysis' })).toBeTruthy();
  expect(screen.queryByLabelText('Price change (%)')).toBeNull();
  expect(screen.queryByRole('table', { name: 'Estimated cost per quality pass' })).toBeNull();
});
