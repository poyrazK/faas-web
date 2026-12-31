import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { spyApi } from '@/test/api';

const mocks = vi.hoisted(() => ({
  toast: vi.fn(),
  openMfa: vi.fn(),
  goToExternal: vi.fn(),
  email: 'owner@example.com',
}));
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ user: { email: mocks.email } }) }));
vi.mock('@/components/ui/toast', () => ({ useToast: () => ({ toast: mocks.toast }) }));
vi.mock('@/components/auth/mfa-provider', () => ({ useMfa: () => ({ openMfa: mocks.openMfa }) }));
vi.mock('@/lib/external-navigation', () => ({ goToExternal: mocks.goToExternal }));
vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, search, children }: { to: string; search?: object; children: React.ReactNode }) => (
    <a href={`${to}${search ? `?${new URLSearchParams({ ...search })}` : ''}`}>{children}</a>
  ),
}));
vi.mock('@/lib/api/workspace-apps', () => ({
  useWorkspaceTarget: () => ({ org: 'acme', label: 'Acme', ready: true }),
  useOrgApps: () => ({ data: undefined }),
}));

const { OrgPlan } = await import('./org-plan');

type Init = {
  params?: { path?: Record<string, string> };
  headers?: Record<string, string>;
  body?: Record<string, unknown>;
};
let billing: Record<string, unknown>;
let writes: { method: string; path: string; init: Init }[];
/** Answers to `PATCH /v1/orgs/{slug}/plan`, in order. */
let replies: (() => unknown)[];

const ok = (data: unknown, status = 200) => ({ data, response: new Response(null, { status }) });
const problem = (status: number, code: string, extra: object = {}) => {
  const error = { code, title: code, status, ...extra };
  return {
    error,
    response: new Response(JSON.stringify(error), {
      status,
      headers: { 'content-type': 'application/problem+json' },
    }),
  };
};

beforeEach(() => {
  mocks.toast.mockReset();
  mocks.openMfa.mockReset();
  mocks.goToExternal.mockReset();
  mocks.email = 'owner@example.com';
  billing = { plan: 'pro', customer_configured: true, subscription_configured: true };
  writes = [];
  replies = [];
  spyApi('GET').mockImplementation(async (path) => {
    if (path === '/v1/orgs/{slug}/billing/status') return ok(billing);
    if (path === '/v1/orgs/{slug}/members')
      return ok({
        members: [
          { account_id: '1', email: 'owner@example.com', role: 'owner' },
          { account_id: '2', email: 'dev@example.com', role: 'developer' },
          { account_id: '3', email: 'admin@example.com', role: 'admin' },
          { account_id: '4', email: 'billing@example.com', role: 'billing' },
        ],
      });
    throw new Error(`Unexpected GET ${path}`);
  });
  spyApi('PATCH').mockImplementation(async (path, init) => {
    writes.push({ method: 'PATCH', path, init: init as Init });
    const reply = replies.shift();
    if (!reply) throw new Error('Unexpected PATCH');
    return reply();
  });
  spyApi('PUT').mockImplementation(async (path, init) => {
    writes.push({ method: 'PUT', path, init: init as Init });
    return ok((init as Init).body);
  });
});
afterEach(() => vi.restoreAllMocks());

function mount() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <OrgPlan org="acme" label="Acme" />
    </QueryClientProvider>
  );
}

const switchButtons = () => screen.queryAllByRole('button', { name: /^Switch to/ });

async function switchTo(plan: string, action = 'Confirm switch') {
  const user = userEvent.setup();
  mount();
  await user.click(await screen.findByRole('button', { name: `Switch to ${plan}` }));
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: action }));
  return user;
}

const plans = () => writes.filter((write) => write.method === 'PATCH');

