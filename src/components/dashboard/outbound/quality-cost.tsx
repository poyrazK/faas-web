import type { components } from '@/lib/api/schema';

type Projection = components['schemas']['AITaskQualityProjection'];
type Comparison = components['schemas']['AITaskQualityReview'];
const money = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 6,
});
const price = (v: number | null) => (v === null ? 'Unknown' : money.format(v / 100000));
const points = (v: number | null) => (v === null ? 'Unknown' : v.toFixed(2) + ' pp');
const decision = {
  keep_control: 'Keep control',
  suggest_candidate: 'Suggest candidate',
  inconclusive: 'Inconclusive',
};

function breakEven(q: Projection) {
  switch (q.break_even_status) {
    case 'free_control':
      return 'Control spend is zero. A lower cost per pass is impossible.';
    case 'above_completions':
      return q.passes_to_beat_control === null
        ? 'Beating control at this spend would require more passes than completed tasks.'
        : 'Beating control requires ' +
            q.passes_to_beat_control +
            ' passes (' +
            q.additional_passes +
            ' more), above the current number of completions.';
    case 'already_cheaper':
      return 'The candidate already costs less per pass at this spend.';
    case 'more_passes':
      return (
        'At this spend, the candidate needs ' +
        q.passes_to_beat_control +
        ' passes to beat control (' +
        q.additional_passes +
        ' more).'
      );
    default:
      return 'Break-even requires known spend and at least one quality pass in each group.';
  }
}

export function QualityProjection({ data: q }: { data: Projection }) {
  return (
    <div className="space-y-2 text-sm">
      <div className="overflow-x-auto">
        <table aria-label="Cost per quality pass" className="w-full text-left text-sm tabular-nums">
          <thead>
            <tr>
              <th scope="col" className="py-2 pr-3 font-medium">
                Group
              </th>
              <th scope="col" className="pr-3 font-medium">
                Passed / assigned
              </th>
              <th scope="col" className="text-right font-medium">
                AI cost / pass
              </th>
            </tr>
          </thead>
          <tbody>
            {(['control', 'candidate'] as const).map((side) => {
              const arm = q[side];
              return (
                <tr className="border-t" key={side}>
                  <th scope="row" className="py-1.5 pr-3 font-normal">
                    {side === 'control' ? 'Control' : 'Candidate'}
                  </th>
                  <td className="pr-3">
                    {arm.passed} / {arm.tasks}
                    {arm.pass_percent !== null && ' (' + arm.pass_percent.toFixed(2) + '%)'}
                  </td>
                  <td className="text-right">{price(arm.millicents_per_pass)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p>{breakEven(q)}</p>
    </div>
  );
}

export function QualityCost({
  data: q,
  live,
  margin,
  labels,
}: {
  data: Comparison;
  live: string;
  margin?: number;
  labels: Record<string, string>;
}) {
  const reasons: Record<string, string> = {
    ...labels,
    pass_margin_unset: 'No pass-rate tolerance was set before enrollment',
    no_quality_passes: 'At least one group has no quality passes',
    insufficient_passes: 'The comparison needs 10 quality passes per group',
    missing_outcomes: 'Some assigned tasks have no verdict',
    pass_loss_not_ruled_out:
      'The confidence interval allows a larger pass-rate drop than permitted',
    pass_savings_not_established: 'Savings per quality pass are unproven',
  };
  return (
    <section
      className="space-y-3 rounded-lg border p-4 text-sm"
      aria-label="Quality cost comparison"
    >
      <div>
        <h3 className="font-medium">Cost per quality pass · Observation only</h3>
        <p className="text-muted-foreground">
          AI spend includes failed attempts. Only completed tasks that pass the app’s quality check
          count as successes.
        </p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <div>
          <p className="text-muted-foreground">Live rule · Per completion</p>
          <p className="font-medium">
            {live === 'suggest_candidate' ? 'Suggest candidate' : 'Keep control'}
          </p>
        </div>
        <div>
          <p className="text-muted-foreground">Proposed rule · Per pass</p>
          <p className="font-medium">{decision[q.action]}</p>
        </div>
      </div>
      {q.disagrees && (
        <p className="font-medium">
          Recommendations differ. Only the live rule controls promotion.
        </p>
      )}
      <QualityProjection data={q} />
      <div className="space-y-1 tabular-nums">
        <p>
          Pass-rate change · {points(q.pass_gap_pp)}
          {q.pass_gap_lower_95_pp !== null && (
            <>
              {' '}
              (95% interval {points(q.pass_gap_lower_95_pp)} to {points(q.pass_gap_upper_95_pp)})
            </>
          )}
        </p>
        {margin !== undefined && <p>Maximum allowed drop · {margin} percentage points</p>}
        <p>
          Savings per pass · {price(q.savings_millicents_per_pass)}
          {q.lower_95_millicents !== null && (
            <>
              {' '}
              (95% interval {price(q.lower_95_millicents)} to {price(q.upper_95_millicents)})
            </>
          )}
        </p>
      </div>
      {q.reasons.length > 0 && (
        <p className="text-muted-foreground">
          {q.reasons.map((x) => reasons[x] ?? x.replaceAll('_', ' ')).join(' · ')}
        </p>
      )}
    </section>
  );
}
