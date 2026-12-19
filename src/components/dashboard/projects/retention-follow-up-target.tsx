import type { components } from '@/lib/api/schema';

const targetPercent = new Intl.NumberFormat(undefined, {
  style: 'percent',
  maximumFractionDigits: 2,
});

const targetLabels = {
  target_met: 'Target met',
  target_missed: 'Target missed',
  unavailable: 'Target result unavailable',
};

export function FollowUpTarget({
  target,
  verdict,
  showUnset = false,
}: {
  target?: number;
  verdict?: components['schemas']['RetentionFollowUpProgress']['target_verdict'];
  showUnset?: boolean;
}) {
  if (target === undefined) {
    return showUnset ? (
      <span className="block text-xs text-muted-foreground">No return target</span>
    ) : null;
  }
  return (
    <span className="block text-xs text-muted-foreground">
      {verdict && (
        <>
          <strong className="font-medium text-foreground">{targetLabels[verdict]}</strong> ·{' '}
        </>
      )}
      {targetPercent.format(target / 10_000)} return target
    </span>
  );
}
