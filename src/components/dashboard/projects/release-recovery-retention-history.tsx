import { useMemo, useState } from 'react';
import { Select } from '@/components/ui/field';
import type {
  FixRetentionDays,
  FixRetentionSnapshot,
  ReleaseRecoveryValidation,
} from '@/lib/api/product-analytics';
import { shortId } from './environment-words';
import { ValidationRetentionLink, type FixRetentionLocation } from './fix-retention-link';
import { FixRetentionTarget } from './fix-retention-target';
import { funnelSegmentLabel } from './funnel-period-segments';

export type FixRetentionValidation = {
  activation_id: string;
  validation: ReleaseRecoveryValidation;
};

type FixRetentionRow = {
  activation: string;
  release?: string;
  segmentIndex: number;
  snapshot: FixRetentionSnapshot;
};

type FixRetentionGroup = {
  key: string;
  segmentKey: string;
  segmentLabel: string;
  followUpDays: FixRetentionDays;
  entryDays: number;
  rows: FixRetentionRow[];
};

const dayMs = 24 * 60 * 60 * 1000;
const number = new Intl.NumberFormat();
const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 2 });
const points = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 2,
  signDisplay: 'exceptZero',
});
const date = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});

function entryDays(window: FixRetentionSnapshot['before']) {
  return (Date.parse(window.until) - Date.parse(window.from)) / dayMs;
}

function dayLabel(days: number) {
  return days === 1 ? '1 day' : `${days} days`;
}

function retentionGroups(fixes: FixRetentionValidation[]) {
  const groups = new Map<string, FixRetentionGroup>();
  for (const { activation_id, validation } of fixes) {
    for (const [index, captures] of Object.entries(validation.retention_snapshots ?? {})) {
      const segmentIndex = Number(index);
      for (const snapshot of Object.values(captures)) {
        const days = entryDays(snapshot.after);
        if (
          !snapshot.full_pre_fix_baseline ||
          snapshot.before_crosses_fix ||
          !Number.isInteger(days) ||
          days <= 0 ||
          entryDays(snapshot.before) !== days
        )
          continue;

        const segment = snapshot.segment;
        const excluded =
          segment.kind === 'other' ? [...new Set(segment.exclude_values)].sort() : [];
        // Segment indices can move with the ranking on each fix. Use the saved filter to match them.
        const segmentKey = JSON.stringify([
          segment.property,
          segment.kind,
          segment.value,
          excluded,
        ]);
        const key = JSON.stringify([segmentKey, snapshot.follow_up_days, days]);
        let group = groups.get(key);
        if (!group) {
          const exclusionLabel = excluded.length
            ? ` (excludes ${excluded.map((value) => value || 'Empty string').join(', ')})`
            : '';
          group = {
            key,
            segmentKey,
            segmentLabel: `${segment.property} · ${funnelSegmentLabel(segment)}${exclusionLabel}`,
            followUpDays: snapshot.follow_up_days,
            entryDays: days,
            rows: [],
          };
          groups.set(key, group);
        }
        group.rows.push({
          activation: activation_id,
          release: snapshot.release_id ?? validation.release_id,
          segmentIndex,
          snapshot,
        });
      }
    }
  }
  const activationTime = (row: FixRetentionRow) => Date.parse(row.snapshot.after.from);
  return [...groups.values()]
    .map((group) => ({
      ...group,
      rows: group.rows.sort((a, b) => activationTime(b) - activationTime(a)),
    }))
    .sort((a, b) => activationTime(b.rows[0]) - activationTime(a.rows[0]));
}

function preferredGroup(groups: FixRetentionGroup[]): FixRetentionGroup | undefined {
  return groups.find((group) => group.rows.length > 1) ?? groups[0];
}

export function RecoveryRetentionHistory({
  fixes,
  currentActivation,
  ...location
}: Omit<FixRetentionLocation, 'activation'> & {
  fixes: FixRetentionValidation[];
  currentActivation?: string;
}) {
  const groups = useMemo(() => retentionGroups(fixes), [fixes]);
  const [selection, setSelection] = useState<string>();
  const selected = groups.find((group) => group.key === selection) ?? preferredGroup(groups);

  return (
    <section
      aria-label="Compare retention across fixes"
      className="grid min-w-0 gap-3 rounded-lg border border-border p-3"
    >
      <h6 className="text-sm font-semibold">Compare retention across fixes</h6>
      {selected ? (
        <RetentionHistoryComparison
          groups={groups}
          selected={selected}
          onSelect={(group) => setSelection(group.key)}
          currentActivation={currentActivation}
          location={location}
        />
      ) : (
        <p className="text-sm text-muted-foreground">
          Save fully pre-fix retention comparisons for two fixes with the same settings to compare
          them here.
        </p>
      )}
    </section>
  );
}

