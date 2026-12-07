/**
 * Standard five-field cron for the public cron tool (`/tools/cron`): parse an
 * expression, say what it means in plain English, list its next runs in any
 * IANA time zone, and rewrite it for the platforms whose dialect differs.
 *
 * The grammar and the day matching follow robfig/cron, the parser behind
 * Gregale's scheduler and Kubernetes CronJobs (`src/lib/cron-schedule.ts` is
 * the dashboard's UTC-only copy of the same grammar). Where Linux cron
 * (Vixie cron, cronie) behaves differently, the difference is reported as a
 * note rather than silently picking one reading.
 */

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;
export const DAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;
const MONTH_ABBR = MONTH_NAMES.map((name) => name.slice(0, 3).toUpperCase());
const DAY_ABBR = DAY_NAMES.map((name) => name.slice(0, 3).toUpperCase());

export const CRON_MACROS: Record<string, string> = {
  '@yearly': '0 0 1 1 *',
  '@annually': '0 0 1 1 *',
  '@monthly': '0 0 1 * *',
  '@weekly': '0 0 * * 0',
  '@daily': '0 0 * * *',
  '@midnight': '0 0 * * *',
  '@hourly': '0 * * * *',
};

type FieldKey = 'minute' | 'hour' | 'dayOfMonth' | 'month' | 'dayOfWeek';

interface FieldSpec {
  key: FieldKey;
  label: string;
  min: number;
  /** Largest value the field accepts as written; day of week takes 7 for Sunday. */
  max: number;
  /** Largest value after normalising; a `*` or open `N/step` stops here. */
  top: number;
  names?: readonly string[];
  /** Number of the first name: months start at 1, weekdays at 0. */
  nameBase?: number;
}

const SPECS: readonly FieldSpec[] = [
  { key: 'minute', label: 'minute', min: 0, max: 59, top: 59 },
  { key: 'hour', label: 'hour', min: 0, max: 23, top: 23 },
  { key: 'dayOfMonth', label: 'day of month', min: 1, max: 31, top: 31 },
  { key: 'month', label: 'month', min: 1, max: 12, top: 12, names: MONTH_ABBR, nameBase: 1 },
  { key: 'dayOfWeek', label: 'day of week', min: 0, max: 7, top: 6, names: DAY_ABBR, nameBase: 0 },
];

/** One comma-separated piece of a field: `*`, `5`, `1-5`, `*\/15`, `10-50/10` or `5/15`. */
export interface CronPart {
  start: number;
  end: number;
  step: number;
  /** Written as `*` or `?`. */
  any: boolean;
}

export interface CronField {
  text: string;
  parts: CronPart[];
  /** Every value the field matches, ascending; day of week 7 is folded into 0. */
  values: number[];
  /**
   * robfig/cron's wildcard bit: a bare `*` or `?`. `*\/2` does not set it,
   * which is where robfig and Linux cron part ways on day matching.
   */
  star: boolean;
}

export interface ParsedCron {
  /** What was typed, with whitespace collapsed. */
  input: string;
  /** The five-field expression, with a macro expanded. */
  expression: string;
  macro?: string;
  minute: CronField;
  hour: CronField;
  dayOfMonth: CronField;
  month: CronField;
  dayOfWeek: CronField;
}

export type CronParseResult = { ok: true; cron: ParsedCron } | { ok: false; error: string };

