import { useId } from 'react';
import { Timestamp } from '@/components/ui/timestamp';
import type { components } from '@/lib/api/schema';

type Summary = components['schemas']['ProjectReleaseSealedVariableSummary'];
type Activity = components['schemas']['ProjectReleaseSealedVariableActivity'];

const lifecycleLabels = {
  added: 'Added',
  removed: 'Removed',
  added_then_removed: 'Added then removed',
  removed_then_added: 'Removed then added',
} satisfies Record<NonNullable<Activity['lifecycle']>, string>;

function rotationLabel(rotations: number) {
  if (rotations === 1) return 'Rotated once';
  if (rotations === 2) return 'Rotated twice';
  return `Rotated ${rotations} times`;
}

export function ProjectSealedVariableSummary({ summary }: { summary: Summary }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="space-y-2 rounded-md border p-3">
      <h4 id={headingId} className="text-sm font-semibold">
        Sealed variable activity
      </h4>
      {summary.coverage === 'partial' ? (
        <p className="text-xs text-muted-foreground">
          Partial journal coverage
          {summary.recording_started_at ? (
            <>
              {' · Recording started '}
              <Timestamp value={summary.recording_started_at} mode="absolute" />
            </>
          ) : null}
        </p>
      ) : null}
      {summary.items.length > 0 ? (
        <ul className="divide-y text-sm">
          {summary.items.map((item) => (
            <li key={item.key} className="flex flex-wrap items-baseline gap-x-2 py-1">
              <code className="break-all">{item.key}</code>
              {item.lifecycle ? <span>{lifecycleLabels[item.lifecycle]}</span> : null}
              {!item.lifecycle && item.additions > 0 ? (
                <span>
                  {item.additions} {item.additions === 1 ? 'addition' : 'additions'}
                </span>
              ) : null}
              {!item.lifecycle && item.removals > 0 ? (
                <span>
                  {item.removals} {item.removals === 1 ? 'removal' : 'removals'}
                </span>
              ) : null}
              {item.rotations > 0 ? <span>{rotationLabel(item.rotations)}</span> : null}
              <span className="text-xs text-muted-foreground">
                Last {item.latest_operation} ·{' '}
                <Timestamp value={item.latest_recorded_at} mode="absolute" />
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">
          {summary.coverage === 'unavailable'
            ? 'Sealed variable activity is unavailable.'
            : 'No recorded sealed variable activity in this window.'}
        </p>
      )}
      {summary.items.length < summary.key_count ? (
        <p className="text-xs text-muted-foreground">
          Showing {summary.items.length} of {summary.key_count} keys.
        </p>
      ) : null}
    </section>
  );
}
