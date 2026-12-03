import { Timestamp } from '@/components/ui/timestamp';
import type { components } from '@/lib/api/schema';

type FlagDiff = components['schemas']['ReleaseDiffFeatureFlags'];

const flagFieldLabels: Record<string, string> = {
  type: 'Flag type changed',
  enabled: 'Enabled state changed',
  killed: 'Kill switch changed',
  default: 'Default changed',
  targeting: 'Targeting changed',
  rules: 'Rule settings changed',
  variants: 'Variant settings changed',
  edge: 'Edge settings changed',
  allocation: 'Allocation changed',
};

export function ReleaseFeatureFlagChanges({
  flags,
  showVersions = true,
}: {
  flags: FlagDiff;
  showVersions?: boolean;
}) {
  return (
    <div className="space-y-2 text-xs">
      {showVersions && (
        <dl className="grid gap-x-2 gap-y-1 sm:grid-cols-[auto_1fr]">
          {(['baseline', 'target'] as const).map((side) => {
            const { version, captured_at } = flags[side];
            return (
              <div className="contents" key={side}>
                <dt className="capitalize text-muted-foreground">{side}</dt>
                <dd>
                  {version === undefined
                    ? 'Snapshot unavailable'
                    : version === 0
                      ? 'Bundle 0 (empty)'
                      : `Bundle ${version}`}
                  {captured_at && (
                    <>
                      {' '}
                      · <Timestamp value={captured_at} mode="absolute" />
                    </>
                  )}
                </dd>
              </div>
            );
          })}
        </dl>
      )}
      {flags.status === 'unavailable' && <p>Historical flag configuration unavailable.</p>}
      {flags.status === 'complete' &&
        flags.change_count === 0 &&
        !flags.environment_settings_changed && <p>No flag changes.</p>}
      {flags.environment_settings_changed && <p>Environment flag settings changed.</p>}
      {flags.changes.length > 0 && (
        <ul className="space-y-1 border-l border-border pl-3">
          {flags.changes.map(({ key, change, changed_fields, before, after, rollouts }) => {
            const oldDefault = before?.boolean_default;
            const newDefault = after?.boolean_default;
            const booleanDefaultChanged =
              oldDefault !== undefined && newDefault !== undefined && oldDefault !== newDefault;
            return (
              <li key={key} className="flex flex-wrap gap-x-2 [overflow-wrap:anywhere]">
                <span className="font-mono">{key}</span>
                <span className="capitalize">{change}</span>
                {changed_fields
                  ?.filter(
                    (field) =>
                      field !== 'rollout' && (field !== 'default' || !booleanDefaultChanged)
                  )
                  .map((field) => (
                    <span className="text-muted-foreground" key={field}>
                      {flagFieldLabels[field] ?? field.replaceAll('_', ' ')}
                    </span>
                  ))}
                {booleanDefaultChanged && (
                  <span>
                    Default {String(oldDefault)} → {String(newDefault)}
                  </span>
                )}
                {rollouts?.map((rollout) => (
                  <span key={rollout.target_rule}>
                    Rule{' '}
                    {rollout.baseline_rule === rollout.target_rule
                      ? rollout.target_rule
                      : `${rollout.baseline_rule} → ${rollout.target_rule}`}{' '}
                    rollout {rollout.baseline_basis_points / 100}% →{' '}
                    {rollout.target_basis_points / 100}%
                  </span>
                ))}
              </li>
            );
          })}
        </ul>
      )}
      {flags.truncated && (
        <p className="text-muted-foreground">
          Showing {flags.changes.length} of {flags.change_count} flag changes.
        </p>
      )}
    </div>
  );
}
