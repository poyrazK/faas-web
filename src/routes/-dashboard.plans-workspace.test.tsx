import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const workspace = vi.hoisted(() => ({
  org: null as string | null,
  label: 'Personal',
  ready: true,
}));
vi.mock('@/components/dashboard/app-capacity', () => ({ AppCapacity: () => null }));
vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (options: unknown) => options,
  Link: ({ to, search, children }: { to: string; search?: object; children: React.ReactNode }) => (
    <a href={`${to}${search ? `?${new URLSearchParams({ ...search })}` : ''}`}>{children}</a>
  ),
}));
vi.mock('@/lib/api/workspace-apps', () => ({ useWorkspaceTarget: () => workspace }));
// Who may change it, and how, is in org-plan.test.tsx.
vi.mock('@/components/dashboard/org-plan', () => ({
  OrgPlan: ({ org, label }: { org: string; label: string }) => (
    <p>
      org plan for {label} ({org})
    </p>
  ),
}));
vi.mock('@/components/dashboard/spend-cap', () => ({ SpendCap: () => <p>workspace spend cap</p> }));
vi.mock('@/lib/auth', () => ({
  useAuth: () => ({ account: { plan: 'hobby' }, refreshAccount: vi.fn() }),
}));
vi.mock('@/components/ui/toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/components/ui/confirm', () => ({ useConfirm: () => vi.fn() }));
vi.mock('@/components/auth/mfa-provider', () => ({ useMfa: () => ({ openMfa: vi.fn() }) }));
vi.mock('@/lib/api/queries', () => ({
  useChangePlan: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useBillingPortal: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useCancelBilling: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useRetryBilling: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock('@/lib/api/billing-identity', () => ({
  useBillingStatus: () => ({ data: undefined, isError: false }),
}));

const { Route } = await import('./dashboard.plans');
const PlansPage = (Route as unknown as { component: React.ComponentType }).component;

afterEach(() => {
  workspace.org = null;
  workspace.label = 'Personal';
});

describe('Plans in a company workspace', () => {
  it("shows the organization's plan and none of the personal one", () => {
    workspace.org = 'acme';
    workspace.label = 'Acme';
    render(<PlansPage />);
    expect(screen.getByText('org plan for Acme (acme)')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View pricing' })).toBeInTheDocument();
    expect(screen.queryByText(/Buying for a team\?/)).toBeNull();
    expect(screen.queryByRole('button', { name: /^Switch to/ })).toBeNull();
    // The cap follows the workspace (ADR-20261030093512); see spend-cap.test.tsx.
    expect(screen.getByText('workspace spend cap')).toBeInTheDocument();
  });
  it('keeps the personal plans in the personal workspace', () => {
    render(<PlansPage />);
    expect(screen.queryByText(/org plan for/)).toBeNull();
    expect(screen.getAllByRole('button', { name: /^Switch to/ }).length).toBeGreaterThan(0);
    // Seats belong to an organization's plan, so a team must not buy this one.
    expect(screen.getByText(/Buying for a team\?/)).toHaveTextContent(
      "your personal account, which can't have other members"
    );
    expect(screen.getByRole('link', { name: 'Create an organization' })).toHaveAttribute(
      'href',
      '/dashboard/settings?section=organization'
    );
  });
});
