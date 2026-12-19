import type {
  ReleaseRetentionAssessment,
  ReleaseRetentionTarget,
} from '@/lib/api/product-analytics';

const accounts = new Intl.NumberFormat();
const points = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
const signedPoints = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 2,
  signDisplay: 'exceptZero',
});
const verdicts = {
  target_met: 'Target met',
  target_missed: 'Target missed',
  insufficient_data: 'Insufficient data',
};

export function FixRetentionTarget({
  target,
  assessment,
  showObserved = false,
}: {
  target: ReleaseRetentionTarget;
  assessment?: ReleaseRetentionAssessment;
  showObserved?: boolean;
}) {
  const observed = assessment?.observed_improvement_pp;
  return (
    <div
      className="my-1 grid max-w-72 gap-1 whitespace-normal text-xs"
      role={assessment ? 'status' : undefined}
    >
      {assessment && <p className="font-medium">{verdicts[assessment.status]}</p>}
      <p className="text-muted-foreground">
        Return rate target of {points.format(target.improvement_bps / 100)} pp improvement with at
        least {accounts.format(target.min_accounts)} eligible accounts per group.
      </p>
      {showObserved && observed !== undefined && (
        <p className="text-muted-foreground">Observed change {signedPoints.format(observed)} pp.</p>
      )}
    </div>
  );
}