const QUARTZ_TOKEN = /^(?:L|LW|L-\d+|\d+L|[a-z]{3}L|\d+W|\d+#\d|[a-z]{3}#\d)$/i;

function fail(error: string): CronParseResult {
  return { ok: false, error };
}

function readValue(text: string, spec: FieldSpec): number | undefined {
  if (spec.names) {
    const index = spec.names.indexOf(text.toUpperCase());
    if (index >= 0) return index + (spec.nameBase ?? 0);
  }
  if (!/^\d{1,3}$/.test(text)) return undefined;
  return Number(text);
}

function rangeText(spec: FieldSpec): string {
  if (spec.key === 'dayOfWeek') return '0–6 or SUN–SAT; 7 also means Sunday';
  if (spec.key === 'month') return '1–12 or JAN–DEC';
  return `${spec.min}–${spec.max}`;
}

function parsePart(token: string, spec: FieldSpec): CronPart | string {
  const quartz = `"${token}" in the ${spec.label} field uses L, W or #. Those are Quartz extensions that AWS and Cloudflare accept; standard cron does not.`;
  const pieces = token.split('/');
  if (pieces.length > 2 || pieces.some((piece) => piece === '')) {
    return `"${token}" is not a valid ${spec.label}.`;
  }
  const [base, stepText] = pieces;
  let step = 1;
  if (stepText !== undefined) {
    if (!/^\d+$/.test(stepText) || Number(stepText) === 0) {
      return `The step in "${token}" must be a whole number above 0.`;
    }
    step = Number(stepText);
  }
  if (base === '*' || base === '?') {
    return { start: spec.min, end: spec.top, step, any: true };
  }
  const bounds = base.split('-');
  if (bounds.length > 2) {
    return QUARTZ_TOKEN.test(base) ? quartz : `"${token}" is not a valid ${spec.label}.`;
  }
  const start = readValue(bounds[0], spec);
  const end =
    bounds[1] !== undefined
      ? readValue(bounds[1], spec)
      : stepText !== undefined
        ? spec.top
        : start;
  if (start === undefined || end === undefined) {
    if (QUARTZ_TOKEN.test(base) || base.includes('#')) return quartz;
    return `"${token}" is not a valid ${spec.label} (${rangeText(spec)}).`;
  }
  for (const value of [start, end]) {
    if (value < spec.min || value > spec.max) {
      return `${value} is out of range for the ${spec.label} field (${rangeText(spec)}).`;
    }
  }
  if (start > end) {
    return `The range "${base}" runs backwards; write the smaller ${spec.label} first.`;
  }
  return { start, end, step, any: false };
}

function parseField(text: string, spec: FieldSpec): CronField | string {
  const parts: CronPart[] = [];
  const values = new Set<number>();
  let star = false;
  for (const token of text.split(',')) {
    const part = parsePart(token, spec);
    if (typeof part === 'string') return part;
    parts.push(part);
    star ||= part.any && part.step === 1;
    for (let value = part.start; value <= part.end; value += part.step) {
      values.add(spec.key === 'dayOfWeek' && value === 7 ? 0 : value);
    }
  }
  return { text, parts, values: [...values].sort((a, b) => a - b), star };
}

/** Parses a five-field expression or a macro such as `@daily`. */
export function parseCron(input: string): CronParseResult {
  const text = input.trim().replace(/\s+/g, ' ');
  if (!text) return fail('Type a cron expression, such as */5 * * * *.');
  if (/^cron\(/i.test(text)) {
    return fail(
      'That is AWS EventBridge syntax, cron(...) with six fields. Paste the five standard fields instead; this page writes the AWS form for you.'
    );
  }
  if (/^rate\(/i.test(text)) {
    return fail(
      'rate(...) is an AWS rate expression, not cron. Try */5 * * * * for every 5 minutes.'
    );
  }
  let expression = text;
  let macro: string | undefined;
  if (text.startsWith('@')) {
    const key = text.toLowerCase();
    if (key === '@reboot') {
      return fail('@reboot runs once when the machine starts, so it has no schedule to explain.');
    }
    const expanded = CRON_MACROS[key];
    if (!expanded) {
      return fail(
        `${text} is not a cron macro. The macros are @yearly, @annually, @monthly, @weekly, @daily, @midnight and @hourly.`
      );
    }
    macro = key;
    expression = expanded;
  }
  const tokens = expression.split(' ');
  if (tokens.length === 6 || tokens.length === 7) {
    return fail(
      `That has ${tokens.length} fields. Quartz and Spring put seconds first, and AWS adds a year at the end. Standard cron has five: minute, hour, day of month, month and day of week.`
    );
  }
  if (tokens.length !== 5) {
    return fail(
      `Cron needs five fields (minute, hour, day of month, month and day of week); this has ${tokens.length}.`
    );
  }
  const fields = {} as Record<FieldKey, CronField>;
  for (const [index, spec] of SPECS.entries()) {
    const field = parseField(tokens[index], spec);
    if (typeof field === 'string') return fail(field);
    fields[spec.key] = field;
  }
  return { ok: true, cron: { input: text, expression, macro, ...fields } };
}

/* ------------------------------------------------------------------ *
 * Plain-English description
 * ------------------------------------------------------------------ */

export const pad2 = (value: number) => String(value).padStart(2, '0');
const clock = (hour: number, minute: number) => `${pad2(hour)}:${pad2(minute)}`;

export function joinList(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

export function ordinal(value: number): string {
  const tens = value % 100;
  if (tens >= 11 && tens <= 13) return `${value}th`;
  return `${value}${['th', 'st', 'nd', 'rd'][value % 10] ?? 'th'}`;
}

const isAll = (field: CronField) => field.parts.some((part) => part.any && part.step === 1);
const onlyValues = (field: CronField) =>
  field.parts.every((part) => !part.any && part.start === part.end);
/** `*\/n`, or `0/n` from the field's first value: an interval with no end. */
function interval(field: CronField, min: number, top: number): number | undefined {
  if (field.parts.length !== 1) return undefined;
  const [part] = field.parts;
  return part.step > 1 && part.start === min && part.end === top ? part.step : undefined;
}
function singleRange(field: CronField): CronPart | undefined {
  if (field.parts.length !== 1) return undefined;
  const [part] = field.parts;
  return !part.any && part.step === 1 && part.start < part.end ? part : undefined;
}

/** Monday-first order reads the way people say weeks: Monday through Friday. */
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

/** Names a set of values as runs: [1,2,3,5] reads "A through C and E". */
function runs(values: readonly number[], order: readonly number[], name: (v: number) => string) {
  const present = order.filter((value) => values.includes(value));
  const groups: number[][] = [];
  for (const value of present) {
    const last = groups[groups.length - 1];
    if (last && order.indexOf(value) === order.indexOf(last[last.length - 1]) + 1) last.push(value);
    else groups.push([value]);
  }
  return joinList(
    groups.flatMap((group) =>
      group.length >= 3
        ? [`${name(group[0])} through ${name(group[group.length - 1])}`]
        : group.map(name)
    )
  );
}

function describeTime(minute: CronField, hour: CronField): string {
  const minuteStep = interval(minute, 0, 59);
  const hourStep = interval(hour, 0, 23);
  // An uneven step restarts at the top of the hour (or day), so "every 45
  // minutes" would be a lie: those read as the list of times instead.
  const everyMinutes = minuteStep && 60 % minuteStep === 0 ? minuteStep : undefined;
  const everyHours = hourStep && 24 % hourStep === 0 ? hourStep : undefined;
  const anyMinute = isAll(minute);
  const anyHour = isAll(hour);
  const hourRange = singleRange(hour);

  const window = (): string => {
    if (hourRange) return `from ${clock(hourRange.start, 0)} through ${clock(hourRange.end, 59)}`;
    if (everyHours) return `during every ${ordinal(everyHours)} hour`;
    if (hour.values.length === 1) {
      return `from ${clock(hour.values[0], 0)} through ${clock(hour.values[0], 59)}`;
    }
    return `during the ${joinList(hour.values.map((h) => clock(h, 0)))} hours`;
  };

  if (anyMinute && anyHour) return 'Every minute';
  if (everyMinutes && anyHour) return `Every ${everyMinutes} minutes`;
  if (anyMinute) return `Every minute ${window()}`;
  if (everyMinutes) return `Every ${everyMinutes} minutes ${window()}`;

  if (onlyValues(minute) || minute.values.length <= 6) {
    const minutes = minute.values;
    const atMinutes =
      minutes.length === 1
        ? minutes[0] === 0
          ? 'on the hour'
          : `at minute ${minutes[0]}`
        : `at minutes ${joinList(minutes.map(String))}`;
    if (everyHours) return `Every ${everyHours} hours, ${atMinutes}`;
    if (anyHour) return `Every hour, ${atMinutes}`;
    if (minutes.length * hour.values.length <= 6) {
      const times = hour.values.flatMap((h) => minutes.map((m) => clock(h, m)));
      return `At ${joinList(times)}`;
    }
    if (hourRange && minutes.length === 1) {
      return `Every hour ${atMinutes}, from ${clock(hourRange.start, minutes[0])} through ${clock(hourRange.end, minutes[0])}`;
    }
    return `Every hour ${atMinutes}, ${window()}`;
  }
  const [first] = minute.parts;
  if (minute.parts.length === 1 && first.step > 1 && first.end === 59) {
    const lead = `Every ${first.step} minutes, starting at minute ${first.start}`;
    return anyHour ? `${lead} of every hour` : `${lead}, ${window()}`;
  }
  const hours = anyHour ? 'every hour' : `hour ${fieldText(hour, String, 'hour')}`;
  return `At minutes ${fieldText(minute, String, 'minute')} past ${hours}`;
}

/** Generic wording for a field the special cases above did not cover. */
function fieldText(field: CronField, name: (value: number) => string, unit: string): string {
  return joinList(
    field.parts.map((part) => {
      if (part.any && part.step === 1) return `every ${unit}`;
      if (part.step > 1) {
        const span = part.any ? '' : ` from ${name(part.start)} through ${name(part.end)}`;
        return `every ${ordinal(part.step)} ${unit}${span}`;
      }
      if (part.start === part.end) return name(part.start);
      return `${name(part.start)} through ${name(part.end)}`;
    })
  );
}

function describeDayOfMonth(field: CronField): string {
  const every = interval(field, 1, 31);
  if (every) return `on every ${ordinal(every)} day of the month`;
  const range = singleRange(field);
  if (range) return `on days ${range.start} through ${range.end} of the month`;
  if (onlyValues(field)) {
    const days = field.values;
    return days.length === 1
      ? `on day ${days[0]} of the month`
      : `on days ${joinList(days.map(String))} of the month`;
  }
  return `on day ${fieldText(field, String, 'day')} of the month`;
}

function describeDayOfWeek(field: CronField): string {
  const days = field.values;
  if (days.length === 5 && [1, 2, 3, 4, 5].every((day) => days.includes(day))) {
    return 'on weekdays (Monday through Friday)';
  }
  if (days.length === 2 && days.includes(0) && days.includes(6)) {
    return 'on Saturday and Sunday';
  }
  return `on ${runs(days, WEEK_ORDER, (day) => DAY_NAMES[day])}`;
}

function describeMonths(field: CronField): string {
  return `in ${runs(
    field.values,
    MONTH_NAMES.map((_, index) => index + 1),
    (month) => MONTH_NAMES[month - 1]
  )}`;
}

/** "At 09:30 on weekdays (Monday through Friday)" and the like. */
export function describeCron(cron: ParsedCron): string {
  const parts = [describeTime(cron.minute, cron.hour)];
  const domAll = isAll(cron.dayOfMonth) || cron.dayOfMonth.values.length === 31;
  const dowAll = isAll(cron.dayOfWeek) || cron.dayOfWeek.values.length === 7;
  // With both day fields restricted a day matches if either does, so one
  // field that covers every day makes the whole schedule daily.
  const everyDay = orDays(cron) ? domAll || dowAll : domAll && dowAll;
  if (!everyDay && orDays(cron)) {
    parts.push(
      `${describeDayOfMonth(cron.dayOfMonth)}, and ${describeDayOfWeek(cron.dayOfWeek).replace(/^on /, 'on every ')}`
    );
  } else if (!everyDay) {
    parts.push(domAll ? describeDayOfWeek(cron.dayOfWeek) : describeDayOfMonth(cron.dayOfMonth));
  }
  if (!isAll(cron.month) && cron.month.values.length < 12) parts.push(describeMonths(cron.month));
  return parts.join(' ');
}

/** Each field as written, beside what it matches. */
export function fieldBreakdown(
  cron: ParsedCron
): { label: string; text: string; meaning: string }[] {
  const summary = (
    field: CronField,
    order: readonly number[],
    name: (value: number) => string,
    unit: string,
    all: string
  ) => {
    if (isAll(field)) return all;
    if (field.parts.some((part) => part.step > 1)) return fieldText(field, name, unit);
    return runs(field.values, order, name);
  };
  const span = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, i) => from + i);
  return [
    {
      label: 'Minute',
      text: cron.minute.text,
      meaning: summary(cron.minute, span(0, 59), String, 'minute', 'every minute'),
    },
    {
      label: 'Hour',
      text: cron.hour.text,
      meaning: summary(cron.hour, span(0, 23), String, 'hour', 'every hour'),
    },
    {
      label: 'Day of month',
      text: cron.dayOfMonth.text,
      meaning: summary(cron.dayOfMonth, span(1, 31), String, 'day', 'every day'),
    },
    {
      label: 'Month',
      text: cron.month.text,
      meaning: summary(cron.month, span(1, 12), (m) => MONTH_NAMES[m - 1], 'month', 'every month'),
    },
    {
      label: 'Day of week',
      text: cron.dayOfWeek.text,
      meaning: summary(
        cron.dayOfWeek,
        WEEK_ORDER,
        (d) => DAY_NAMES[d % 7],
        'day of the week',
        'every day of the week'
      ),
    },
  ];
}

/* ------------------------------------------------------------------ *
 * Day matching and upcoming runs
 * ------------------------------------------------------------------ */

/** robfig/cron: with neither day field a bare `*`, a day matches if either field does. */
const orDays = (cron: ParsedCron) => !cron.dayOfMonth.star && !cron.dayOfWeek.star;

function dayMatches(cron: ParsedCron, dayOfMonth: number, dayOfWeek: number): boolean {
  const domMatch = cron.dayOfMonth.values.includes(dayOfMonth);
  const dowMatch = cron.dayOfWeek.values.includes(dayOfWeek);
  return orDays(cron) ? domMatch || dowMatch : domMatch && dowMatch;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 86_400_000;
const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

/** The wall-clock reading of `instant` in `timeZone`, as if that reading were UTC. */
function wallClock(instant: number, timeZone: string): number {
  const parts: Record<string, number> = {};
  for (const part of formatterFor(timeZone).formatToParts(new Date(instant))) {
    if (part.type !== 'literal') parts[part.type] = Number(part.value);
  }
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
}

/** Every instant whose wall clock reads `wall`: none in a spring-forward gap, two in a fall-back hour. */
function instantsAt(wall: number, timeZone: string): number[] {
  if (timeZone === 'UTC') return [wall];
  const offsets = new Set(
    [wall - DAY, wall, wall + DAY].map((probe) => wallClock(probe, timeZone) - probe)
  );
  return [...offsets]
    .map((offset) => wall - offset)
    .filter((instant) => wallClock(instant, timeZone) === wall)
    .sort((a, b) => a - b);
}

/** True when `timeZone` is a name this browser's Intl can resolve. */
export function isTimeZone(timeZone: string): boolean {
  try {
    formatterFor(timeZone);
    return true;
  } catch {
    return false;
  }
}

/**
 * The next `count` runs strictly after `after`, read in `timeZone`.
 *
 * Daylight saving follows Gregale's scheduler: a time that falls in a
 * spring-forward gap runs once at the first minute that exists after it, and
 * a time that repeats when clocks fall back runs once, unless the hour field
 * is `*`, in which case the schedule keeps following the wall clock through
 * both copies of the hour. Searches nine years ahead (long enough to reach the next
 * 29 February even across a skipped leap year), then gives up, so a schedule
 * that can never fire (`0 0 30 2 *`) returns an empty list.
 */
export function nextRuns(cron: ParsedCron, after: Date, count = 5, timeZone = 'UTC'): Date[] {
  const start = after.getTime();
  if (!Number.isFinite(start) || count <= 0) return [];
  const startWall = wallClock(start, timeZone);
  const day = new Date(startWall - (startWall % DAY));
  const limit = day.getTime() + 9 * 366 * DAY;
  const found = new Set<number>();
  for (; day.getTime() <= limit; day.setUTCDate(day.getUTCDate() + 1)) {
    if (!cron.month.values.includes(day.getUTCMonth() + 1)) continue;
    if (!dayMatches(cron, day.getUTCDate(), day.getUTCDay())) continue;
    const today: number[] = [];
    for (const hour of cron.hour.values) {
      for (const minute of cron.minute.values) {
        const wall = day.getTime() + (hour * 60 + minute) * MINUTE;
        // Daylight saving moves a wall time by at most a couple of hours.
        if (wall < startWall - 3 * HOUR) continue;
        let instants = instantsAt(wall, timeZone);
        if (instants.length === 0) {
          for (let shift = 1; shift <= 180 && instants.length === 0; shift++) {
            instants = instantsAt(wall + shift * MINUTE, timeZone).slice(0, 1);
          }
        } else if (instants.length > 1 && !isAll(cron.hour)) {
          instants = instants.slice(0, 1);
        }
        for (const instant of instants) if (instant > start) today.push(instant);
        if (today.length >= count + 4) break;
      }
      if (today.length >= count + 4) break;
    }
    for (const instant of today) found.add(instant);
    if (found.size >= count) break;
  }
  return [...found]
    .sort((a, b) => a - b)
    .slice(0, count)
    .map((instant) => new Date(instant));
}

/** Shortest gap between two runs, in minutes, over the next several days. */
export function shortestGapMinutes(cron: ParsedCron): number | undefined {
  // A fixed reference keeps the answer the same on every render.
  const runsAhead = nextRuns(cron, new Date(Date.UTC(2026, 0, 1)), 400);
  let shortest: number | undefined;
  for (let index = 1; index < runsAhead.length; index++) {
    const gap = (runsAhead[index].getTime() - runsAhead[index - 1].getTime()) / MINUTE;
    shortest = shortest === undefined ? gap : Math.min(shortest, gap);
  }
  return shortest;
}

/** Runs per day at most, from the time fields alone. */
export const runsPerDay = (cron: ParsedCron) => cron.minute.values.length * cron.hour.values.length;

/* ------------------------------------------------------------------ *
 * Things that surprise people
 * ------------------------------------------------------------------ */

export function cronNotes(cron: ParsedCron): string[] {
  const notes: string[] = [];
  const minuteStep = interval(cron.minute, 0, 59);
  if (minuteStep && 60 % minuteStep !== 0) {
    const last = cron.minute.values[cron.minute.values.length - 1];
    notes.push(
      `*/${minuteStep} restarts every hour: it runs at minutes ${joinList(cron.minute.values.map(String))}, so the gap from :${pad2(last)} to the next :00 is ${60 - last} minutes, not ${minuteStep}.`
    );
  }
  const hourStep = interval(cron.hour, 0, 23);
  if (hourStep && 24 % hourStep !== 0) {
    const last = cron.hour.values[cron.hour.values.length - 1];
    notes.push(
      `*/${hourStep} in the hour field restarts at midnight: the last run of the day is at ${pad2(last)}:xx and the next at 00:xx, ${24 - last} hours later, not ${hourStep}.`
    );
  }
  const domSet = !isAll(cron.dayOfMonth);
  const dowSet = !isAll(cron.dayOfWeek);
  if (domSet && dowSet) {
    notes.push(
      'Day of month and day of week are both set, so this runs on any day that matches either one, not only on days that match both.'
    );
    const stepped = [cron.dayOfMonth, cron.dayOfWeek].some((field) =>
      field.parts.some((part) => part.any && part.step > 1)
    );
    if (stepped) {
      notes.push(
        'Linux cron (Vixie cron, cronie) reads a day field that starts with * as unrestricted and requires both fields to match. Gregale and Kubernetes use robfig/cron, which runs when either matches, as shown here.'
      );
    }
  }
  if (cron.dayOfWeek.parts.some((part) => !part.any && part.end === 7)) {
    notes.push(
      '7 means Sunday in Linux cron, but Gregale and Kubernetes accept only 0–6 in the day-of-week field. Write 0 or SUN instead.'
    );
  }
  if (domSet && !dowSet && Math.min(...cron.dayOfMonth.values) >= 29) {
    notes.push(
      'Months without that day are skipped, not moved to their last day. Cron has no portable "last day of the month"; run on days 28–31 and check the date in your job instead.'
    );
  }
  if (cron.macro) {
    notes.push(
      `${cron.macro} is shorthand for ${cron.expression}. GitHub Actions and Gregale need the five-field form.`
    );
  }
  return notes;
}

/* ------------------------------------------------------------------ *
 * Platform dialects
 * ------------------------------------------------------------------ */

type Renderer = (value: number) => string;

function partText(part: CronPart, name: Renderer): string {
  if (part.any) return part.step === 1 ? '*' : `*/${part.step}`;
  if (part.start === part.end && part.step === 1) return name(part.start);
  // An open-ended `5/15` is written out as `5-59/15`, which Linux cron accepts too.
  const range = `${name(part.start)}-${name(part.end)}`;
  return part.step === 1 ? range : `${range}/${part.step}`;
}

function fieldWith(field: CronField, name: Renderer): string {
  return field.parts.map((part) => partText(part, name)).join(',');
}

const SPEC = Object.fromEntries(SPECS.map((spec) => [spec.key, spec])) as Record<
  FieldKey,
  FieldSpec
>;

/** Day of week as names with runs compressed: MON-FRI, SAT,SUN. */
function dayNames(values: readonly number[]): string {
  const sorted = [...values].sort((a, b) => a - b);
  const groups: number[][] = [];
  for (const value of sorted) {
    const last = groups[groups.length - 1];
    if (last && value === last[last.length - 1] + 1) last.push(value);
    else groups.push([value]);
  }
  return groups
    .map((group) =>
      group.length >= 3
        ? `${DAY_ABBR[group[0]]}-${DAY_ABBR[group[group.length - 1]]}`
        : group.map((day) => DAY_ABBR[day]).join(',')
    )
    .join(',');
}

/**
 * The five fields with numbers everywhere and day of week 7 folded to 0:
 * the form every five-field platform accepts, Vercel and Gregale included.
 */
export function numericCron(cron: ParsedCron): string {
  const keys: FieldKey[] = ['minute', 'hour', 'dayOfMonth', 'month', 'dayOfWeek'];
  return keys
    .map((key) => {
      const field = cron[key];
      if (key !== 'dayOfWeek') return fieldWith(field, String);
      if (field.parts.some((part) => !part.any && part.end === 7)) {
        return isAll(field) ? '*' : field.values.join(',');
      }
      return fieldWith(field, String);
    })
    .join(' ');
}

/** Cloudflare counts Sunday as 1, so a restricted day of week is written as names. */
export function cloudflareCron(cron: ParsedCron): string {
  const [minute, hour, dom, month] = numericCron(cron).split(' ');
  const dow = isAll(cron.dayOfWeek) ? '*' : dayNames(cron.dayOfWeek.values);
  return [minute, hour, dom, month, dow].join(' ');
}

/** An open-ended step as AWS writes it: `0/5` rather than `*\/5`. */
function awsField(field: CronField, spec: FieldSpec): string {
  return field.parts
    .map((part) => {
      if (part.step === 1) return partText(part, String);
      if (part.end === spec.top) return `${part.start}/${part.step}`;
      const values: number[] = [];
      for (let value = part.start; value <= part.end; value += part.step) values.push(value);
      return values.join(',');
    })
    .join(',');
}

/**
 * AWS EventBridge Scheduler's six-field form. One of the two day fields must
 * be `?`, so a schedule that sets both cannot be written as one AWS cron.
 */
export function awsCron(cron: ParsedCron): { expression: string } | { reason: string } {
  const domSet = !isAll(cron.dayOfMonth);
  const dowSet = !isAll(cron.dayOfWeek);
  if (domSet && dowSet) {
    return {
      reason:
        'AWS cannot set both day of month and day of week in one expression. Make two schedules, one for each.',
    };
  }
  const fields = [
    awsField(cron.minute, SPEC.minute),
    awsField(cron.hour, SPEC.hour),
    domSet ? awsField(cron.dayOfMonth, SPEC.dayOfMonth) : dowSet ? '?' : '*',
    awsField(cron.month, SPEC.month),
    dowSet ? dayNames(cron.dayOfWeek.values) : '?',
    '*',
  ];
  return { expression: `cron(${fields.join(' ')})` };
}

/** Day fields both restricted: Vercel rejects these. */
export const setsBothDayFields = (cron: ParsedCron) =>
  !isAll(cron.dayOfMonth) && !isAll(cron.dayOfWeek);
