import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfirmProvider } from '@/components/ui/confirm';
import { spyApi } from '@/test/api';
import type { ProjectScope } from '@/lib/project-scope';

// No project chosen by default (lib/project-scope.ts); the scope cases set one.
const NO_PROJECT: ProjectScope = {
  project: null,
  label: '',
  appSlugs: null,
  settled: true,
  choices: [],
};
const scope = vi.hoisted(() => ({ current: null as unknown as ProjectScope }));
vi.mock('@/lib/project-scope', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/project-scope')>()),
  useProjectScope: () => scope.current,
}));

const toast = vi.fn();
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ account: { id: 'acct-1', plan: 'pro' } }) }));
vi.mock('@/components/ui/toast', () => ({ useToast: () => ({ toast }) }));

const { IntegrationsBody } = await import('./integrations-body');
type View = 'integrations' | 'ai';

const SECRET = 'Bearer sk-live-do-not-echo-0123456789';
const POLICY = { rate_per_second: 10, burst: 20, max_in_flight: 10, request_timeout_ms: 30000 };
const integration = (over: { id: string; name: string } & Record<string, unknown>) => ({
  origin: 'https://api.example.com',
  allowed_methods: ['GET'],
  allowed_path_prefixes: ['/'],
  enabled: true,
  runs_enabled: false,
  credential_source: 'customer_sealed',
  credential_configured: false,
  owner_kind: 'customer',
  daily_request_limit: null,
  request_policy: POLICY,
  ...over,
});
const OPENAI = integration({
  id: '00000000-0000-4000-8000-000000000012',
  name: 'openai',
  origin: 'https://api.openai.com',
  credential_configured: true,
  daily_request_limit: 10000,
  ai_provider: 'openai',
  ai_daily_token_limit: 2000000,
});
const GEOCODER = integration({ id: '00000000-0000-4000-8000-000000000013', name: 'geocoder' });

const ok = (data: unknown) => ({ data, response: new Response() });
const noContent = () => ({ data: undefined, response: new Response(null, { status: 204 }) });
const capabilities = (enabled: boolean) => ({
  registry_version: 1,
  plan: 'pro',
  capabilities: [
    {
      key: 'ai-gateway',
      name: 'AI gateway',
      category: 'data',
      description: 'LLM calls through managed integrations.',
      maturity: 'preview',
      plans: enabled ? ['hobby', 'pro', 'scale'] : ['scale'],
      docs_url: '/docs/ai-gateway',
      acceptance: 'test',
      enabled,
      ...(enabled ? {} : { unavailable_reason: 'plan_not_entitled' }),
    },
  ],
});

type Init = { params?: { path?: Record<string, string> }; body?: Record<string, unknown> };
let items: Record<string, unknown>[];
let aiEnabled: boolean;
let compareEnabled = false;
let showQualityCost = false;
let promotionReady = false;
let canariesEnabled = false;
let tasksEnabled = false;
const testRoute = {
  id: 'r',
  name: 'test-route',
  format: 'openai',
  targets: [
    { integration_id: OPENAI.id, model: 'gpt-first' },
    { integration_id: OPENAI.id, model: 'gpt-second' },
  ],
};
const quoteTarget = { provider: 'openai', model: 'gpt-first', estimate_millicents: 100 };
const quote = {
  state: 'ready',
  quote: 'reviewed',
  target: 2,
  baseline: quoteTarget,
  candidate: { ...quoteTarget, model: 'gpt-second' },
  judge: quoteTarget,
};
let get: ReturnType<typeof spyApi>;
let post: ReturnType<typeof spyApi>;
let put: ReturnType<typeof spyApi>;
let del: ReturnType<typeof spyApi>;

