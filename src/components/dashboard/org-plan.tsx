import { useState, type ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { FIELD, FieldError, fieldErrorProps, useFormValidation } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import {
  useChangeOrgPlan,
  useOrgBillingStatus,
  useRefreshOrgPlan,
  useSetOrgBillingEmail,
} from '@/lib/api/org-billing';
import type { ApiError } from '@/lib/api/errors';
import { useOrgMembers } from '@/lib/api/queries';
import { useAuth, type Plan } from '@/lib/auth';
import { PLAN_CATALOG } from '@/lib/plan-catalog';
import { PLAN_AUDIENCE, PLAN_MEMBERS, memoryLabel } from '@/lib/plan-fit';
import { BillingPortalButton } from './billing-portal-button';
import { OrgPlanSummary } from './org-billing';
import { PlanCards } from './plan-cards';
import { planName, switchTerms } from './plan-words';
import { usePlanChange } from './use-plan-change';

const LINK = 'text-brand underline underline-offset-4';

const people = (count: number) => `${count} member${count === 1 ? '' : 's'}`;

/** How many people a plan holds: its price covers all of them (docs/orgs.md). */
function membersIncluded(plan: Plan): string {
  const members = PLAN_MEMBERS[planName(plan)];
  return members === 1 ? 'The owner only, no other members' : `Up to ${people(members)}`;
}

function limitsOf(plan: Plan): string | undefined {
  const limits = PLAN_CATALOG.plans.find((entry) => entry.name === planName(plan));
  return (
    limits &&
    `${limits.deployedApps} app${limits.deployedApps === 1 ? '' : 's'} · ${memoryLabel(limits.ramMb)} each · ${limits.includedGbHours.toLocaleString('en-US')} GB-h included`
  );
}

/**
 * An organization's plan. Its owner changes it here (`PATCH
 * /v1/orgs/{slug}/plan`, OrgActionChangePlan); everyone else reads the plan
 * and who can change it.
 */
export function OrgPlan({ org, label }: { org: string; label: string }) {
  const { user } = useAuth();
  const status = useOrgBillingStatus(org);
  const members = useOrgMembers(org);
  const roster = members.error ? undefined : members.data?.members;
  const isOwner = roster?.find((member) => member.email === user?.email)?.role === 'owner';
  const owner = roster?.find((member) => member.role === 'owner');

  if (!isOwner)
    return (
      <OrgPlanSummary org={org} label={label}>
        {!members.isPending && (
          <p className="text-muted-foreground">
            {owner ? (
              <>
                Only its owner, <span className="break-all">{owner.email}</span>, can change it.
              </>
            ) : (
              'Only its owner can change it.'
            )}
          </p>
        )}
      </OrgPlanSummary>
    );

  return (
    <>
      <OrgPlanSummary
        org={org}
        label={label}
        actions={status.data?.customer_configured && <BillingPortalButton />}
      >
        <p className="text-muted-foreground">
          {status.data?.plan === 'free'
            ? 'Free holds the owner only. Choose a paid plan to add people: one price covers every member.'
            : status.data &&
              `One price covers up to ${people(PLAN_MEMBERS[planName(status.data.plan)])}.`}
        </p>
      </OrgPlanSummary>
      {status.data && <OrgPlanChooser org={org} label={label} status={status.data} />}
    </>
  );
}

function OrgPlanChooser({
  org,
  label,
  status,
}: {
  org: string;
  label: string;
  status: NonNullable<ReturnType<typeof useOrgBillingStatus>['data']>;
}) {
  const current = status.plan;
  const changePlan = useChangeOrgPlan(org);
  const setBillingEmail = useSetOrgBillingEmail(org);
  const refresh = useRefreshOrgPlan(org);
  const [choice, setChoice] = useState<Plan | null>(null);
  const [refusal, setRefusal] = useState<ReactNode>(null);
  // The plan that waits for a billing email of the organization's own.
  const [needsEmail, setNeedsEmail] = useState<Plan | null>(null);

  const { change, busy, notes } = usePlanChange({
    current,
    scheduled: status.subscription_ends_at
      ? { plan: 'free', at: status.subscription_ends_at }
      : status.scheduled_plan && { plan: status.scheduled_plan, at: status.scheduled_plan_at },
    refresh,
    write: async (plan, { key, typed: billingEmail }) => {
      if (billingEmail) await setBillingEmail.mutateAsync(billingEmail);
      const result = await changePlan.mutateAsync({ plan, key });
      setNeedsEmail(null);
      return {
        pending: result.pending,
        requestedPlan: result.change.requested_plan,
        effectiveAt: result.change.effective_at,
      };
    },
    onRefused: (err, plan) => {
      if (err.code === 'billing_email_in_use') {
        setNeedsEmail(plan);
        return true;
      }
      const reason = refusalReason(err, plan, { org, label });
      if (reason) setRefusal(reason);
      return Boolean(reason);
    },
  });

  // Without a subscription a paid plan starts with a checkout, whatever plan
  // the organization is on (faas handlers_ext.go changePlan).
  const isCheckout = choice !== null && choice !== 'free' && !status.subscription_configured;

  const start = (plan: Plan, billingEmail?: string) => {
    setRefusal(null);
    setChoice(null);
    void change(plan, billingEmail);
  };

  return (
    <>
      {notes}
      {refusal && (
        <div
          role="alert"
          className="surface rounded-[1.25rem] bg-card px-4 py-3 text-sm text-foreground"
        >
          {refusal}
        </div>
      )}
      {needsEmail && (
        <BillingEmailForm
          label={label}
          plan={needsEmail}
          busy={busy}
          onSubmit={(email) => start(needsEmail, email)}
        />
      )}
      <PlanCards
        current={current}
        // A subscription that is ending changes no plan until it is kept.
        disabled={busy || Boolean(status.subscription_ends_at)}
        currentNote={limitsOf(current) ?? 'In use now'}
        blurb={(plan) => PLAN_AUDIENCE[planName(plan)]}
        leading={(plan) => [membersIncluded(plan)]}
        onSwitch={(plan) => {
          setRefusal(null);
          setNeedsEmail(null);
          setChoice(plan);
        }}
      />
      <Modal
        open={choice !== null}
        onClose={() => setChoice(null)}
        title={
          choice === null
            ? ''
            : isCheckout
              ? `Upgrade ${label} to ${planName(choice)}`
              : `Switch ${label} to ${planName(choice)}?`
        }
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            {choice &&
              (isCheckout
                ? `${label}'s plan changes once payment is confirmed. The price covers up to ${people(PLAN_MEMBERS[planName(choice)])}. Invoices go to your email unless ${label} has a billing email of its own.`
                : switchTerms(current, choice))}
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setChoice(null)}>
              Cancel
            </Button>
            <Button size="sm" onClick={() => choice && start(choice)}>
              {isCheckout ? 'Continue to payment' : 'Confirm switch'}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}

/**
 * The refusals an owner can act on, in the organization's name. Anything else
 * stays the API's own sentence.
 */
function refusalReason(
  err: ApiError,
  plan: Plan,
  { org, label }: { org: string; label: string }
): ReactNode {
  if (err.code === 'org_role_forbidden') return `Only ${label}'s owner can change its plan.`;
  if (err.code === 'email_verification_required')
    return `Verify your email address before changing ${label}'s plan.`;
  // A 409 with a limit is the seat check (faas ErrOrgPlanTooSmall): members or
  // pending invitations that the smaller plan does not hold.
  const { limit, observed } = err.problem;
  if (err.code === 'conflict' && typeof limit === 'number' && typeof observed === 'number')
    return (
      <>
        {observed > limit
          ? `${planName(plan)} holds ${people(limit)} and ${label} has ${observed}. Remove ${observed - limit}, then switch.`
          : `${label} has more pending invitations than ${planName(plan)} holds. Revoke some, then switch.`}{' '}
        <Link to="/dashboard/settings" search={{ section: 'members', org }} className={LINK}>
          Open members
        </Link>
      </>
    );
  return null;
}

/**
 * The provider keeps one customer per email, so an owner who already pays for
 * a personal plan with this address needs another one for the organization.
 */
function BillingEmailForm({
  label,
  plan,
  busy,
  onSubmit,
}: {
  label: string;
  plan: Plan;
  busy: boolean;
  onSubmit: (email: string) => void;
}) {
  const [email, setEmail] = useState('');
  const validation = useFormValidation<'email'>();
  const error = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ? undefined
    : 'Enter one email address, such as billing@example.com.';
  const shown = validation.submitAttempted ? error : undefined;
  return (
    <form
      noValidate
      aria-label={`Billing email for ${label}`}
      className="flex flex-col gap-3 surface rounded-[1.25rem] bg-card px-4 py-4 text-sm"
      onSubmit={(event) => {
        event.preventDefault();
        if (validation.validate({ email: error }, event.currentTarget)) onSubmit(email.trim());
      }}
    >
      <p role="alert" className="max-w-[44rem] text-foreground">
        The email {label} bills to already pays for another account or organization. Give {label} an
        address of its own to go on. Its invoices go there.
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-64 flex-1 flex-col gap-1.5 sm:max-w-sm">
          <span className="text-xs font-medium">Billing email</span>
          <input
            name="email"
            type="email"
            maxLength={320}
            autoComplete="off"
            value={email}
            disabled={busy}
            onChange={(event) => setEmail(event.target.value)}
            {...fieldErrorProps(shown, 'org-billing-email-error')}
            placeholder="billing@example.com"
            className={FIELD}
          />
        </label>
        <Button type="submit" size="sm" busy={busy}>
          Save and continue to {planName(plan)}
        </Button>
      </div>
      {shown && <FieldError id="org-billing-email-error">{shown}</FieldError>}
    </form>
  );
}
