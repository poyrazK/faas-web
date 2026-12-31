import { useState } from 'react';
import { Link, createFileRoute } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/dashboard/primitives';
import { BillingPortalButton } from '@/components/dashboard/billing-portal-button';
import { AppCapacity } from '@/components/dashboard/app-capacity';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { useChangePlan, useCancelBilling, useRetryBilling } from '@/lib/api/queries';
import { useAuth, type Plan } from '@/lib/auth';
import { Panel } from '@/components/dashboard/primitives';
import { useConfirm } from '@/components/ui/confirm';
import { consoleHead } from '@/lib/seo';
import { SpendCap } from '@/components/dashboard/spend-cap';
import { useWorkspaceTarget } from '@/lib/api/workspace-apps';
import { useBillingStatus } from '@/lib/api/billing-identity';
import { OrgPlan } from '@/components/dashboard/org-plan';
import { PlanCards } from '@/components/dashboard/plan-cards';
import { usePlanChange } from '@/components/dashboard/use-plan-change';
import { CheckoutSalespersonCode } from '@/components/dashboard/checkout-salesperson-code';
import { planAnswer, planName, switchTerms } from '@/components/dashboard/plan-words';

export const Route = createFileRoute('/dashboard/plans')({
  component: PlansPage,
  head: () => consoleHead('plans'),
});

/** Subscription controls the billing portal buries: retry a failed charge
 * without leaving the console, or schedule a cancel that keeps the account
 * alive until the period ends.
 *
 * Only an account with a provider subscription has anything to cancel. Free
 * has none (apid answers `billing_already_cancelled`), and with billing
 * disabled every provider operation answers 501, so the panel waits for
 * `GET /v1/billing/status` and renders nothing in either case. If that read
 * fails, the plan decides: a paid plan keeps its controls. */
function BillingControlsPanel() {
  const { toast } = useToast();
  const confirm = useConfirm();
  const { account } = useAuth();
  const status = useBillingStatus();
  const cancel = useCancelBilling();
  const retry = useRetryBilling();

  const hasSubscription = status.data
    ? status.data.enabled && status.data.subscription_configured
    : status.isError && account?.plan !== undefined && account.plan !== 'free';
  if (!hasSubscription) return null;

  return (
    <Panel
      title="Subscription"
      help="Cancelling takes effect at the end of the current period. Nothing stops today."
    >
      <div className="flex flex-wrap items-center gap-3">
        {account?.status === 'past_due' && (
          <Button
            size="sm"
            busy={retry.isPending}
            onClick={() =>
              void retry
                .mutateAsync()
                .then((r) =>
                  toast({
                    kind: r.status === 'failed' ? 'error' : 'success',
                    title: r.status === 'failed' ? 'Charge failed again' : 'Retry submitted',
                    description: r.next_billing_at
                      ? `Next billing ${new Date(r.next_billing_at).toLocaleDateString()}.`
                      : undefined,
                  })
                )
                .catch((err: unknown) =>
                  toast({ kind: 'error', title: 'Could not retry', error: err })
                )
            }
          >
            Retry payment
          </Button>
        )}
        <Button
          size="sm"
          variant="outline"
          busy={cancel.isPending}
          onClick={async () => {
            if (
              !(await confirm({
                title: 'Cancel at period end?',
                description:
                  'The subscription ends when the current period does. Apps keep serving until then; after that the account drops to the free tier limits.',
                confirmLabel: 'Schedule cancellation',
                destructive: true,
              }))
            )
              return;
            void cancel
              .mutateAsync()
              .then((r) =>
                toast({
                  kind: 'success',
                  title: 'Cancellation scheduled',
                  description: r.effective_at
                    ? `Effective ${new Date(r.effective_at).toLocaleDateString()}.`
                    : undefined,
                })
              )
              .catch((err: unknown) =>
                toast({ kind: 'error', title: 'Could not cancel', error: err })
              );
          }}
        >
          Cancel at period end
        </Button>
      </div>
    </Panel>
  );
}

const PLAN_TONE = {
  good: 'var(--status-good)',
  warning: 'var(--status-warning)',
  critical: 'var(--status-critical)',
} as const;

/**
 * A company workspace shows the organization's plan and its own spend cap
 * (`SpendCap` follows the workspace); its owner changes both.
 */
