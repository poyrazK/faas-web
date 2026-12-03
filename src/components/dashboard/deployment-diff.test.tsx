import { fireEvent, render as renderDOM, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { spyApi } from '@/test/api';
import { ApiError } from '@/lib/api/errors';
import type { ReleaseDiff } from '@/lib/api/deployment-detail';
import type { Deployment } from '@/lib/api/queries';

const useReleaseDiff = vi.fn();
const useServingRows = vi.fn();
vi.mock('@/lib/api/deployment-detail', () => ({
  useReleaseDiff: (id: string, against?: string) => useReleaseDiff(id, against) as unknown,
  useServingRows: (...args: unknown[]) => useServingRows(...args) as unknown,
  deploymentScope: (d: { scope?: string }) => d.scope || 'default',
}));
vi.mock('@/lib/api/capabilities', () => ({ useCapabilityStage: () => 'Beta' }));
const { DeploymentDiff } = await import('./deployment-diff');

const ready = (data: unknown) => ({ data, isPending: false, error: null, refetch: vi.fn() });

function render(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return renderDOM(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  useReleaseDiff.mockReset();
  useServingRows.mockReset().mockReturnValue(ready({ rows: [], complete: true }));
});

function diff(overrides: Partial<ReleaseDiff> = {}): ReleaseDiff {
  return {
    app: 'alpha',
    from: { deployment_id: 'dep-0', revision: 41, created_at: '2026-10-30T10:00:00Z' },
    to: { deployment_id: 'dep-1', revision: 42, created_at: '2026-10-31T10:00:00Z' },
    summary: 'new code, 2 config keys, 1 package',
    code: {
      changed: true,
      from_commit: 'aaaaaaa1111',
      to_commit: 'bbbbbbb2222',
      compare_url: 'https://github.com/acme/api/compare/aaaaaaa1111...bbbbbbb2222',
      image_changed: true,
    },
    config: {
      known: true,
      variables: [{ key: 'LOG_LEVEL', change: 'changed' }],
      secrets: [{ key: 'STRIPE_KEY', change: 'added' }],
    },
    dependencies: {
      known: true,
      added: [],
      removed: [],
      changed: [{ name: 'express', from: '4.18.2', to: '4.19.0' }],
    },
    runtime: [{ field: 'min_instances', from: '0', to: '1' }],
    database: {
      changed: true,
      from_release_command: 'npm run migrate',
      to_release_command: 'npm run migrate:v2',
    },
    ...overrides,
  };
}

const release = (over: Partial<Deployment> = {}): Deployment => ({
  id: 'dep-1',
  app_id: 'app-1',
  image_digest: '',
  kind: 'github',
  status: 'pending',
  created_at: '2026-10-31T10:00:00Z',
  revision: 42,
  ...over,
});

describe('DeploymentDiff', () => {
  it('shows verified changes from retained evidence with no deployment actions', () => {
    const id = '00000000-0000-0000-0000-000000000021';
    const href = vi.fn(() => `/release?panel=changes&activation=${id}`);
    useReleaseDiff.mockReturnValue(
      ready(
        diff({
          from: undefined,
          retained_baseline: {
            release: { deployment_id: 'dep-0', revision: 41, created_at: '2026-10-30T10:00:00Z' },
            runtime_fields: ['min_instances', 'port'],
            unavailable_sections: ['dependencies', 'api_contract'],
          },
          baseline: {
            source: 'recorded_at_project_activation',
            project_activation: { id, release_id: id, environment: 'production' },
          },
          dependencies: {
            known: false,
            note: 'The baseline build evidence was not retained.',
            changed: [],
            added: [],
            removed: [],
          },
        })
      )
    );
    render(
      <DeploymentDiff deploymentId="dep-1" slug="alpha" selection={{ onChange: vi.fn(), href }} />
    );
    expect(
      screen.getByText(
        'The baseline deployment was pruned. This comparison uses retained evidence.'
      )
    ).toBeVisible();
    expect(screen.getByText('Evidence unavailable for Packages, API contract.')).toBeVisible();
    expect(screen.getByText('Verified fields · min_instances, port')).toBeVisible();
    expect(screen.getByText('LOG_LEVEL')).toBeVisible();
    expect(screen.getByText('min_instances')).toBeVisible();
    expect(screen.queryByText('Performance impact')).not.toBeInTheDocument();
    expect(screen.queryByText('Rollback impact')).not.toBeInTheDocument();
    expect(href).toHaveBeenCalledWith('', undefined, id);
  });

  it('keeps the recorded graph activation in the comparison link and command', () => {
    const id = '00000000-0000-4000-8000-000000000021';
    const href = vi.fn(() => `/release?panel=changes&activation=${id}`);
    useReleaseDiff.mockReturnValue(
      ready(
        diff({
          baseline: {
            source: 'recorded_at_project_activation',
            recorded_at: '2026-10-30T11:00:00Z',
            project_activation: {
              id,
              release_id: id,
              environment: 'production',
              previous_deployment_id: 'dep-0',
            },
          },
        })
      )
    );
    render(
      <DeploymentDiff deploymentId="dep-1" slug="alpha" selection={{ onChange: vi.fn(), href }} />
    );
    expect(screen.getByText(/Recorded at project activation · production/)).toBeVisible();
    expect(
      screen.getByText(`gregale release diff dep-1 --activation ${id} --app alpha`)
    ).toBeVisible();
    expect(href).toHaveBeenCalledWith('dep-0', undefined, id);
  });

  it('shows flag bundle versions and caller-safe changes', () => {
    useReleaseDiff.mockReturnValue(
      ready(
        diff({
          feature_flags: {
            status: 'complete',
            baseline: { version: 2, captured_at: '2026-10-30T11:00:00Z' },
            target: { version: 4, captured_at: '2026-10-31T11:00:00Z' },
            change_count: 1,
            changes: [
              {
                key: 'new_checkout',
                change: 'changed',
                changed_fields: ['default', 'targeting', 'rollout'],
                before: { type: 'boolean', enabled: true, killed: false, boolean_default: false },
                after: { type: 'boolean', enabled: true, killed: false, boolean_default: true },
                rollouts: [
                  {
                    baseline_rule: 1,
                    target_rule: 1,
                    baseline_basis_points: 1000,
                    target_basis_points: 5000,
                  },
                ],
              },
            ],
          },
        })
      )
    );
    render(<DeploymentDiff deploymentId="dep-1" slug="alpha" />);
    expect(screen.getByText('Feature flags')).toBeVisible();
    expect(screen.getByText(/Bundle 2/)).toBeVisible();
    expect(screen.getByText(/Bundle 4/)).toBeVisible();
    expect(screen.getByText('new_checkout')).toBeVisible();
    expect(screen.getByText('Targeting changed')).toBeVisible();
    expect(screen.getByText('Default false → true')).toBeVisible();
    expect(screen.getByText('Rule 1 rollout 10% → 50%')).toBeVisible();
  });

  it.each([
    ['complete', 'No flag changes.'],
    ['unavailable', 'Historical flag configuration unavailable.'],
  ] as const)('distinguishes %s flag evidence from a known empty version', (status, label) => {
    useReleaseDiff.mockReturnValue(
      ready(
        diff({
          feature_flags: {
            status,
            baseline: status === 'complete' ? { version: 0 } : {},
            target: { version: 0 },
            change_count: 0,
            changes: [],
          },
        })
      )
    );
    render(<DeploymentDiff deploymentId="dep-1" slug="alpha" />);
    expect(screen.getByText(label)).toBeVisible();
    expect(screen.getAllByText('Bundle 0 (empty)')).toHaveLength(status === 'complete' ? 2 : 1);
  });

  it('shows captured gateway rate and precedence changes for the selected pair', () => {
    const rule = {
      kind: 'throttle',
      match_path: '/checkout',
      match_methods: ['POST'],
      host_scoped: false,
      header_condition_count: 0,
      enabled: true,
      priority: 10,
      requests_per_second: 2,
    };
    useReleaseDiff.mockReturnValue(
      ready(
        diff({
          route_policy: {
            status: 'complete',
            baseline: { captured_at: '2026-10-30T11:00:00Z' },
            target: { captured_at: '2026-10-31T11:00:00Z' },
            change_count: 1,
            unknown_count: 0,
            changes: [
              {
                rule_id: 'rule-1',
                change: 'changed',
                changed_fields: ['priority', 'action'],
                before: rule,
                after: { ...rule, priority: 20, requests_per_second: 1 },
              },
            ],
          },
        })
      )
    );
    render(<DeploymentDiff deploymentId="dep-1" slug="alpha" />);
    expect(screen.getByText('Gateway policy')).toBeVisible();
    expect(screen.getByText('POST /checkout')).toBeVisible();
    expect(screen.getByText('Priority 10 → 20')).toBeVisible();
    expect(screen.getByText('Rate limit 2 → 1 requests/sec')).toBeVisible();
  });

  it.each([
    ['complete', 'No policy changes.'],
    ['unavailable', 'Historical policy unavailable.'],
    ['partial', 'Comparison incomplete for 1 rule.'],
  ] as const)('distinguishes %s gateway policy evidence', (status, message) => {
    useReleaseDiff.mockReturnValue(
      ready(
        diff({
          route_policy: {
            status,
            baseline: status === 'unavailable' ? {} : { captured_at: '2026-10-30T11:00:00Z' },
            target: { captured_at: '2026-10-31T11:00:00Z' },
            change_count: 0,
            unknown_count: status === 'partial' ? 1 : 0,
            changes: [],
          },
        })
      )
    );
    render(<DeploymentDiff deploymentId="dep-1" slug="alpha" />);
    expect(screen.getByText(message)).toBeVisible();
    if (status !== 'complete') expect(screen.queryByText('No policy changes.')).toBeNull();
  });

  it('shows caller-facing changes with the evidence for the selected releases', async () => {
    useReleaseDiff.mockReturnValue(
      ready(
        diff({
          api_contract: {
            status: 'complete',
            request_status: 'complete',
            baseline: { source: 'deployment_document', document_source: 'cold_boot' },
            target: { source: 'deployment_document', document_source: 'manual_upload' },
            breaking_count: 2,
            addition_count: 1,
            unknown_count: 0,
            unknowns: [],
            breaking: [
              { kind: 'operation_removed', method: 'GET', path: '/legacy' },
              {
                kind: 'parameter_required',
                method: 'POST',
                path: '/orders',
                location: '/parameters/query/currency/required',
                before: false,
                after: true,
              },
            ],
            additions: [{ kind: 'path_added', path: '/status' }],
          },
        })
      )
    );
    render(<DeploymentDiff deploymentId="dep-1" slug="alpha" />);
    expect(screen.getByText('Breaking changes (2)')).toBeVisible();
    expect(screen.getByText('Endpoint removed')).toBeVisible();
    expect(screen.getByText('GET /legacy')).toBeVisible();
    expect(screen.getByText('/parameters/query/currency/required')).toBeVisible();
    expect(screen.getByText('Optional → Required')).toBeVisible();
    expect(screen.getByText(/Deployment OpenAPI document · Cold boot capture/)).toBeVisible();
    await userEvent.click(screen.getByText('Compatible additions (1)'));
    expect(screen.getByText('/status')).toBeVisible();
  });

  it.each([
    ['complete', 'No API contract changes found.'],
    ['partial', 'API contract comparison incomplete. Request input evidence is unavailable.'],
    [
      'unavailable',
      'API contract comparison unavailable. It requires matching records for both releases.',
    ],
  ] as const)('marks %s comparison evidence independently of change counts', (status, label) => {
    const source = status === 'complete' ? 'deployment_document' : 'deployment_snapshot';
    useReleaseDiff.mockReturnValue(
      ready(
        diff({
          api_contract: {
            status,
            request_status: status === 'complete' ? 'complete' : 'unavailable',
            baseline: { source },
            target: { source: status === 'unavailable' ? 'unavailable' : source },
            breaking_count: 0,
            addition_count: 0,
            unknown_count: 0,
            breaking: [],
            additions: [],
            unknowns: [],
          },
        })
      )
    );
    render(<DeploymentDiff deploymentId="dep-1" slug="alpha" />);
    expect(screen.getByText(label)).toBeVisible();
    if (status !== 'complete')
      expect(screen.queryByText('No API contract changes found.')).toBeNull();
  });

  it('compares p95 for the exact pair on demand and labels missing route samples', async () => {
    useReleaseDiff.mockReturnValue(ready(diff()));
    const response = {
      source: 'dep-0',
      mirror: 'dep-1',
      window_start: '2026-11-21T10:00:00Z',
      window_end: '2026-11-21T10:30:00Z',
      retention_clamped: true,
      server_error_min_requests: 20,
      routes: [
        {
          route: '/checkout',
          source_p95_ms: 330,
          source_count: 2000,
          source_server_errors: 2,
          mirror_p95_ms: 180,
          mirror_count: 1200,
          mirror_server_errors: 24,
        },
        {
          route: '/refunds',
          source_p95_ms: 0,
          source_count: 0,
          mirror_p95_ms: 92,
          mirror_count: 10,
          mirror_server_errors: 0,
        },
        {
          route: '/search',
          source_p95_ms: 114,
          source_count: 19,
          source_server_errors: 1,
          mirror_p95_ms: 115,
          mirror_count: 80,
          mirror_server_errors: 0,
        },
      ],
    };
    const post = spyApi('POST').mockResolvedValueOnce({
      data: response,
      response: new Response(null, { status: 200 }),
    } as never);
    render(<DeploymentDiff deploymentId="dep-1" slug="alpha" />);
    expect(post).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Compare performance' }));
    expect(post).toHaveBeenCalledExactlyOnceWith('/v1/apps/{slug}/debug/compare', {
      params: { path: { slug: 'alpha' } },
      body: { source: 'dep-0', mirror: 'dep-1', since: '1h' },
    });
    const table = within(await screen.findByRole('table', { name: 'Route performance' }));
    const checkout = within(table.getByRole('row', { name: /checkout/ }));
    expect(checkout.getByText('330 ms · 2000 requests')).toBeVisible();
    expect(checkout.getByText('180 ms · 1200 requests')).toBeVisible();
    expect(checkout.getByText('-150 ms')).toBeVisible();
    expect(checkout.getByText('2/2,000 (0.1%)')).toBeVisible();
    expect(checkout.getByText('24/1,200 (2%)')).toBeVisible();
    expect(checkout.getByText('+1.90 pp')).toBeVisible();
    const refunds = within(table.getByRole('row', { name: /refunds/ }));
    expect(refunds.getByText('Missing baseline samples')).toBeVisible();
    expect(refunds.getByText('— · 0 requests')).toBeVisible();
    expect(refunds.getByText('No baseline requests recorded')).toBeVisible();
    expect(refunds.getByText('0/10 (0%)')).toBeVisible();
    const search = within(table.getByRole('row', { name: /search/ }));
    expect(search.getByText('1/19 (5.26%)')).toBeVisible();
    expect(search.getByText('Low samples · need 20 requests per release')).toBeVisible();
    expect(search.queryByText(/pp$/)).not.toBeInTheDocument();
    expect(screen.getByText('2026-11-21T10:00:00Z')).toHaveAttribute(
      'datetime',
      response.window_start
    );
    expect(screen.getByText(/Plan retention shortened this window/)).toBeVisible();

    fireEvent.change(screen.getByLabelText('Window end (UTC, optional)'), {
      target: { value: '2026-11-21T09:00' },
    });
    expect(screen.queryByRole('table', { name: 'Route performance' })).not.toBeInTheDocument();
    post.mockResolvedValueOnce({
      data: { ...response, retention_clamped: false },
      response: new Response(null, { status: 200 }),
    } as never);
    await userEvent.click(screen.getByRole('button', { name: 'Compare performance' }));
    expect(post).toHaveBeenLastCalledWith('/v1/apps/{slug}/debug/compare', {
      params: { path: { slug: 'alpha' } },
      body: { source: 'dep-0', mirror: 'dep-1', since: '1h', until: '2026-11-21T09:00:00.000Z' },
    });
    expect(
      await screen.findByText(
        'Performance evidence is unavailable for the selected pair and window.'
      )
    ).toBeVisible();
    expect(screen.queryByRole('table', { name: 'Route performance' })).not.toBeInTheDocument();
  });

  it('compares the exact release pair around a recorded cutover and can switch to manual windows', async () => {
    useReleaseDiff.mockReturnValue(ready(diff()));
    const cutover = '2026-12-01T14:00:00Z';
    const response = {
      source: 'dep-0',
      mirror: 'dep-1',
      routes: [
        {
          route: '/checkout',
          source_p95_ms: 180,
          source_count: 7600,
          mirror_p95_ms: 330,
          mirror_count: 720,
        },
      ],
    };
    const before = { start: '2026-12-01T13:30:00Z', end: cutover, retention_clamped: true };
    const after = { start: cutover, end: '2026-12-01T14:30:00Z', retention_clamped: false };
    const post = spyApi('POST')
      .mockClear()
      .mockResolvedValueOnce({
        data: {
          ...response,
          before_after: {
            source: 'recorded_handoff',
            cutover_at: cutover,
            baseline_window: before,
            target_window: after,
          },
        },
        response: new Response(null, { status: 200 }),
      } as never);
    render(<DeploymentDiff deploymentId="dep-1" slug="alpha" deployment={release()} />);
    const mode = screen.getByRole('combobox', { name: 'Comparison mode' });
    const submit = screen.getByRole('button', { name: 'Compare performance' });
    await userEvent.selectOptions(mode, 'cutover');
    expect(screen.getByRole('combobox', { name: 'Window' })).toHaveValue('30m');
    expect(post).not.toHaveBeenCalled();
    await userEvent.click(submit);
    expect(post).toHaveBeenCalledExactlyOnceWith('/v1/apps/{slug}/debug/compare', {
      params: { path: { slug: 'alpha' } },
      body: { source: 'dep-0', mirror: 'dep-1', since: '30m', before_after: {} },
    });
    const checkout = within(await screen.findByRole('row', { name: /checkout/ }));
    expect(checkout.getByText('180 ms · 7600 requests')).toBeVisible();
    expect(checkout.getByText('330 ms · 720 requests')).toBeVisible();
    expect(checkout.getByText('+150 ms')).toBeVisible();
    expect(screen.getByText(/Recorded full traffic handoff/)).toHaveTextContent(cutover);
    const baselineWindow = screen.getByText(/Baseline window \(UTC\)/);
    expect(baselineWindow).toHaveTextContent(before.start);
    expect(baselineWindow).toHaveTextContent('Plan retention shortened this window');
    const targetWindow = screen.getByText(/Target window \(UTC\)/);
    expect(targetWindow).toHaveTextContent(after.end);
    expect(targetWindow).not.toHaveTextContent('Plan retention shortened this window');

    post.mockResolvedValueOnce({
      error: {
        code: 'release_cutover_unavailable',
        status: 409,
        title: 'Recorded cutover unavailable',
      },
      response: new Response(null, { status: 409 }),
    } as never);
    await userEvent.click(submit);
    await userEvent.click(await screen.findByRole('button', { name: 'Choose manual windows' }));
    expect(mode).toHaveValue('manual');
    expect(submit).toBeDisabled();
    expect(screen.queryByRole('table', { name: 'Route performance' })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Baseline window end (UTC)'), {
      target: { value: '2026-12-01T14:00' },
    });
    expect(submit).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Target window end (UTC)'), {
      target: { value: '2026-12-01T14:30' },
    });
    post.mockResolvedValueOnce({
      data: {
        ...response,
        before_after: { source: 'manual', baseline_window: before, target_window: after },
      },
      response: new Response(null, { status: 200 }),
    } as never);
    await userEvent.click(submit);
    expect(post).toHaveBeenLastCalledWith('/v1/apps/{slug}/debug/compare', {
      params: { path: { slug: 'alpha' } },
      body: {
        source: 'dep-0',
        mirror: 'dep-1',
        since: '30m',
        before_after: {
          baseline_until: '2026-12-01T14:00:00.000Z',
          target_until: '2026-12-01T14:30:00.000Z',
        },
      },
    });
    expect(await screen.findByRole('table', { name: 'Route performance' })).toBeVisible();
    expect(screen.queryByText(/Recorded full traffic handoff/)).not.toBeInTheDocument();
  });

  it('selects an exact recorded canary stage and explains thin route samples', async () => {
    useReleaseDiff.mockReturnValue(ready(diff()));
    const stage = {
      id: 'stage-10',
      step: 2,
      target_traffic_percent: 10,
      started_at: '2026-12-01T14:00:05Z',
      ended_at: '2026-12-01T14:30:05Z',
    };
    const first = {
      id: 'stage-1',
      step: 1,
      target_traffic_percent: 1,
      started_at: '2026-12-01T13:40:00Z',
      ended_at: stage.started_at,
    };
    const pair = { source: 'dep-0', mirror: 'dep-1' };
    const success = (data: unknown) =>
      ({ data, response: new Response(null, { status: 200 }) }) as never;
    const post = spyApi('POST')
      .mockClear()
      .mockResolvedValueOnce(
        success({
          ...pair,
          routes: [],
          rollout_stage: { status: 'available', stages: [stage, first] },
        })
      )
      .mockResolvedValueOnce(
        success({
          ...pair,
          server_error_min_requests: 20,
          rollout_stage: {
            status: 'available',
            stage,
            minimum_requests: 100,
            window: {
              start: '2026-12-01T14:01:00Z',
              end: '2026-12-01T14:30:00Z',
              retention_clamped: false,
            },
          },
          routes: [
            {
              route: '/checkout',
              source_p95_ms: 180,
              source_count: 7600,
              mirror_p95_ms: 330,
              mirror_count: 720,
            },
            {
              route: '/refunds',
              source_p95_ms: 220,
              source_count: 150,
              source_server_errors: 0,
              mirror_p95_ms: 999,
              mirror_count: 20,
              mirror_server_errors: 1,
            },
          ],
        })
      )
      .mockResolvedValueOnce(
        success({ ...pair, routes: [], rollout_stage: { status: 'settling', stage: first } })
      );
    render(<DeploymentDiff deploymentId="dep-1" slug="alpha" deployment={release()} />);
    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: 'Comparison mode' }),
      'rollout'
    );
    const picker = screen.getByRole('combobox', { name: 'Rollout stage' });
    await screen.findByRole('option', { name: /10% canary/ });
    expect(picker).toHaveValue(stage.id);
    expect(post).toHaveBeenCalledExactlyOnceWith('/v1/apps/{slug}/debug/compare', {
      params: { path: { slug: 'alpha' } },
      body: { ...pair, rollout_stage: { list: true } },
    });

    const submit = screen.getByRole('button', { name: 'Compare performance' });
    await userEvent.click(submit);
    expect(post).toHaveBeenLastCalledWith('/v1/apps/{slug}/debug/compare', {
      params: { path: { slug: 'alpha' } },
      body: { ...pair, rollout_stage: { id: stage.id } },
    });
    const checkout = within(await screen.findByRole('row', { name: /checkout/ }));
    expect(checkout.getByText('+150 ms')).toBeVisible();
    const refunds = within(screen.getByRole('row', { name: /refunds/ }));
    expect(refunds.getByText('— · 20 requests')).toBeVisible();
    expect(refunds.getByText('Insufficient samples')).toBeVisible();
    expect(refunds.getByText('+5.00 pp')).toBeVisible();
    expect(screen.getByText(/Stage comparison window/)).toHaveTextContent('2026-12-01T14:01:00Z');

    await userEvent.selectOptions(picker, first.id);
    expect(screen.queryByRole('table', { name: 'Route performance' })).not.toBeInTheDocument();
    await userEvent.click(submit);
    expect(await screen.findByText(/Rollout telemetry is still settling/)).toBeVisible();
  });

  it('checks rollback from a serving baseline toward the historical release on demand', async () => {
    useReleaseDiff.mockReturnValue(ready(diff()));
    useServingRows.mockReturnValue(
      ready({
        rows: [release({ id: 'dep-0', status: 'live', traffic_percent: 100 })],
        complete: true,
      })
    );
    const get = spyApi('GET').mockResolvedValueOnce({
      data: [],
      response: new Response(null, { status: 200 }),
    } as never);
    render(<DeploymentDiff deploymentId="dep-1" slug="alpha" deployment={release()} />);
    expect(get).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Check rollback impact' }));
    expect(await screen.findByText('Rollback preflight passed')).toBeVisible();
    expect(get).toHaveBeenCalledExactlyOnceWith('/v1/apps/{slug}/rollbacks/preflight', {
      params: {
        path: { slug: 'alpha' },
        query: { expected_current_deployment_id: 'dep-0', target_deployment_id: 'dep-1' },
      },
    });
  });

  it('shows startup evidence and a change in the origin of a key', () => {
    useReleaseDiff.mockReturnValue(
      ready(
        diff({
          config: {
            known: true,
            from_evidence: { source: 'recorded_at_startup', scope: 'production' },
            to_evidence: { source: 'recorded_at_startup', scope: 'production' },
            variables: [
              {
                key: 'LOG_LEVEL',
                change: 'changed',
                from_origin: 'project_environment',
                to_origin: 'app',
              },
            ],
            secrets: [],
          },
        })
      )
    );
    render(<DeploymentDiff deploymentId="dep-1" />);
    expect(
      screen.getByText('Baseline recorded at startup · Target recorded at startup')
    ).toBeVisible();
    expect(screen.getByText('Project environment → App')).toBeVisible();
  });

  it('shows database changes, credential rotation, and a known migration with an unknown baseline', () => {
    const primary = { database_id: 'db-1', database_name: 'orders-primary', access: 'read_write' };
    const replacement = { database_id: 'db-2', database_name: 'orders-v2', access: 'read_only' };
    useReleaseDiff.mockReturnValue(
      ready(
        diff({
          bindings: {
            runtime: {
              from_known: true,
              to_known: true,
              items: [
                {
                  key: 'DATABASE_URL',
                  change: 'changed',
                  from: primary,
                  to: replacement,
                  database_changed: true,
                  access_changed: true,
                },
                {
                  key: 'REPORTS_URL',
                  change: 'changed',
                  from: primary,
                  to: primary,
                  credential_change: 'rotated',
                },
              ],
            },
            migration: {
              from_known: false,
              to_known: true,
              items: [
                {
                  key: 'MIGRATION_URL',
                  change: 'unknown',
                  to: { ...primary, access: 'migration' },
                },
              ],
            },
          },
        })
      )
    );
    render(<DeploymentDiff deploymentId="dep-1" />);
    expect(screen.getByText('orders-primary (read write) → orders-v2 (read only)')).toBeVisible();
    expect(screen.getByText('Database switched')).toBeVisible();
    expect(screen.getByText('Access changed')).toBeVisible();
    expect(screen.getByText('Credentials rotated')).toBeVisible();
    expect(screen.getByText('Baseline binding unknown')).toBeVisible();
    expect(screen.getByText('— → orders-primary (migration)')).toBeVisible();
  });

  it('keeps the evidence visible when one side is unavailable', () => {
    useReleaseDiff.mockReturnValue(
      ready(
        diff({
          config: {
            known: false,
            note: 'comparable configuration evidence is unavailable for these releases',
            from_evidence: { source: 'unavailable', scope: 'production' },
            to_evidence: { source: 'recorded_at_startup', scope: 'production' },
            variables: [],
            secrets: [],
          },
        })
      )
    );
    render(<DeploymentDiff deploymentId="dep-1" />);
    expect(screen.getByText('Baseline unavailable · Target recorded at startup')).toBeVisible();
    expect(screen.getByText(/Unknown: comparable configuration evidence/)).toBeVisible();
  });

  it('shows each section of what changed, by key and never by value', () => {
    useReleaseDiff.mockReturnValue(ready(diff()));
    render(<DeploymentDiff deploymentId="dep-1" />);
    const region = screen.getByRole('region', { name: 'What changed' });
    expect(region).toHaveTextContent('new code, 2 config keys, 1 package');
    expect(region).toHaveTextContent('v41');
    expect(region).toHaveTextContent('v42');
    expect(within(region).getByRole('link', { name: /compare on github/i })).toHaveAttribute(
      'href',
      'https://github.com/acme/api/compare/aaaaaaa1111...bbbbbbb2222'
    );
    expect(region).toHaveTextContent('LOG_LEVEL');
    expect(region).toHaveTextContent('STRIPE_KEY');
    expect(region).toHaveTextContent(/values are never shown/i);
    expect(region).toHaveTextContent('express');
    expect(region).toHaveTextContent('4.18.2');
    expect(region).toHaveTextContent('min_instances');
    expect(region).toHaveTextContent('npm run migrate:v2');
  });

  it('distinguishes a pending release command from unavailable run evidence', () => {
    useReleaseDiff.mockReturnValue(
      ready(
        diff({
          database: {
            changed: false,
            from_release_command: 'npm run migrate',
            to_release_command: 'npm run migrate',
            from_run: { status: 'unavailable' },
            to_run: { status: 'pending' },
          },
        })
      )
    );
    render(<DeploymentDiff deploymentId="dep-1" />);
    expect(screen.getByText('Run evidence unavailable')).toBeVisible();
    expect(screen.getByText('Waiting to run')).toBeVisible();
    expect(screen.queryByRole('link', { name: /release task details/i })).not.toBeInTheDocument();
  });

  it('does not link a compare URL that is not GitHub over https', () => {
    useReleaseDiff.mockReturnValue(
      ready(
        diff({
          code: {
            changed: true,
            image_changed: false,
            compare_url: 'javascript:alert(1)',
          },
        })
      )
    );
    render(<DeploymentDiff deploymentId="dep-1" />);
    expect(screen.queryByRole('link', { name: /compare on github/i })).not.toBeInTheDocument();
  });

  it('says a section is unknown with the reason instead of claiming nothing changed', () => {
    useReleaseDiff.mockReturnValue(
      ready(
        diff({
          config: {
            known: false,
            note: 'the config history no longer reaches one of these releases',
            variables: [],
            secrets: [],
          },
          dependencies: {
            known: false,
            note: 'image releases have no build SBOM',
            added: [],
            removed: [],
            changed: [],
          },
        })
      )
    );
    render(<DeploymentDiff deploymentId="dep-1" />);
    expect(
      screen.getByText(/config history no longer reaches one of these releases/)
    ).toBeInTheDocument();
    expect(screen.getByText(/image releases have no build SBOM/)).toBeInTheDocument();
  });

  it('says a first release has nothing to compare with', () => {
    useReleaseDiff.mockReturnValue(
      ready(
        diff({
          from: undefined,
          summary: 'first release',
          config: {
            known: false,
            note: "this is the app's first release",
            variables: [],
            secrets: [],
          },
          runtime: [],
        })
      )
    );
    render(<DeploymentDiff deploymentId="dep-1" />);
    expect(screen.getByText(/nothing earlier to compare with/i)).toBeInTheDocument();
  });

  it('marks a truncated package list', () => {
    useReleaseDiff.mockReturnValue(
      ready(
        diff({
          dependencies: {
            known: true,
            added: [{ name: 'left-pad', to: '1.3.0' }],
            removed: [],
            changed: [],
            truncated: true,
          },
        })
      )
    );
    render(<DeploymentDiff deploymentId="dep-1" />);
    expect(screen.getByText(/at most 100 per list/i)).toBeInTheDocument();
  });

  it('is labelled with the deploy-diff stage', () => {
    useReleaseDiff.mockReturnValue(ready(diff()));
    render(<DeploymentDiff deploymentId="dep-1" />);
    expect(screen.getByRole('region', { name: 'What changed' })).toHaveTextContent('Beta');
  });

  it('keeps the read states apart', () => {
    useReleaseDiff.mockReturnValue({
      data: undefined,
      isPending: false,
      error: new ApiError({ status: 404, code: 'not_found', title: 'Not found', detail: 'gone' }),
      refetch: vi.fn(),
    });
    render(<DeploymentDiff deploymentId="dep-1" />);
    expect(screen.getByRole('alert')).toHaveTextContent('gone');
  });
});

