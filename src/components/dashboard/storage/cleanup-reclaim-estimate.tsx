import type { LifecyclePreview } from '@/lib/api/object-storage';
import { formatUsageBytes } from '@/lib/usage-format';

const columns = [
  {
    key: 'storedBytes',
    label: 'Stored bytes eligible for permanent deletion',
    heading: 'Stored bytes',
  },
  {
    key: 'reservedBytes',
    label: 'Tracked part reservations eligible for release',
    heading: 'Tracked part reservations',
  },
] as const;

type Estimate = Record<(typeof columns)[number]['key'], number>;

export function CleanupReclaimEstimate({ report }: { report: LifecyclePreview }) {
  const versions = report.older_versions ?? [];
  const uploads = report.multipart_uploads ?? [];
  const checkedVersions = report.scanned_versions !== undefined || versions.length > 0;
  const checkedUploads = report.scanned_uploads !== undefined || uploads.length > 0;
  const shownColumns = columns.filter(({ key }) =>
    key === 'storedBytes' ? checkedVersions : checkedUploads
  );
  const retainsData = report.matches.some(
    ({ action }) => action === 'create_delete_marker' || action === 'retain_noncurrent'
  );
  if (!shownColumns.length && !retainsData) return null;

  const totals: Estimate = { storedBytes: 0, reservedBytes: 0 };
  const byRule = new Map<string, Estimate>();
  const add = (ruleId: string | undefined, key: keyof Estimate, bytes: number) => {
    totals[key] += bytes;
    if (!ruleId) return;
    const estimate = byRule.get(ruleId) ?? { storedBytes: 0, reservedBytes: 0 };
    estimate[key] += bytes;
    byRule.set(ruleId, estimate);
  };
  let protectedVersions = 0;
  let unverifiedVersions = 0;
  let busyUploads = 0;
  for (const version of versions) {
    add(version.rule_id, 'storedBytes', version.status === 'eligible' ? version.size_bytes : 0);
    if (version.status === 'protected') protectedVersions++;
    if (version.status === 'unverified') unverifiedVersions++;
  }
  for (const upload of uploads) {
    add(
      upload.rule_id,
      'reservedBytes',
      upload.status === 'eligible' ? upload.reserved_part_bytes : 0
    );
    if (upload.status === 'busy') busyUploads++;
  }
  const blockers = [
    [protectedVersions, 'protected version'],
    [unverifiedVersions, 'unverified version'],
    [busyUploads, 'busy upload'],
  ] as const;

  return (
    <section
      aria-label="Estimated space reclaimed"
      className="flex flex-col gap-2 rounded-lg border p-3 text-sm"
    >
      <h5 className="font-medium">Estimated space reclaimed</h5>
      {shownColumns.length ? (
        <>
          <p className="text-muted-foreground">
            {report.partial
              ? 'Totals cover checked items from this partial preview.'
              : 'Totals cover the items checked in this preview.'}{' '}
            {checkedVersions ? 'Stored-byte estimates cover eligible older versions.' : null}
          </p>
          <dl aria-label="Estimate totals" className="grid gap-2 sm:grid-cols-2">
            {shownColumns.map(({ key, label }) => (
              <div key={key}>
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="font-medium tabular-nums">{formatUsageBytes(totals[key])}</dd>
              </div>
            ))}
          </dl>
        </>
      ) : null}
      {byRule.size ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <caption className="sr-only">Estimate by cleanup rule</caption>
            <thead className="text-muted-foreground">
              <tr>
                <th scope="col" className="p-2">
                  Rule
                </th>
                {shownColumns.map(({ key, heading }) => (
                  <th key={key} scope="col" className="p-2 text-right">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border border-t">
              {[...byRule].map(([rule, estimate]) => (
                <tr key={rule}>
                  <th scope="row" className="break-all p-2 font-normal">
                    {rule}
                  </th>
                  {shownColumns.map(({ key }) => (
                    <td key={key} className="whitespace-nowrap p-2 text-right tabular-nums">
                      {formatUsageBytes(estimate[key])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {blockers.some(([count]) => count > 0) ? (
        <p className="text-muted-foreground">
          Skipped in the estimate ·{' '}
          {blockers
            .filter(([count]) => count > 0)
            .map(([count, label]) => `${count.toLocaleString()} ${label}${count === 1 ? '' : 's'}`)
            .join(' · ')}
        </p>
      ) : null}
      {retainsData ? (
        <p className="text-muted-foreground">
          A current object kept as an older version still takes up space, including when a delete
          marker hides it.
        </p>
      ) : null}
    </section>
  );
}