beforeEach(() => {
  scope.current = NO_PROJECT;
  toast.mockReset();
  items = [OPENAI, GEOCODER];
  aiEnabled = true;
  compareEnabled = false;
  showQualityCost = false;
  promotionReady = false;
  canariesEnabled = false;
  tasksEnabled = false;
  get = spyApi('GET').mockImplementation(async (path, init) => {
    const id = (init as Init | undefined)?.params?.path?.integration;
    switch (path) {
      case '/v1/capabilities':
        return ok(capabilities(aiEnabled));
      case '/v1/outbound/integrations':
        return ok({ items });
      case '/v1/outbound/integrations/{integration}/usage':
        return ok({
          daily_request_count: id === OPENAI.id ? 8731 : 0,
          daily_request_limit: id === OPENAI.id ? 10000 : null,
          usage_date: '2026-10-16',
          resets_at: '2026-10-17T00:00:00Z',
        });
      case '/v1/outbound/integrations/{integration}/ai-usage':
        return ok({
          usage_date: '2026-10-16',
          ai_provider: 'openai',
          daily_token_count: 1500,
          daily_token_limit: 2000000,
          resets_at: '2026-10-17T00:00:00Z',
          daily_cost_millicents: 250000,
          daily_cost_limit_millicents: null,
          items: ['app-a', 'app-b'].map((caller) => ({
            caller,
            model: 'gpt-4o-mini',
            requests: 10,
            error_requests: 1,
            usage_unknown_requests: 0,
            input_tokens: 500,
            cached_input_tokens: 0,
            cache_write_tokens: 0,
            output_tokens: 250,
            cost_millicents: 125000,
            images: 0,
            audio_seconds: 0,
            characters: 0,
          })),
        });
      case '/v1/outbound/integrations/{integration}/ai-alerts':
        return ok({ items: [] });
      case '/v1/apps':
        return ok([{ id: 'app-1', slug: 'extractor' }]);
      case '/v1/apps/{slug}/ai-rollouts':
        return ok({
          items: [{ id: 'study-1', state: 'running', config: { task_type: 'ticket' } }],
        });
      case '/v1/apps/{slug}/ai-task-studies':
        return ok({ items: [{ id: 'study-1', task_type: 'support' }] });
      case '/v1/apps/{slug}/ai-rollouts/{rollout}':
      case '/v1/apps/{slug}/ai-task-studies/{study}': {
        const metrics = {
          completion_percent: 80,
          outcome_coverage_percent: 100,
          quality_percent: 90,
          quality_passed: 72,
          p50_completion_ms: 500,
          p95_completion_ms: 800,
          completed: 80,
          tasks: 100,
          pending: 0,
          missing: 0,
          failed: 20,
          gateway_calls: 100,
          provider_attempts: 120,
          failed_calls: 0,
          uncertain_spend_tasks: 0,
          without_calls: 0,
          off_route_tasks: 0,
        };
        const report = {
          study: {
            id: 'study-1',
            control_route: 'r',
            candidate_route: 'other',
            min_completion_percent: 75,
            min_quality_percent: 80,
            max_p95_ms: 900,
            deadline_minutes: 60,
          },
          as_of: '2026-12-17T11:00:00Z',
          control: {
            ...metrics,
            ai_spend_millicents: 1200000,
            ai_millicents_per_completion: 15000,
          },
          candidate: {
            ...metrics,
            completed: 50,
            completion_percent: 50,
            failed: 50,
            ai_spend_millicents: 1000000,
            ai_millicents_per_completion: 20000,
          },
          groups: [
            {
              ...metrics,
              ai_spend_millicents: 1200000,
              ai_millicents_per_completion: 15000,
              arm: 'control',
              dimension: 'model',
              value: 'model-one',
            },
          ],
          recommendation: {
            action: 'keep_control',
            reasons: ['completion_threshold'],
            estimated_savings_millicents_per_completion: -5000,
            lower_95_millicents: -9000,
            upper_95_millicents: -1000,
          },
        };
        if (promotionReady) {
          report.candidate = {
            ...report.control,
            ai_spend_millicents: 800000,
            ai_millicents_per_completion: 10000,
          };
          report.recommendation = {
            action: 'suggest_candidate',
            reasons: [],
            estimated_savings_millicents_per_completion: 5000,
            lower_95_millicents: 1000,
            upper_95_millicents: 9000,
          };
        }
        if (path.includes('ai-rollouts'))
          return ok({
            report,
            quality_cost: showQualityCost
              ? {
                  control: { tasks: 100, passed: 72, pass_percent: 72, millicents_per_pass: 16666 },
                  candidate: {
                    tasks: 100,
                    passed: 69,
                    pass_percent: 69,
                    millicents_per_pass: 11594,
                  },
                  pass_gap_pp: -3,
                  pass_gap_lower_95_pp: -15.3,
                  pass_gap_upper_95_pp: 9.6,
                  savings_millicents_per_pass: 5072,
                  lower_95_millicents: 1000,
                  upper_95_millicents: 9144,
                  break_even_status: 'already_cheaper',
                  action: promotionReady ? 'keep_control' : 'suggest_candidate',
                  disagrees: true,
                  reasons: promotionReady ? ['pass_loss_not_ruled_out'] : [],
                }
              : undefined,
            rollout: {
              id: 'study-1',
              state: 'running',
              config: {
                deployment_id: 'deployment',
                max_pass_loss_pp: showQualityCost ? 1.5 : undefined,
                task_type: 'ticket',
                prompt_version: 2,
                success_rule: 'resolved',
                control_route: 'one',
                candidate_route: 'two',
              },
              prompt: 'support',
              revision: 7,
              closes_at: report.as_of,
            },
            matures_at: report.as_of,
            eligible_tasks: 2000,
            open_calls: 0,
            control_fallback_percent: 4,
            candidate_fallback_percent: 12,
            targets: [],
          });
        return ok(report);
      }
      case '/v1/outbound/ai-routes':
        if (canariesEnabled) return ok({ items: [], task_rollouts_enabled: true });
        if (tasksEnabled) return ok({ items: [testRoute], task_outcomes_enabled: true });
        return ok(
          compareEnabled ? { items: [testRoute], comparison_enabled: true } : { items: [] }
        );
      case '/v1/outbound/ai-routes/{route}/comparisons/{comparison}':
        return ok({
          ...quote,
          state: 'done',
          id: 'run',
          verdict: 'pass',
          losses: 0,
          scored: 1,
          spent_millicents: 30,
          pairs: [
            {
              id: 'fixture-1',
              verdict: 'tie',
              baseline: { text: 'First answer', cost_millicents: 10 },
              candidate: { text: 'Next answer', cost_millicents: 10 },
            },
          ],
        });
      default:
        throw new Error(`unexpected GET ${path}`);
    }
  });
  post = spyApi('POST').mockImplementation(async (path, init) => {
    if (path === '/v1/apps/{slug}/ai-rollouts/{rollout}/decision') return ok({ state: 'promoted' });
    if (path === '/v1/outbound/ai-routes/{route}/comparisons')
      return ok((init as Init).body?.quote ? { ...quote, state: 'pending', id: 'run' } : quote);
    if (path !== '/v1/outbound/integrations') throw new Error(`unexpected POST ${path}`);
    const body = (init as Init).body!;
    const created = integration({
      id: '00000000-0000-4000-8000-0000000000c1',
      name: String(body.name),
      ...body,
    });
    items = [...items, created];
    return { data: created, response: new Response(null, { status: 201 }) };
  });
  put = spyApi('PUT').mockImplementation(async (path, init) => {
    if (path === '/v1/outbound/ai-routes/{route}/canary') return ok({});
    if (path === '/v1/outbound/integrations/{integration}/credential') {
      const id = (init as Init).params!.path!.integration;
      items = items.map((i) => (i.id === id ? { ...i, credential_configured: true } : i));
      return noContent();
    }
    throw new Error(`unexpected PUT ${path}`);
  });
  del = spyApi('DELETE').mockImplementation(async (path, init) => {
    if (path !== '/v1/outbound/integrations/{integration}') throw new Error(`unexpected DELETE`);
    const id = (init as Init).params!.path!.integration;
    items = items.filter((i) => i.id !== id);
    return noContent();
  });
});

