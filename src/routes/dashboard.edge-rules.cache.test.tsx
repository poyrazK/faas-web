import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import type { EdgeRule } from '@/lib/api/queries';
import { cacheEdgeRule } from '@/test/edge-rules';

// No project chosen (lib/project-scope.ts): the page behaves as before.
vi.mock('@/lib/project-scope', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/project-scope')>()),
  useProjectScope: () => ({ project: null, label: '', appSlugs: null, settled: true, choices: [] }),
}));

const state = vi.hoisted(() => ({
  capability: 'available',
  accountId: 'account-a',
  rules: [] as unknown[],
  update: vi.fn(),
  remove: vi.fn(),
  confirm: vi.fn(),
  toast: vi.fn(),
  check: vi.fn(),
  runCheck: vi.fn(),
  resetCheck: vi.fn(),
}));
vi.mock('@/lib/api/queries', () => ({
  useCorsPresets: () => ({ data: { presets: [] }, isPending: false, error: null }),
  useEdgeRules: () => ({ data: state.rules, isPending: false, error: null, refetch: vi.fn() }),
  useAppEdgeRules: () => ({ data: state.rules, isPending: false, error: null, refetch: vi.fn() }),
  useApps: () => ({ data: [{ id: 'app-1', slug: 'api' }] }),
  useDeleteEdgeRule: () => ({ mutateAsync: state.remove }),
  useUpdateEdgeRule: () => ({ mutateAsync: state.update }),
}));
vi.mock('@/lib/api/cache-check', () => ({
  useCheckEdgeRuleCache: state.check,
  useInspectEdgeRuleCache: () => ({ reset: vi.fn() }),
}));
vi.mock('@/lib/api/cache-saved-checks', () => ({
  useCreateCacheSavedCheck: () => ({ reset: vi.fn() }),
}));
vi.mock('@/lib/auth', () => ({
  useAuth: () => ({ account: { id: state.accountId, plan: 'hobby' } }),
}));
vi.mock('@/lib/api/capabilities', () => ({
  useCapability: () => ({ accountId: state.accountId, state: state.capability, refresh: vi.fn() }),
  useCapabilityAccess: () => ({ access: 'on', refresh: vi.fn() }),
}));
vi.mock('@/components/ui/confirm', () => ({ useConfirm: () => state.confirm }));
vi.mock('@/components/ui/toast', () => ({ useToast: () => ({ toast: state.toast }) }));
vi.mock('@/components/dashboard/cors-presets', () => ({ CorsPresetsPanel: () => null }));
vi.mock('@/components/dashboard/edge-rules/edge-rules-extras', () => ({
  EdgeRulesExtras: () => null,
}));
vi.mock('@/components/dashboard/edge-rules/dialog', () => ({ EdgeRuleDialog: () => null }));

import { EdgeRulesBody } from '@/components/dashboard/pages/edge-rules';

const cacheRule: EdgeRule = cacheEdgeRule({
  id: 'cache-1',
  account_id: 'account-a',
  app_id: 'app-1',
  kind: 'cache',
  match_host: '*',
  match_path: '/products/*',
  match_methods: ['GET', 'HEAD'],
  match_headers: {},
  priority: 10,
  enabled: true,
  validate_mode: 'block',
  action: {
    max_age_seconds: 60,
    stale_while_revalidate_seconds: 0,
    stale_if_error_seconds: 300,
    methods: ['GET', 'HEAD'],
  },
  created_at: '2026-10-10T00:00:00Z',
  updated_at: '2026-10-10T00:00:00Z',
});
const routeRule: EdgeRule = {
  ...cacheRule,
  id: 'route-1',
  kind: 'route',
  priority: 20,
  action: { target_app_slug: 'api' },
};

beforeEach(() => {
  state.capability = 'available';
  state.accountId = 'account-a';
  state.rules = [cacheRule, routeRule];
  state.update.mockReset().mockResolvedValue({});
  state.remove.mockReset().mockResolvedValue({});
  state.confirm.mockReset().mockResolvedValue(true);
  state.toast.mockReset();
  state.runCheck.mockReset();
  state.resetCheck.mockReset();
  state.check.mockReset().mockReturnValue({ mutate: state.runCheck, reset: state.resetCheck });
});

it('keeps cache rule writes disabled during a capability outage without blocking route rules', () => {
  state.capability = 'runtime-unavailable';
  render(<EdgeRulesBody slug="api" />);
  expect(screen.getByRole('switch', { name: 'Pause rule 10' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Delete rule cache-1' })).toBeDisabled();
  expect(screen.getByText('Unavailable on this installation')).toBeInTheDocument();
  expect(screen.getByRole('switch', { name: 'Pause rule 20' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Delete rule route-1' })).toBeEnabled();
});

it('cancels a confirmed cache deletion if availability changes while confirmation is pending', async () => {
  let decide!: (value: boolean) => void;
  state.confirm.mockReturnValue(
    new Promise<boolean>((resolve) => {
      decide = resolve;
    })
  );
  const view = render(<EdgeRulesBody slug="api" />);
  await userEvent.click(screen.getByRole('button', { name: 'Delete rule cache-1' }));
  await waitFor(() => expect(state.confirm).toHaveBeenCalledTimes(1));
  state.capability = 'registry-error';
  view.rerender(<EdgeRulesBody slug="api" />);
  await act(async () => decide(true));
  expect(state.remove).not.toHaveBeenCalled();
});

it('summarises the kind-wrapped action apid returns (faas edgerules/rules.go:46)', () => {
  state.rules = [
    {
      ...routeRule,
      action: { kind: 'route', route: { target_app_slug: 'billing' } } as never,
    },
  ];
  render(<EdgeRulesBody slug="api" />);
  expect(screen.getByRole('button', { name: /Sends .* to billing/ })).toBeInTheDocument();
});

it('tests the enabled cache rule and displays the confirmed result for the exact URL', async () => {
  const user = userEvent.setup();
  state.rules = [
    { ...cacheRule, match_host: 'api.example.com', match_path: '/api/pricing' },
    { ...cacheRule, id: 'paused-cache', priority: 25, enabled: false },
    routeRule,
  ];
  const view = render(<EdgeRulesBody slug="api" />);
  await user.click(screen.getByRole('button', { name: 'Test this URL' }));
  expect(screen.getByText(/A cache miss can wake the app/)).toBeInTheDocument();
  expect(state.runCheck).not.toHaveBeenCalled();
  expect(state.check).toHaveBeenCalledWith('api', 'cache-1');

  const input = screen.getByRole('textbox', { name: 'Request URL' });
  expect(input).toHaveValue('https://api.example.com/api/pricing');
  await user.clear(input);
  await user.type(input, 'https://api.example.com/api/pricing?currency=USD&currency=EUR');
  await user.click(screen.getByRole('button', { name: 'Run cache test' }));
  expect(state.runCheck).toHaveBeenCalledExactlyOnceWith({
    host: 'api.example.com',
    path: '/api/pricing?currency=USD&currency=EUR',
    method: 'GET',
  });

  state.check.mockReturnValue({
    mutate: state.runCheck,
    reset: state.resetCheck,
    data: { status: 200, outcome: 'hit', age_seconds: 0 },
  });
  view.rerender(<EdgeRulesBody slug="api" />);
  const result = screen.getByRole('status');
  expect(result).toHaveTextContent('Hit · HTTP 200');
  expect(result).toHaveTextContent('Response age 0 seconds');
});
