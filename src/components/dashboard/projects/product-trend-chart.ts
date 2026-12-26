import type { ChartColor, ChartSeries } from '@/components/dashboard/kit/chart';
import type { EventSeries, EventTrendMetric } from '@/lib/api/product-analytics';

const day = 86_400_000;
const shortDate = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});
const breakdownColors: ChartColor[] = ['blue', 'purple', 'green', 'pink', 'orange'];
export const trendMetricLabels = { events: 'Total events', units: 'Unique accounts' };
export const trendValueLabel = (value: string) => value || 'Empty value';
export const trendPercentage = new Intl.NumberFormat(undefined, {
  style: 'percent',
  maximumFractionDigits: 2,
});
const signedCount = new Intl.NumberFormat(undefined, { signDisplay: 'exceptZero' });
const signedPercent = new Intl.NumberFormat(undefined, {
  style: 'percent',
  maximumFractionDigits: 1,
  signDisplay: 'exceptZero',
});
const percentagePoints = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 2,
  signDisplay: 'exceptZero',
});

export function trendRatio(first: number, second: number) {
  return second > 0 ? first / second : null;
}

export function trendChange(current: number | null, previous: number | null, isRatio: boolean) {
  if (current === null || previous === null) return 'Unavailable';
  if (isRatio) return `${percentagePoints.format((current - previous) * 100)} pp`;
  const difference = current - previous;
  return previous > 0
    ? `${signedCount.format(difference)} (${signedPercent.format(difference / previous)})`
    : signedCount.format(difference);
}

const charts: Record<EventTrendMetric, ChartSeries> = {
  events: { events: { label: trendMetricLabels.events, color: 'blue' } },
  units: { units: { label: trendMetricLabels.units, color: 'purple' } },
};

export function trendChartData(
  series: EventSeries,
  metric: EventTrendMetric,
  property: string,
  selected: NonNullable<EventSeries['property_series']>
) {
  const from = Date.parse(series.from);
  const until = Date.parse(series.until);
  const weekly = series.interval === 'week';
  const width = weekly ? 7 * day : day;
  const firstDay = Math.floor(from / day) * day;
  const daysSinceMonday = (new Date(firstDay).getUTCDay() + 6) % 7;
  const first = weekly ? firstDay - daysSinceMonday * day : firstDay;
  const points = new Map(series.points.map((point) => [Date.parse(point.start), point]));
  const values = selected.map((item, index) => ({
    key: 'value:' + item.value,
    value: item.value,
    label: trendValueLabel(item.value),
    color: breakdownColors[index],
    points: new Map(item.points.map((point) => [Date.parse(point.start), point])),
  }));
  const chart = property
    ? values.reduce<ChartSeries>(
        (lines, { key, label, color }) => {
          lines[key] = { label, color };
          return lines;
        },
        { overall: { label: 'Overall', color: 'grey' } }
      )
    : charts[metric];
  const buckets = Array.from({ length: Math.ceil((until - first) / width) }, (_, index) => {
    const start = first + index * width;
    const point = points.get(start);
    const partial = start < from || start + width > until;
    return {
      start,
      label: shortDate.format(start) + (partial ? ' (partial)' : ''),
      partial,
      events: point?.events ?? 0,
      units: point?.units ?? 0,
      overall: point?.[metric] ?? 0,
      values: Object.fromEntries(
        values.map(({ key, points }) => [key, points.get(start)?.[metric] ?? 0])
      ),
    };
  });
  return { from, until, weekly, width, points, values, chart, buckets };
}