function PlansPage() {
  const { org, label, ready } = useWorkspaceTarget();
  // Until the workspace is bound, a chosen company reads as null: wait.
  if (!ready) return <PageHeader title="Plans" />;
  if (!org) return <PersonalPlans />;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Plans"
        actions={
          <Button asChild size="sm" variant="outline">
            <a href="/docs/plans">View pricing</a>
          </Button>
        }
      />
      <OrgPlan key={org} org={org} label={label} />
      <SpendCap />
    </div>
  );
}

/**
 * Plan selection for the signed-in account, against `PATCH /v1/account/plan`.
 * Switching plans changes a live subscription and can bill immediately, so it
 * goes through a confirmation rather than firing on click.
 */
function PersonalPlans() {
  const { account, refreshAccount } = useAuth();
  const changePlan = useChangePlan();
  const [pending, setPending] = useState<Plan | null>(null);
  const [salespersonCode, setSalespersonCode] = useState('');
  const [salespersonError, setSalespersonError] = useState<string | null>(null);

  const current = account?.plan;
  const isCheckout = current === 'free' && pending !== null && pending !== 'free';
  const { change, busy, notes } = usePlanChange({
    current,
    refresh: refreshAccount,
    write: async (plan, { typed }) => {
      const result = await changePlan.mutateAsync(typed ? { plan, salespersonCode: typed } : plan);
      return {
        pending: result.pending,
        requestedPlan: result.account.requested_plan,
        effectiveAt: result.account.effective_at,
      };
    },
    onRefused: (err, plan) => {
      if (!err.code.startsWith('referral_')) return false;
      setSalespersonError(err.message);
      setPending(plan);
      return true;
    },
  });

  const confirm = () => {
    if (!pending) return;
    const code = isCheckout ? salespersonCode.trim().toUpperCase() : '';
    if (code && !/^[A-Z0-9]{6}$/.test(code)) {
      setSalespersonError('Enter a six-character salesperson code, or leave it blank.');
      return;
    }
    setSalespersonError(null);
    setPending(null);
    void change(pending, code);
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Plans"
        help="Manage payment methods in the billing portal."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="outline">
              <a href="/docs/plans">View pricing</a>
            </Button>
            <BillingPortalButton />
          </div>
        }
      />
      {account && (
        <p
          role="status"
          aria-label="Plan status"
          className="flex max-w-[44rem] items-start gap-2.5 text-lg leading-7 font-semibold tracking-[-0.01em] text-balance"
        >
          <span
            aria-hidden
            className="mt-2.5 inline-block size-2 shrink-0 rounded-full"
            style={{ background: PLAN_TONE[planAnswer(account).tone] }}
          />
          {planAnswer(account).sentence}
        </p>
      )}
      <p className="max-w-[44rem] text-sm leading-relaxed text-muted-foreground">
        Buying for a team? This plan is for your personal account, which can&apos;t have other
        members.{' '}
        <Link
          to="/dashboard/settings"
          search={{ section: 'organization' }}
          className="text-brand underline underline-offset-4"
        >
          Create an organization
        </Link>
        , or switch to one in the workspace menu, and choose its plan there.
      </p>
      <AppCapacity />

      {notes}
      <PlanCards
        current={current}
        disabled={!current || busy}
        currentNote={
          account?.limits && (
            <>
              {account.limits.deployed_apps} apps · {account.limits.ram_mb} MB ·{' '}
              {account.limits.included_gb_hours} GB-h included
            </>
          )
        }
        onSwitch={(plan) => {
          setSalespersonError(null);
          setPending(plan);
        }}
      />

      <SpendCap />

      <Modal
        open={pending !== null}
        onClose={() => setPending(null)}
        title={
          isCheckout
            ? `Upgrade to ${planName(pending)}`
            : `Switch to ${pending ? planName(pending) : ''}?`
        }
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            {isCheckout
              ? 'Your personal plan changes once payment is confirmed.'
              : current && pending && switchTerms(current, pending)}
          </p>
          {isCheckout && (
            <CheckoutSalespersonCode
              accountId={account?.id ?? ''}
              value={salespersonCode}
              error={salespersonError}
              onChange={(value) => {
                setSalespersonCode(value);
                setSalespersonError(null);
              }}
            />
          )}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setPending(null)}>
              Cancel
            </Button>
            <Button size="sm" onClick={confirm}>
              {isCheckout ? 'Continue to payment' : 'Confirm switch'}
            </Button>
          </div>
        </div>
      </Modal>
      <BillingControlsPanel />
    </div>
  );
}
