import type { EventSeries } from '@/lib/api/product-analytics';

const count = new Intl.NumberFormat();
const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export function liveCohortName(key: string) {
  return key.replace(/[_-]+/g, ' ').replace(/^[a-z]/, (first) => first.toUpperCase());
}

export function TrendCohortCaption({ cohort }: { cohort: NonNullable<EventSeries['cohort']> }) {
  return (
    <p className="text-xs text-muted-foreground">
      {liveCohortName(cohort.key)} · {count.format(cohort.members)} cohort{' '}
      {cohort.members === 1 ? 'account' : 'accounts'}
      {cohort.truncated && ' · Membership limit reached'}
      {' · Refreshed '}
      <time dateTime={cohort.refreshed_at}>{date.format(new Date(cohort.refreshed_at))}</time>
    </p>
  );
}