describe('DeploymentDiff against what serves', () => {
  const serving = (rows: Partial<Deployment>[], complete = true) =>
    ready({ rows: rows.map((row) => release(row)), complete });

  it('offers what serves now when it is not the release before, and compares with it', async () => {
    useServingRows.mockReturnValue(
      serving([{ id: 'dep-9', revision: 45, status: 'live', traffic_percent: 100 }])
    );
    useReleaseDiff.mockImplementation((_id: string, against?: string) =>
      ready(
        against === 'dep-9'
          ? diff({
              from: { deployment_id: 'dep-9', revision: 45, created_at: '2026-10-31T11:00:00Z' },
              summary: 'new code against what serves',
            })
          : diff()
      )
    );
    render(<DeploymentDiff deploymentId="dep-1" slug="alpha" deployment={release()} />);
    const region = screen.getByRole('region', { name: 'What changed' });
    expect(region).toHaveTextContent('gregale release diff dep-1 --against dep-0 --app alpha');
    const compare = within(region).getByRole('group', { name: 'Compare with' });
    await userEvent.click(within(compare).getByRole('button', { name: 'Serving v45' }));
    expect(useReleaseDiff).toHaveBeenLastCalledWith('dep-1', 'dep-9');
    expect(region).toHaveTextContent('new code against what serves');
    expect(region).toHaveTextContent('gregale release diff dep-1 --against dep-9 --app alpha');
  });

  it('says the release before is what serves, with no switch to make', () => {
    useServingRows.mockReturnValue(
      serving([{ id: 'dep-0', revision: 41, status: 'live', traffic_percent: 100 }])
    );
    useReleaseDiff.mockReturnValue(ready(diff()));
    render(<DeploymentDiff deploymentId="dep-1" slug="alpha" deployment={release()} />);
    const region = screen.getByRole('region', { name: 'What changed' });
    expect(within(region).queryByRole('group', { name: 'Compare with' })).toBeNull();
    expect(region).toHaveTextContent(/v41 serves now/i);
  });

  it('names each share during a canary and leaves out the release itself', () => {
    useServingRows.mockReturnValue(
      serving([
        { id: 'dep-1', revision: 42, status: 'live', traffic_percent: 10 },
        { id: 'dep-9', revision: 45, status: 'live', traffic_percent: 90 },
      ])
    );
    useReleaseDiff.mockReturnValue(ready(diff()));
    render(
      <DeploymentDiff
        deploymentId="dep-1"
        slug="alpha"
        deployment={release({ status: 'live', traffic_percent: 10 })}
      />
    );
    const compare = screen.getByRole('group', { name: 'Compare with' });
    expect(
      within(compare)
        .getAllByRole('button')
        .map((b) => b.textContent)
    ).toEqual(['Default comparison', 'Serving v45 · 90%']);
  });

  it('shows recorded traffic weights and lets the user select an exact baseline', async () => {
    const recorded = diff({
      from: undefined,
      summary: 'multiple releases were serving before it took traffic',
      baseline: {
        source: 'recorded_at_first_traffic',
        serving_before: [
          { deployment_id: 'dep-8', revision: 39, scope: 'production', traffic_percent: 90 },
          { deployment_id: 'dep-9', revision: 40, scope: 'production', traffic_percent: 10 },
        ],
      },
    });
    useReleaseDiff.mockImplementation((_id: string, against?: string) =>
      ready(against ? diff({ baseline: { source: 'explicit_pair' } }) : recorded)
    );
    render(<DeploymentDiff deploymentId="dep-1" slug="alpha" deployment={release()} />);
    expect(screen.getByText('Recorded at first traffic')).toBeInTheDocument();
    expect(screen.getByText(/multiple releases were serving/)).toBeInTheDocument();
    expect(screen.queryByText(/nothing earlier/)).not.toBeInTheDocument();
    expect(screen.queryByText(/gregale release diff/)).not.toBeInTheDocument();
    const roster = screen.getByRole('list', { name: 'Serving before first traffic' });
    expect(
      within(roster).getByRole('button', { name: /v39 · production · 90%/ })
    ).toBeInTheDocument();
    await userEvent.click(within(roster).getByRole('button', { name: /v40 · production · 10%/ }));
    expect(useReleaseDiff).toHaveBeenLastCalledWith('dep-1', 'dep-9');
    expect(screen.getByText('Selected by you')).toBeInTheDocument();
  });

  it('says when what serves could not be found in the history it read', () => {
    useServingRows.mockReturnValue(serving([], false));
    useReleaseDiff.mockReturnValue(ready(diff()));
    render(<DeploymentDiff deploymentId="dep-1" slug="alpha" deployment={release()} />);
    expect(screen.getByRole('region', { name: 'What changed' })).toHaveTextContent(
      /what serves now is not in the releases read/i
    );
  });

  it('asks nothing about serving without the app', () => {
    useServingRows.mockReturnValue(serving([]));
    useReleaseDiff.mockReturnValue(ready(diff()));
    render(<DeploymentDiff deploymentId="dep-1" />);
    expect(useServingRows).toHaveBeenLastCalledWith('', 'default', { enabled: false });
  });
});