afterEach(() => {
  for (const spy of [get, post, put, del]) spy.mockRestore();
});

function Harness({ initial }: { initial: View }) {
  const [view, setView] = useState<View>(initial);
  return <IntegrationsBody view={view} onView={setView} />;
}

function renderPage(initial: View = 'integrations') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ConfirmProvider>
        <Harness initial={initial} />
      </ConfirmProvider>
    </QueryClientProvider>
  );
  return client;
}

async function openRow(name: string) {
  const user = userEvent.setup();
  await user.click(await screen.findByText(name));
  return { user, dialog: within(await screen.findByRole('dialog', { name })) };
}

describe('Integrations page', () => {
  it('lists integrations with credential state and today’s usage against the budget', async () => {
    renderPage();
    const openai = (await screen.findByText('openai')).closest('tr')!;
    expect(within(openai).getByText('Credential set')).toBeInTheDocument();
    await waitFor(() => expect(openai).toHaveTextContent('8,731 / 10,000'));
    const geocoder = screen.getByText('geocoder').closest('tr')!;
    expect(within(geocoder).getByText('No credential')).toBeInTheDocument();
    await waitFor(() => expect(geocoder).toHaveTextContent('0 / no limit'));
  });

  it('shows when the daily budget resets as a time, with the exact time on hover', async () => {
    renderPage();
    const { dialog } = await openRow('openai');
    const resets = await waitFor(() => dialog.getByRole('time'));
    expect(resets).toHaveAttribute('dateTime', '2026-10-17T00:00:00.000Z');
    expect(resets).toHaveAttribute('title', expect.stringContaining('2026'));
    expect(resets.textContent).not.toBe('2026-10-17T00:00:00Z');
  });

  it('creates an integration and goes straight to its credential', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: /New integration/ }));
    const dialog = within(await screen.findByRole('dialog', { name: 'New integration' }));
    await user.type(dialog.getByRole('textbox', { name: 'Name' }), 'payments-api');
    const origin = dialog.getByRole('textbox', { name: 'Origin' });
    await user.clear(origin);
    await user.type(origin, 'https://api.payments.example');
    await user.click(dialog.getByRole('checkbox', { name: 'POST' }));
    await user.click(dialog.getByRole('button', { name: 'Create integration' }));

    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][0]).toBe('/v1/outbound/integrations');
    expect((post.mock.calls[0][1] as Init).body).toEqual({
      name: 'payments-api',
      origin: 'https://api.payments.example',
      allowed_methods: ['GET', 'POST'],
      allowed_path_prefixes: ['/'],
    });
    const detail = within(await screen.findByRole('dialog', { name: 'payments-api' }));
    expect(detail.getByText(/No credential is set/)).toBeInTheDocument();
  });

  it('sends a credential once and never renders or caches it', async () => {
    const client = renderPage();
    const { user, dialog } = await openRow('geocoder');
    await user.click(dialog.getByRole('button', { name: 'Credential' }));
    const input = dialog.getByLabelText('Authorization value');
    expect(input).toHaveAttribute('type', 'password');
    await user.type(input, SECRET);
    await user.click(dialog.getByRole('button', { name: 'Save credential' }));

    await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
    expect(put.mock.calls[0][0]).toBe('/v1/outbound/integrations/{integration}/credential');
    expect((put.mock.calls[0][1] as Init).body).toEqual({ authorization: SECRET });
    expect(await dialog.findByText(/A credential is set/)).toBeInTheDocument();
    expect(dialog.getByLabelText('New Authorization value')).toHaveValue('');
    expect(document.body.innerHTML).not.toContain(SECRET);
    expect(JSON.stringify(toast.mock.calls)).not.toContain(SECRET);
    const cached = [
      ...client
        .getQueryCache()
        .getAll()
        .map((q) => q.state),
      ...client
        .getMutationCache()
        .getAll()
        .map((m) => m.state),
    ];
    expect(JSON.stringify(cached)).not.toContain(SECRET);
  });

  it('deletes only after typing the name to confirm', async () => {
    renderPage();
    const { user, dialog } = await openRow('openai');
    await user.click(dialog.getByRole('button', { name: 'Delete integration…' }));
    let confirm = within(await screen.findByRole('dialog', { name: 'Delete openai?' }));
    expect(confirm.getByRole('button', { name: 'Delete integration' })).toBeDisabled();
    await user.click(confirm.getByRole('button', { name: 'Cancel' }));
    expect(del).not.toHaveBeenCalled();

    await user.click(dialog.getByRole('button', { name: 'Delete integration…' }));
    confirm = within(await screen.findByRole('dialog', { name: 'Delete openai?' }));
    await user.type(confirm.getByRole('textbox'), 'openai');
    await user.click(confirm.getByRole('button', { name: 'Delete integration' }));
    await waitFor(() => expect(del).toHaveBeenCalledTimes(1));
    expect((del.mock.calls[0][1] as Init).params?.path).toEqual({ integration: OPENAI.id });
    await waitFor(() => expect(screen.queryByText('openai')).not.toBeInTheDocument());
  });

  it.each([false, true])(
    'keeps the live decision authoritative on disagreement (ready %s)',
    async (ready) => {
      canariesEnabled = true;
      promotionReady = ready;
      showQualityCost = true;
      const user = userEvent.setup();
      renderPage('ai');
      await user.click(
        await screen.findByRole('button', { name: 'Review task canaries' }, { timeout: 8000 })
      );
      const comparison = await screen.findByRole('region', { name: 'Quality cost comparison' });
      expect(comparison).toHaveTextContent('Recommendations differ');
      expect(comparison).toHaveTextContent('-3.00 pp');
      expect(comparison).toHaveTextContent('1.5 percentage points');
      expect(comparison).toHaveTextContent('95% interval');
      expect(!!screen.queryByRole('button', { name: 'Review promotion' })).toBe(ready);
      expect(post).not.toHaveBeenCalled();
    }
  );

  it('requires confirmation before promoting the exact reviewed revision', async () => {
    canariesEnabled = true;
    promotionReady = true;
    const user = userEvent.setup();
    renderPage('ai');
    await user.click(
      await screen.findByRole('button', { name: 'Review task canaries' }, { timeout: 8000 })
    );
    await user.click(await screen.findByRole('button', { name: 'Review promotion' }));
    expect(post).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Confirm promotion' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][0]).toBe('/v1/apps/{slug}/ai-rollouts/{rollout}/decision');
    expect((post.mock.calls[0][1] as Init).body).toEqual({ action: 'promote', revision: 7 });
  });
  it('opens live task decisions independently and withholds promotion when evidence fails', async () => {
    canariesEnabled = true;
    const user = userEvent.setup();
    renderPage('ai');
    const button = await screen.findByRole(
      'button',
      { name: 'Review task canaries' },
      { timeout: 8000 }
    );
    expect(get.mock.calls.some(([path]) => String(path).includes('ai-rollouts'))).toBe(false);
    await user.click(button);
    const table = await screen.findByRole('table', { name: 'Live task canary' });
    expect(table).toHaveTextContent('$0.20');
    expect(table).toHaveTextContent('12.0%');
    expect(screen.queryByRole('region', { name: 'Quality cost comparison' })).toBeNull();
    expect(screen.getByText('Keep control')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Review promotion' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Compare task outcomes' })).not.toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });
  it('opens the task report independently of the comparison playground', async () => {
    tasksEnabled = true;
    const user = userEvent.setup();
    renderPage('ai');
    const toggle = await screen.findByRole(
      'button',
      { name: 'Compare task outcomes' },
      { timeout: 5000 }
    );
    expect(get.mock.calls.some(([path]) => String(path).includes('ai-task-studies'))).toBe(false);
    await user.click(toggle);
    expect(await screen.findByText('Keep the control route')).toBeInTheDocument();
    expect(screen.getByText('$0.20')).toBeInTheDocument();
    expect(screen.getByText('control · model-one')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Outcomes' }));
    const table = within(screen.getByRole('table', { name: 'Assigned routes' }));
    expect(table.getByRole('columnheader', { name: 'Missing' })).toBeInTheDocument();
    expect(table.getByRole('columnheader', { name: 'Pending' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Traffic' }));
    expect(table.getByRole('columnheader', { name: 'Attempts' })).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Breakdown'), 'deployment');
    expect(screen.getByRole('table', { name: 'Tasks by deployment' })).toBeInTheDocument();

    expect(screen.queryByRole('button', { name: 'Compare models' })).not.toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    expect(put).not.toHaveBeenCalled();
  });
  it('shows AI usage by model when the ai-gateway capability is available', async () => {
    renderPage('ai');
    const table = (await screen.findByText('gpt-4o-mini')).closest('tr')!;
    // Two callers of one model roll up into one row.
    expect(table).toHaveTextContent('20');
    expect(table).toHaveTextContent('$2.50');
    expect(screen.queryByRole('button', { name: 'Review task canaries' })).not.toBeInTheDocument();
    expect(get.mock.calls.some(([path]) => String(path).includes('ai-rollouts'))).toBe(false);
    expect(screen.queryByRole('button', { name: 'Compare task outcomes' })).not.toBeInTheDocument();
    expect(get.mock.calls.some(([path]) => String(path).includes('ai-task-studies'))).toBe(false);
    expect(screen.queryByRole('button', { name: 'Compare models' })).not.toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    expect(screen.getByText('No budget threshold has been crossed.')).toBeInTheDocument();
  });

  it('requires review before spending and explicit approval before a live canary', async () => {
    compareEnabled = true;
    const user = userEvent.setup();
    renderPage('ai');
    await user.click(
      await screen.findByRole('button', { name: 'Compare models' }, { timeout: 5000 })
    );
    await user.type(screen.getByRole('textbox', { name: /Test examples/ }), 'hello');
    await user.click(screen.getByRole('button', { name: 'Estimate cost' }));
    expect(await screen.findByText(/Estimated test cost/)).toHaveTextContent('$0.00300');
    expect(post).toHaveBeenCalledTimes(1);
    expect((post.mock.calls[0][1] as Init).body?.quote).toBeUndefined();
    await user.click(screen.getByRole('button', { name: 'Approve and run comparison' }));
    expect(await screen.findByText('Next answer', {}, { timeout: 5000 })).toBeInTheDocument();
    expect((post.mock.calls[1][1] as Init).body?.quote).toBe('reviewed');
    expect(screen.getByRole('button', { name: 'Approve 5% live canary' })).toBeInTheDocument();
    expect(put).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Approve 5% live canary' }));
    expect((put.mock.calls[0][1] as Init).body).toMatchObject({
      comparison_id: 'run',
      percent: 5,
      target: 2,
      max_cost_increase_percent: 20,
      max_flagged_rate_increase: 2,
    });
  });
  it('only estimates selected captures and invalidates approval on filter changes', async () => {
    compareEnabled = true;
    const user = userEvent.setup();
    renderPage('ai');
    await user.click(
      await screen.findByRole('button', { name: 'Compare models' }, { timeout: 5000 })
    );
    await user.selectOptions(screen.getByRole('combobox', { name: 'Test source' }), 'captures');
    await screen.findByRole('option', { name: 'extractor' });
    await user.selectOptions(screen.getByRole('combobox', { name: 'Application' }), 'app-1');
    const feature = screen.getByRole('textbox', { name: /Feature tag/ });
    await user.type(feature, 'total');
    await user.type(screen.getByRole('textbox', { name: /Logged baseline model/ }), 'v2');
    post.mockResolvedValueOnce(
      ok({
        ...quote,
        quote: undefined,
        eligible: ['one', 'two'],
        previews: { one: 'Redacted invoice' },
        excluded: { no_capture: 3 },
      })
    );
    await user.click(screen.getByRole('button', { name: 'Find captures' }));
    expect(await screen.findByText('3 excluded · no capture')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Estimate cost' })).toBeDisabled();
    await user.click(screen.getByRole('checkbox', { name: /Redacted invoice/ }));
    await user.click(screen.getByRole('button', { name: 'Estimate cost' }));
    expect((post.mock.calls[1][1] as Init).body).toMatchObject({
      app_id: 'app-1',
      feature: 'total',
      capture_model: 'v2',
      capture_ids: ['one'],
    });
    expect(
      await screen.findByRole('button', { name: 'Approve and run comparison' })
    ).toBeInTheDocument();
    await user.clear(feature);
    expect(
      screen.queryByRole('button', { name: 'Approve and run comparison' })
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Redacted invoice')).not.toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(2);
    expect(put).not.toHaveBeenCalled();
  });
  it('explains the capability instead of calling AI endpoints when it is not available', async () => {
    aiEnabled = false;
    renderPage('ai');
    expect(await screen.findByText(/Not included in your plan/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View plans' })).toBeInTheDocument();
    const paths = get.mock.calls.map(([path]) => path);
    expect(paths.filter((p) => /ai-|ai_/.test(p))).toEqual([]);
  });
});

describe('Integrations in a project', () => {
  it('keeps every integration and says they are account-wide', async () => {
    scope.current = {
      project: 'acme-shop',
      label: 'acme-shop',
      appSlugs: new Set(['api-gateway']),
      settled: true,
      choices: [],
    };
    renderPage();
    expect(await screen.findByText('openai')).toBeInTheDocument();
    expect(screen.getByText('geocoder')).toBeInTheDocument();
    expect(screen.getByText('Account-wide — not limited to acme-shop.')).toBeInTheDocument();
  });

  it('adds no note without a project', async () => {
    renderPage();
    expect(await screen.findByText('openai')).toBeInTheDocument();
    expect(screen.queryByText(/not limited to/)).not.toBeInTheDocument();
  });

  it('lists the account’s integrations while membership loads, already marked account-wide', async () => {
    scope.current = {
      project: 'acme-shop',
      label: 'acme-shop',
      appSlugs: null,
      settled: false,
      choices: [],
    };
    renderPage();
    expect(await screen.findByText('openai')).toBeInTheDocument();
    expect(screen.getByText('Account-wide — not limited to acme-shop.')).toBeInTheDocument();
  });
});
