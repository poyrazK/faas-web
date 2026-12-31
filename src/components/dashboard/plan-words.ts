const PLAN_NAMES: Record<string, string> = {
  free: 'Free',
  hobby: 'Hobby',
  pro: 'Pro',
  scale: 'Scale',
};

export const planName = (id: string) => PLAN_NAMES[id] ?? id;

const ORDER = ['free', 'hobby', 'pro', 'scale'];

/**
 * What switching an existing subscription does (docs/billing.md, Upgrades and
 * Downgrades): an upgrade charges the difference now, a downgrade waits for
 * the end of the period, and Free ends the subscription.
 */
export function switchTerms(current: string, target: string): string {
  const [now, next] = [planName(current), planName(target)];
  if (ORDER.indexOf(target) > ORDER.indexOf(current))
    return `The difference for the rest of this billing period, plus tax, is charged to the card on the subscription. ${next} starts once that charge succeeds.`;
  const fit =
    'The change is refused while apps, databases or stored files are over the lower limits.';
  return target === 'free'
    ? `This ends the subscription when the billing period does. ${now} stays in force until then. ${fit}`
    : `${next} starts when this billing period ends. ${now} stays in force until then. ${fit}`;
}

export interface PlanFacts {
  plan: string;
  status?: string;
  limits?: Partial<{ deployed_apps: number; ram_mb: number; included_gb_hours: number }>;
}

/**
 * The Plans page's opening sentence (docs/console-plain-english.md): which
 * plan the account is on and what it includes, from `GET /v1/account` alone.
 * Prices are not in the API, so none are quoted.
 */
export function planAnswer(account: PlanFacts): {
  tone: 'good' | 'warning' | 'critical';
  sentence: string;
} {
  const name = planName(account.plan);
  if (account.status === 'past_due')
    return {
      tone: 'warning',
      sentence: `You're on the ${name} plan, and the last payment didn't go through. Retry it under Subscription below.`,
    };
  if (account.status === 'suspended')
    return {
      tone: 'critical',
      sentence: `You're on the ${name} plan, and the account is suspended.`,
    };
  const { deployed_apps: apps, ram_mb: ram, included_gb_hours: hours } = account.limits ?? {};
  // A partial read says less rather than printing "undefined apps".
  if (typeof apps !== 'number' || typeof ram !== 'number' || typeof hours !== 'number')
    return { tone: 'good', sentence: `You're on the ${name} plan.` };
  const n = (value: number) => value.toLocaleString('en-US');
  return {
    tone: 'good',
    sentence: `You're on the ${name} plan: up to ${n(apps)} apps with ${n(ram)} MB of memory each, and ${n(hours)} GB-hours of compute included every month.`,
  };
}
