import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Deployment } from '@/lib/api/queries';
import { DeploymentRolloutState, ROLLOUT_RULES } from './deployment-rollout-state';
import type { RolloutDecision } from '@/lib/api/deployment-detail';

const { advance, confirm } = vi.hoisted(() => ({ advance: vi.fn(), confirm: vi.fn() }));
vi.mock('@/lib/api/queries', () => ({
  useAdvanceCanary: () => ({ mutateAsync: advance, isPending: false }),
}));
vi.mock('@/components/ui/confirm', () => ({ useConfirm: () => confirm }));
vi.mock('@/components/ui/toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

const base: Deployment = {
  id: 'dep-1',
  app_id: 'app-1',
  image_digest: 'sha256:1',
  kind: 'github',
  status: 'live',
  created_at: '2026-10-31T10:00:00Z',
};

const decision = (overrides: Partial<RolloutDecision>): RolloutDecision => ({
  kind: 'advance',
  rule: 'advance_healthy',
  step: 1,
  traffic_percent: 10,
  decided_at: '2026-10-31T10:05:00Z',
  ...overrides,
});

describe('DeploymentRolloutState', () => {
  it('renders nothing when the API returned none of the fields', () => {
    const { container } = render(<DeploymentRolloutState deployment={base} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows the final canary cache outcome and why it used regular refresh', () => {
    render(
      <DeploymentRolloutState
        deployment={{
          ...base,
          canary_cache_preparation: {
            state: 'regular_refresh',
            policy: 'regular_refresh',
            detail: 'The prepared responses expired.',
            requested_at: '2026-11-29T09:00:00Z',
            ready_at: '2026-11-29T09:00:05Z',
            cutover_at: '2026-11-29T09:00:20Z',
          },
        }}
      />
    );
    expect(
      screen.getByText(/continued to 100% traffic with regular cache refresh/i)
    ).toHaveTextContent('The prepared responses expired.');
    expect(screen.getByText(/Ready 2026-11-29 09:00:05 UTC/)).toBeInTheDocument();
    expect(screen.getByText(/Reached 100% 2026-11-29 09:00:20 UTC/)).toBeInTheDocument();
    expect(screen.getByText(/20 seconds from cache request to cutover/)).toBeInTheDocument();
  });

  it('shows the prestaged batch expiry and plans a fresh capture when it expires', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-11-29T09:00:00Z'));
      render(
        <DeploymentRolloutState
          deployment={{
            ...base,
            canary_cache_preparation: {
              state: 'ready',
              policy: 'hold',
              requested_at: '2026-11-29T08:59:00Z',
              prestaged: true,
              fresh_until: '2026-11-29T09:00:20Z',
            },
          }}
        />
      );
      expect(screen.getByText(/cache ready until/i)).toHaveTextContent('09:00:20 UTC');
      act(() => vi.advanceTimersByTime(20_000));
      expect(screen.getByRole('status')).toHaveTextContent(/capture fresh responses/i);
      expect(screen.queryByRole('button', { name: 'Continue with regular refresh' })).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('sends recovery for the exact hold and shows the split while the checks run', async () => {
    const user = userEvent.setup();
    advance.mockReset().mockResolvedValue({});
    confirm.mockReset().mockResolvedValue(true);
    const held = {
      ...base,
      traffic_percent: 50,
      canary_cache_preparation: {
        state: 'failed',
        policy: 'hold',
        hold_id: 'hold-1',
        requested_at: '2026-11-29T09:00:00Z',
        detail: 'GET /api/pricing returned an ineligible response.',
      },
    } satisfies Deployment;
    const { rerender } = render(<DeploymentRolloutState deployment={held} />);
    expect(screen.getByText(/GET \/api\/pricing/)).toBeInTheDocument();
    expect(screen.getByText(/stays at 50% of traffic/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Retry cache preparation' }));
    expect(advance).toHaveBeenLastCalledWith({
      id: base.id,
      expected_step: 0,
      cache_recovery: { action: 'retry', hold_id: 'hold-1' },
    });
    await user.click(screen.getByRole('button', { name: 'Continue with regular refresh' }));
    expect(confirm).toHaveBeenCalledOnce();
    expect(advance).toHaveBeenLastCalledWith({
      id: base.id,
      expected_step: 0,
      cache_recovery: { action: 'regular_refresh', hold_id: 'hold-1' },
    });

    rerender(
      <DeploymentRolloutState
        deployment={{
          ...held,
          canary_cache_preparation: {
            ...held.canary_cache_preparation,
            hold_id: undefined,
            recovery_action: 'regular_refresh',
          },
        }}
      />
    );
    expect(screen.getByText(/waiting for the rollout checks/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Continue with regular refresh' })).toBeNull();
  });

  it('explains a release that waits for its scheduled start', () => {
    render(
      <DeploymentRolloutState
        deployment={{
          ...base,
          scheduled_release: {
            id: 's1',
            app: 'alpha',
            deployment_id: 'dep-1',
            release_at: '2026-11-01T02:00:00Z',
            state: 'scheduled',
            notify_channels: [],
            scheduled_by: 'design@gregale.dev',
            created_at: '2026-10-31T10:00:00Z',
            updated_at: '2026-10-31T10:00:00Z',
          },
        }}
      />
    );
    const region = screen.getByRole('region', { name: 'Rollout state' });
    expect(region).toHaveTextContent(/waits live without traffic/i);
    expect(region).toHaveTextContent('2026-11-01');
  });

  it('says why a schedule ended without starting', () => {
    render(
      <DeploymentRolloutState
        deployment={{
          ...base,
          scheduled_release: {
            id: 's1',
            app: 'alpha',
            deployment_id: 'dep-1',
            release_at: '2026-11-01T02:00:00Z',
            state: 'blocked',
            outcome_code: 'release_frozen',
            outcome_detail: 'A freeze was active at 02:00.',
            notify_channels: [],
            scheduled_by: 'design@gregale.dev',
            created_at: '2026-10-31T10:00:00Z',
            updated_at: '2026-10-31T10:00:00Z',
          },
        }}
      />
    );
    expect(screen.getByText(/A freeze was active at 02:00/)).toBeInTheDocument();
    expect(screen.getByText(/stays built without traffic/i)).toBeInTheDocument();
  });

  it('explains the current hold and the latest decision with both sides’ numbers', () => {
    render(
      <DeploymentRolloutState
        deployment={{
          ...base,
          rollout_state: 'rolling_out',
          rollout_hold: decision({
            kind: 'hold',
            rule: 'hold_insufficient_samples',
            summary: 'this release 3 requests, the current one 41 (20 each needed)',
            traffic_percent: 1,
            step: 0,
          }),
          rollout_decision: decision({
            kind: 'abort',
            rule: 'abort_5xx',
            candidate: { requests: 120, server_errors: 30 },
            stable: { requests: 900, server_errors: 2 },
            gates: [
              {
                name: 'checkout-slo',
                kind: 'slo',
                passed: false,
                observed: 12,
                bound: 10,
                samples: 400,
                summary: 'burned the checkout SLO 12x',
              },
            ],
          }),
        }}
      />
    );
    const region = screen.getByRole('region', { name: 'Rollout state' });
    expect(region).toHaveTextContent(ROLLOUT_RULES.hold_insufficient_samples);
    expect(region).toHaveTextContent('20 each needed');
    expect(region).toHaveTextContent(ROLLOUT_RULES.abort_5xx);
    expect(region).toHaveTextContent('30 of 120');
    expect(region).toHaveTextContent('2 of 900');
    expect(region).toHaveTextContent('checkout-slo');
    expect(region).toHaveTextContent(/failed/i);
  });

  it('does not show a stale hold once the rollout is no longer in flight', () => {
    render(
      <DeploymentRolloutState
        deployment={{
          ...base,
          rollout_state: 'complete',
          rollout_hold: decision({ kind: 'hold', rule: 'hold_signal_unavailable' }),
        }}
      />
    );
    expect(screen.queryByText(ROLLOUT_RULES.hold_signal_unavailable)).not.toBeInTheDocument();
  });

  it('explains a cron activation that has not finished', () => {
    render(
      <DeploymentRolloutState
        deployment={{
          ...base,
          configuration: {
            complete: false,
            crons: {
              status: 'pending',
              reason: 'awaiting_full_traffic',
              message: 'Cron schedules switch once this release serves all traffic.',
              hint: 'This finishes on its own.',
            },
          },
        }}
      />
    );
    expect(
      screen.getByText(/Cron schedules switch once this release serves all traffic/)
    ).toBeInTheDocument();
    expect(screen.getByText(/finishes on its own/)).toBeInTheDocument();
  });

  it('stays quiet about crons the release does not manage', () => {
    const { container } = render(
      <DeploymentRolloutState
        deployment={{
          ...base,
          configuration: { complete: true, crons: { status: 'not_managed', message: 'n/a' } },
        }}
      />
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('has a plain sentence for every rule the API can send', () => {
    for (const sentence of Object.values(ROLLOUT_RULES)) expect(sentence).toMatch(/^[A-Z]/);
  });
});