describe('who can change the plan', () => {
  it('shows the owner every plan with the members it holds', async () => {
    mount();
    expect(await screen.findByText('Acme is on the Pro plan.')).toBeInTheDocument();
    await waitFor(() => expect(switchButtons()).toHaveLength(3));
    expect(screen.queryByRole('button', { name: 'Switch to Pro' })).toBeNull();
    for (const members of ['The owner only, no other members', 'Up to 10', 'Up to 50', 'Up to 200'])
      expect(screen.getByText(new RegExp(members))).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Billing portal' })).toBeInTheDocument();
  });

  it.each(['dev@example.com', 'admin@example.com', 'billing@example.com'])(
    'tells %s who can change it, without buttons',
    async (email) => {
      mocks.email = email;
      mount();
      expect(await screen.findByText('Acme is on the Pro plan.')).toBeInTheDocument();
      expect(await screen.findByText('owner@example.com')).toBeInTheDocument();
      expect(switchButtons()).toHaveLength(0);
      expect(screen.queryByRole('button', { name: 'Billing portal' })).toBeNull();
    }
  );

  it('offers no change when the members cannot be read', async () => {
    spyApi('GET').mockImplementation(async (path) =>
      path === '/v1/orgs/{slug}/billing/status' ? ok(billing) : problem(403, 'org_role_forbidden')
    );
    mount();
    expect(await screen.findByText('Only its owner can change it.')).toBeInTheDocument();
    expect(switchButtons()).toHaveLength(0);
  });
});

describe('buying a first plan', () => {
  beforeEach(() => {
    billing = { plan: 'free', customer_configured: false, subscription_configured: false };
  });

  it("sends the owner to the organization's checkout", async () => {
    replies = [
      () => problem(402, 'payment_required', { checkout_url: 'https://checkout.example/acme' }),
    ];
    const user = userEvent.setup();
    mount();
    await user.click(await screen.findByRole('button', { name: 'Switch to Pro' }));
    const dialog = screen.getByRole('dialog', { name: 'Upgrade Acme to Pro' });
    expect(dialog).toHaveTextContent('up to 50 members');
    expect(dialog).toHaveTextContent('Invoices go to your email');
    // A salesperson code is for a personal purchase only.
    expect(screen.queryByLabelText(/Salesperson code/)).toBeNull();
    await user.click(within(dialog).getByRole('button', { name: 'Continue to payment' }));
    await waitFor(() =>
      expect(mocks.goToExternal).toHaveBeenCalledWith('https://checkout.example/acme')
    );
    expect(writes).toEqual([
      {
        method: 'PATCH',
        path: '/v1/orgs/{slug}/plan',
        init: {
          params: { path: { slug: 'acme' } },
          headers: { 'Idempotency-Key': expect.any(String) },
          body: { plan: 'pro' },
        },
      },
    ]);
    expect(mocks.toast).not.toHaveBeenCalled();
  });

  it('offers no billing portal before there is a customer', async () => {
    mount();
    await waitFor(() => expect(switchButtons()).toHaveLength(3));
    expect(screen.queryByRole('button', { name: 'Billing portal' })).toBeNull();
  });

  it("asks for a billing email when the owner's already pays for something else", async () => {
    replies = [
      () => problem(409, 'billing_email_in_use'),
      () => problem(402, 'payment_required', { checkout_url: 'https://checkout.example/acme' }),
    ];
    const user = await switchTo('Hobby', 'Continue to payment');
    const form = await screen.findByRole('form', { name: 'Billing email for Acme' });
    const save = within(form).getByRole('button', { name: 'Save and continue to Hobby' });
    await user.type(within(form).getByLabelText('Billing email'), 'nope');
    await user.click(save);
    expect(within(form).getByText(/Enter one email address/)).toBeInTheDocument();
    expect(writes).toHaveLength(1);
    await user.clear(within(form).getByLabelText('Billing email'));
    await user.type(within(form).getByLabelText('Billing email'), 'billing@acme.example');
    await user.click(save);
    await waitFor(() =>
      expect(mocks.goToExternal).toHaveBeenCalledWith('https://checkout.example/acme')
    );
    expect(writes.map((write) => [write.method, write.path, write.init.body])).toEqual([
      ['PATCH', '/v1/orgs/{slug}/plan', { plan: 'hobby' }],
      ['PUT', '/v1/orgs/{slug}/billing/email', { billing_email: 'billing@acme.example' }],
      ['PATCH', '/v1/orgs/{slug}/plan', { plan: 'hobby' }],
    ]);
  });
});

