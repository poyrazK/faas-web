import { useEffect, useRef, useState } from 'react';
import { useAuthenticatorStepUp } from '@/components/auth/use-authenticator-step-up';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api/errors';
import type { Plan } from '@/lib/auth';
import { goToExternal } from '@/lib/external-navigation';
import { planName } from './plan-words';

/** How often, and for how long, the page re-reads the plan while a
 * provider-deferred change is outstanding. No read reports the pending state,
 * so the plan flipping is the only signal. */
const PENDING_POLL_MS = 15_000;
const PENDING_POLL_WINDOW_MS = 3 * 60_000;

export interface PlanChangeResult {
  /** The provider accepted the change but has yet to confirm it (202). */
  pending: boolean;
  requestedPlan?: string;
  effectiveAt?: string;
}

/**
 * Changing a plan, the same for the signed-in account and an organization:
 * one authenticator prompt and one retry, the provider's payment page when a
 * change needs one, and a note while the provider has yet to confirm.
 */
export function usePlanChange({
  current,
  scheduled,
  write,
  refresh,
  onRefused,
}: {
  /** The plan the server last reported. */
  current: Plan | undefined;
  /** The change the server says is waiting for the period to end, if it says. */
  scheduled?: { plan: Plan; at?: string };
  /**
   * Sends the change. `key` stays the same across the step-up retry; `typed`
   * is what the buyer entered with it, such as a salesperson code.
   */
  write: (plan: Plan, options: { key: string; typed: string }) => Promise<PlanChangeResult>;
  /** Reads the plan again. Must keep its identity between renders. */
  refresh: () => Promise<unknown>;
  /** Handles a refusal the caller explains in its own place; true when it did. */
  onRefused?: (err: ApiError, plan: Plan) => boolean;
}) {
  const { toast } = useToast();
  const stepUp = useAuthenticatorStepUp();
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  // A deferred change (202) leaves the old plan in force, so the page
  // remembers what was asked for until the server catches up.
  const [requested, setRequested] = useState<{ plan: Plan; effectiveAt?: string } | null>(null);
  // A subscription that is ending changes no plan until it is kept.
  const [ending, setEnding] = useState(false);
  const settled = requested?.plan === current || requested?.plan === scheduled?.plan;
  const awaiting = requested !== null && !settled;

  // Once the server reports the requested plan the note has done its job.
  if (requested && settled) setRequested(null);
  useEffect(() => {
    if (!awaiting) return;
    const reread = () => void refresh().catch(() => {});
    const timer = window.setInterval(reread, PENDING_POLL_MS);
    const stop = window.setTimeout(() => window.clearInterval(timer), PENDING_POLL_WINDOW_MS);
    window.addEventListener('focus', reread);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(stop);
      window.removeEventListener('focus', reread);
    };
  }, [awaiting, refresh]);

  const fail = (description: string) =>
    toast({ kind: 'error', title: 'Could not change plan', description });

  const send = async (
    plan: Plan,
    options: { key: string; typed: string },
    retried = false
  ): Promise<void> => {
    try {
      const result = await write(plan, options);
      await refresh().catch(() => {});
      setEnding(false);
      if (result.pending) {
        const target = (result.requestedPlan as Plan | undefined) ?? plan;
        const { effectiveAt } = result;
        setRequested({ plan: target, effectiveAt });
        toast({
          kind: 'info',
          title: 'Plan change pending',
          description:
            `You stay on your current plan until the billing provider confirms ${planName(target)}.` +
            (effectiveAt
              ? ` It takes effect on ${new Date(effectiveAt).toLocaleDateString()}.`
              : ''),
        });
      } else {
        // Asking for the plan in force undoes a scheduled change.
        if (plan === current) setRequested(null);
        toast({
          kind: 'success',
          title:
            plan === current ? `Staying on ${planName(plan)}` : `Now on the ${planName(plan)} plan`,
        });
      }
    } catch (err) {
      if (!(err instanceof ApiError)) {
        toast({ kind: 'error', title: 'Could not change plan', error: err });
        return;
      }
      // The session's step-up is older than five minutes: verify, then ask
      // again — once, so a second refusal is reported rather than looped.
      if (err.code === 'step_up_required') {
        // A refusal straight after an accepted code is not the customer's to
        // fix with another code; asking for one would read as a loop.
        if (retried)
          fail(
            'Your code was accepted, but the change could not be confirmed. Try again in a moment.'
          );
        else if (await stepUp('Plan changes need multi-factor authentication.'))
          await send(plan, options, true);
        else
          fail(
            "Confirm it's you with your authenticator code, then retry the change. Plan changes need a recent confirmation."
          );
        return;
      }
      if (onRefused?.(err, plan)) return;
      if (err.code === 'billing_subscription_ending') {
        setEnding(true);
        return;
      }
      // An upgrade that needs payment answers 402 with the provider page
      // that takes it; that is the next step, not a failure.
      if (err.billingUrl) {
        goToExternal(err.billingUrl);
        return;
      }
      // payment_required with no URL: billing has no portal configured and
      // nothing hosted to send the customer to.
      if (err.code === 'payment_required') {
        fail(
          'Billing has no checkout or portal page for this account, so the change cannot be completed here. Contact support to change your plan.'
        );
        return;
      }
      toast({ kind: 'error', title: 'Could not change plan', error: err });
    }
  };

  /** One change at a time; each gets its own idempotency key. */
  const change = async (plan: Plan, typed = '') => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      await send(plan, { key: crypto.randomUUID(), typed });
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  const notes = (
    <>
      {awaiting && requested && (
        <div
          role="status"
          aria-label="Plan change pending"
          className="surface rounded-[1.25rem] bg-card px-4 py-3 text-sm text-muted-foreground"
        >
          A change to the {planName(requested.plan)} plan was requested. You stay on{' '}
          {current ? planName(current) : 'your current plan'} until the billing provider confirms it
          {requested.effectiveAt
            ? `; it takes effect on ${new Date(requested.effectiveAt).toLocaleDateString()}`
            : ''}
          .
        </div>
      )}
      {current && (scheduled || ending) && (
        <div
          role={scheduled ? 'status' : 'alert'}
          aria-label="Scheduled plan change"
          className="flex flex-wrap items-center gap-3 surface rounded-[1.25rem] bg-card px-4 py-3 text-sm text-muted-foreground"
        >
          <p className="min-w-0 flex-1 basis-64">
            {scheduled
              ? `The ${planName(current)} plan changes to ${planName(scheduled.plan)}${
                  scheduled.at
                    ? ` on ${new Date(scheduled.at).toLocaleDateString()}`
                    : ' when the billing period ends'
                }.`
              : `The ${planName(current)} subscription is set to end instead of renewing.`}
            {(!scheduled || scheduled.plan === 'free') &&
              ` Keep ${planName(current)} first if you want a different plan.`}
          </p>
          <Button size="sm" variant="outline" busy={busy} onClick={() => void change(current)}>
            Keep {planName(current)}
          </Button>
        </div>
      )}
    </>
  );

  return { change, busy, notes };
}
