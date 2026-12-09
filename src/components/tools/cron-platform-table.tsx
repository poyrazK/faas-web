import { Link } from '@tanstack/react-router';
import type { ParsedCron } from '@/lib/cron-explain';
import { cronPlatformRows, type CronFit } from '@/lib/cron-platforms';
import { CronCode } from './cron-code';

const FIT: Record<CronFit, { label: string; tone: string }> = {
  ok: { label: 'Works as written', tone: 'text-status-good' },
  rewritten: { label: 'Write it as', tone: 'text-foreground' },
  limited: { label: 'Works with limits', tone: 'text-status-warning' },
  unsupported: { label: 'Not supported', tone: 'text-status-critical' },
};

/** The expression as each scheduler takes it, with the rule that changed it. */
export function CronPlatformTable({
  cron,
  compact = false,
}: {
  cron: ParsedCron;
  compact?: boolean;
}) {
  return (
    <section aria-labelledby="cron-platforms-title" className="mt-10">
      <h2 id="cron-platforms-title" className="text-xl font-medium tracking-tight">
        Use it on your platform
      </h2>
      {!compact && (
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Schedulers disagree on time zones, day numbering and the shortest interval. This is the
          same schedule written the way each one reads it.
        </p>
      )}
      <ul className="mt-4 divide-y divide-border rounded-xl border border-border">
        {cronPlatformRows(cron).map((row) => (
          <li key={row.platform.id} className="grid gap-3 p-4 md:grid-cols-[13rem_1fr]">
            <div>
              {row.platform.docs.startsWith('/') ? (
                <Link to={row.platform.docs} className="font-medium hover:text-brand">
                  {row.platform.name}
                </Link>
              ) : (
                <a
                  href={row.platform.docs}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium hover:text-brand"
                >
                  {row.platform.name}
                </a>
              )}
              <p className={`mt-1 text-xs ${FIT[row.fit].tone}`}>{FIT[row.fit].label}</p>
            </div>
            <div className="min-w-0 space-y-2">
              {row.code && <CronCode code={row.code} label={`${row.platform.name} schedule`} />}
              {row.notes.map((note) => (
                <p key={note} className="text-sm leading-relaxed text-muted-foreground">
                  {note}
                </p>
              ))}
              {!compact && (
                <p className="text-xs text-muted-foreground">Time zone: {row.platform.timeZone}.</p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