describe('changing a paid plan', () => {
  it('verifies once and repeats the same write', async () => {
    replies = [
      () => problem(403, 'step_up_required'),
      () => {
        billing = { ...billing, plan: 'scale' };
        return ok({ org_id: 'o', plan: 'scale' });
      },
    ];
    mocks.openMfa.mockImplementationOnce((_mode, opts) => opts.onVerified('authenticator'));
    await switchTo('Scale');
    expect(await screen.findByText('Acme is on the Scale plan.')).toBeInTheDocument();
    expect(mocks.openMfa).toHaveBeenCalledTimes(1);
    expect(plans()).toHaveLength(2);
    expect(plans()[1].init.headers).toEqual(plans()[0].init.headers);
    expect(mocks.toast).toHaveBeenCalledWith({ kind: 'success', title: 'Now on the Scale plan' });
  });

  it('changes nothing when the verification is dismissed', async () => {
    replies = [() => problem(403, 'step_up_required')];
    mocks.openMfa.mockImplementationOnce((_mode, opts) => opts.onDismissed());
    await switchTo('Scale');
    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(
        expect.objectContaining({ kind: 'error', title: 'Could not change plan' })
      )
    );
    expect(plans()).toHaveLength(1);
  });

  it('shows a downgrade that waits for the period to end, and undoes it', async () => {
    const at = '2027-01-31T00:00:00Z';
    replies = [
      () => {
        billing = { ...billing, scheduled_plan: 'hobby', scheduled_plan_at: at };
        return ok({ org_id: 'o', plan: 'pro', requested_plan: 'hobby', effective_at: at }, 202);
      },
      () => {
        billing = { plan: 'pro', customer_configured: true, subscription_configured: true };
        return ok({ org_id: 'o', plan: 'pro' });
      },
    ];
    const user = await switchTo('Hobby');
    const note = await screen.findByRole('status', { name: 'Scheduled plan change' });
    expect(note).toHaveTextContent(
      `The Pro plan changes to Hobby on ${new Date(at).toLocaleDateString()}.`
    );
    // One note, not a second one saying the provider has yet to answer.
    expect(screen.queryByRole('status', { name: 'Plan change pending' })).toBeNull();
    await user.click(within(note).getByRole('button', { name: 'Keep Pro' }));
    await waitFor(() =>
      expect(screen.queryByRole('status', { name: 'Scheduled plan change' })).toBeNull()
    );
    expect(plans()[1].init.body).toEqual({ plan: 'pro' });
    expect(mocks.toast).toHaveBeenLastCalledWith({ kind: 'success', title: 'Staying on Pro' });
  });

  it('holds the other plans while the subscription is ending', async () => {
    billing = { ...billing, subscription_ends_at: '2027-01-31T00:00:00Z' };
    mount();
    const note = await screen.findByRole('status', { name: 'Scheduled plan change' });
    expect(note).toHaveTextContent('changes to Free');
    expect(note).toHaveTextContent('Keep Pro first');
    for (const button of switchButtons()) expect(button).toBeDisabled();
  });

  it('offers to keep a subscription the server says is ending', async () => {
    replies = [
      () => problem(409, 'billing_subscription_ending'),
      () => ok({ org_id: 'o', plan: 'pro' }),
    ];
    const user = await switchTo('Scale');
    const note = await screen.findByRole('alert', { name: 'Scheduled plan change' });
    expect(note).toHaveTextContent('set to end instead of renewing');
    await user.click(within(note).getByRole('button', { name: 'Keep Pro' }));
    await waitFor(() =>
      expect(screen.queryByRole('alert', { name: 'Scheduled plan change' })).toBeNull()
    );
    expect(plans()[1].init.body).toEqual({ plan: 'pro' });
  });

  it('says how many members have to leave before a smaller plan fits', async () => {
    replies = [() => problem(409, 'conflict', { limit: 10, observed: 12 })];
    await switchTo('Hobby');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(
      'Hobby holds 10 members and Acme has 12. Remove 2, then switch.'
    );
    expect(within(alert).getByRole('link', { name: 'Open members' })).toHaveAttribute(
      'href',
      '/dashboard/settings?section=members&org=acme'
    );
  });

  it('says when invitations are what does not fit', async () => {
    replies = [() => problem(409, 'conflict', { limit: 10, observed: 4 })];
    await switchTo('Hobby');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Acme has more pending invitations than Hobby holds.'
    );
  });

  it('keeps the API’s own words for any other conflict', async () => {
    replies = [() => problem(409, 'conflict', { detail: 'the subscription has already ended' })];
    await switchTo('Hobby');
    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(
        expect.objectContaining({
          kind: 'error',
          error: expect.objectContaining({ message: 'the subscription has already ended' }),
        })
      )
    );
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