function RetentionHistoryComparison({
  groups,
  selected,
  onSelect,
  location,
  currentActivation,
}: {
  groups: FixRetentionGroup[];
  selected: FixRetentionGroup;
  onSelect: (group: FixRetentionGroup) => void;
  location: Omit<FixRetentionLocation, 'activation'>;
  currentActivation?: string;
}) {
  const segments = [
    ...new Map(groups.map(({ segmentKey, segmentLabel }) => [segmentKey, segmentLabel])),
  ].sort(([, a], [, b]) => a.localeCompare(b));
  const segmentGroups = groups.filter((group) => group.segmentKey === selected.segmentKey);
  const durations = [...new Set(segmentGroups.map((group) => group.followUpDays))].sort(
    (a, b) => a - b
  );
  const windows = segmentGroups
    .filter((group) => group.followUpDays === selected.followUpDays)
    .sort((a, b) => a.entryDays - b.entryDays);

  const selectSegment = (segmentKey: string) => {
    const matches = groups.filter((group) => group.segmentKey === segmentKey);
    const sameDuration = matches.filter((group) => group.followUpDays === selected.followUpDays);
    const next =
      sameDuration.find((group) => group.entryDays === selected.entryDays) ??
      preferredGroup(sameDuration) ??
      preferredGroup(matches);
    if (next) onSelect(next);
  };
  const selectDuration = (days: number) => {
    const matches = segmentGroups.filter((group) => group.followUpDays === days);
    const next =
      matches.find((group) => group.entryDays === selected.entryDays) ?? preferredGroup(matches);
    if (next) onSelect(next);
  };

  return (
    <>
      <div className="grid min-w-0 items-end gap-2 sm:grid-cols-3">
        <label className="grid min-w-0 gap-1 text-sm font-medium">
          Segment
          <Select
            value={selected.segmentKey}
            onChange={(event) => selectSegment(event.target.value)}
          >
            {segments.map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </Select>
        </label>
        <label className="grid min-w-0 gap-1 text-sm font-medium">
          Follow-up duration
          <Select
            value={selected.followUpDays}
            onChange={(event) => selectDuration(Number(event.target.value))}
          >
            {durations.map((days) => (
              <option key={days} value={days}>
                {dayLabel(days)}
              </option>
            ))}
          </Select>
        </label>
        {windows.length > 1 ? (
          <label className="grid min-w-0 gap-1 text-sm font-medium">
            Entry window per period
            <Select
              value={selected.key}
              onChange={(event) => {
                const next = windows.find((group) => group.key === event.target.value);
                if (next) onSelect(next);
              }}
            >
              {windows.map((group) => (
                <option key={group.key} value={group.key}>
                  {dayLabel(group.entryDays)}
                </option>
              ))}
            </Select>
          </label>
        ) : (
          <p className="py-2 text-sm text-muted-foreground">
            {dayLabel(selected.entryDays)} per entry window
          </p>
        )}
      </div>
      {selected.rows.length === 1 && (
        <p role="status" className="text-sm text-muted-foreground">
          One fix has a saved comparison with these settings. Save a matching comparison for another
          fix to see it here.
        </p>
      )}
      <div className="overflow-x-auto rounded-md border border-border">
        <table
          aria-label="Saved retention by fix"
          className="w-full text-left text-sm tabular-nums"
        >
          <thead className="bg-muted/40">
            <tr>
              <th scope="col" className="px-3 py-2">
                Fix
              </th>
              <th scope="col" className="whitespace-nowrap px-3 py-2">
                Before fix
              </th>
              <th scope="col" className="whitespace-nowrap px-3 py-2">
                After fix
              </th>
              <th scope="col" className="whitespace-nowrap px-3 py-2">
                Return rate change
              </th>
              <th scope="col" className="whitespace-nowrap px-3 py-2">
                Retention target
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {selected.rows.map(({ activation, release, segmentIndex, snapshot }) => {
              const id = release ?? activation;
              return (
                <tr key={activation} className="align-top">
                  <th scope="row" className="whitespace-nowrap px-3 py-2 font-medium">
                    {release ? 'Release' : 'Activation'} <code title={id}>{shortId(id)}</code>
                    {activation === currentActivation && (
                      <span className="ml-2 text-xs text-muted-foreground">Current fix</span>
                    )}
                    <time
                      className="block text-xs font-normal text-muted-foreground"
                      dateTime={snapshot.after.from}
                    >
                      {date.format(new Date(snapshot.after.from))} UTC
                    </time>
                    <ValidationRetentionLink
                      location={{ ...location, activation }}
                      segment={segmentIndex}
                      label={`${release ? 'release' : 'activation'} ${shortId(id)}`}
                      savedDays={snapshot.follow_up_days}
                    />
                  </th>
                  {[snapshot.before, snapshot.after].map(({ rate, eligible }, index) => (
                    <td key={index} className="whitespace-nowrap px-3 py-2">
                      <span className="block font-medium">
                        {rate === undefined ? '—' : percent.format(rate)}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {number.format(eligible)} eligible accounts
                      </span>
                    </td>
                  ))}
                  <td className="whitespace-nowrap px-3 py-2">
                    {snapshot.gap_pp === undefined ? '—' : `${points.format(snapshot.gap_pp)} pp`}
                  </td>
                  <td className="px-3 py-2">
                    {snapshot.target ? (
                      <FixRetentionTarget
                        target={snapshot.target}
                        assessment={snapshot.assessment}
                      />
                    ) : (
                      <span className="whitespace-nowrap text-xs text-muted-foreground">
                        No target set
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
