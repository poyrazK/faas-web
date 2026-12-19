import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import type { FixRetentionDays, FixRetentionSource, Scope } from '@/lib/api/product-analytics';

export type FixRetentionLocation = Pick<
  FixRetentionSource,
  'review' | 'recovery' | 'activation'
> & {
  scope: Scope;
};

export function ValidationRetentionLink({
  location,
  segment,
  label,
  savedDays,
}: {
  location: FixRetentionLocation;
  segment: number;
  label: string;
  savedDays?: FixRetentionDays;
}) {
  const { scope, review, recovery, activation } = location;
  const text = savedDays ? `Open saved ${savedDays}-day comparison` : 'Compare in Retention';
  return (
    <Button asChild size="sm" variant="link" className="mt-1 flex h-auto px-0 py-1">
      <Link
        to="/dashboard/projects/$projectSlug"
        params={{ projectSlug: scope.slug }}
        search={{
          tab: 'analytics',
          analyticsView: 'retention',
          retentionFix: { review, recovery, activation, segment, savedDays },
          env: scope.environment === 'production' ? undefined : scope.environment,
          analyticsOrg: scope.organization,
          analyticsAccount: scope.organization ? undefined : scope.accountId,
        }}
        aria-label={`${text} for ${label}`}
      >
        {text}
      </Link>
    </Button>
  );
}
