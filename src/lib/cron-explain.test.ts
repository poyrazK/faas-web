import { describe, expect, it } from 'vitest';
import {
  awsCron,
  cloudflareCron,
  cronNotes,
  describeCron,
  fieldBreakdown,
  nextRuns,
  numericCron,
  parseCron,
  shortestGapMinutes,
  type ParsedCron,
} from './cron-explain';

function cron(expression: string): ParsedCron {
  const result = parseCron(expression);
  if (!result.ok) throw new Error(result.error);
  return result.cron;
}

const iso = (dates: Date[]) => dates.map((date) => date.toISOString().slice(0, 16));

describe('parseCron', () => {
  it.each([
    ['*/5 * * * *', [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]],
    ['0,30 * * * *', [0, 30]],
    ['10-50/20 * * * *', [10, 30, 50]],
    ['20/15 * * * *', [20, 35, 50]],
  ])('expands the minute field of %s', (expression, minutes) => {
    expect(cron(expression).minute.values).toEqual(minutes);
  });

  it('reads month and weekday names in any case, and 7 as Sunday', () => {
    const parsed = cron('0 9 * jan-Mar mon-FRI');
    expect(parsed.month.values).toEqual([1, 2, 3]);
    expect(parsed.dayOfWeek.values).toEqual([1, 2, 3, 4, 5]);
    expect(cron('0 0 * * 5-7').dayOfWeek.values).toEqual([0, 5, 6]);
  });

  it('expands macros and keeps the macro name', () => {
    const parsed = cron('@Weekly');
    expect(parsed.macro).toBe('@weekly');
    expect(parsed.expression).toBe('0 0 * * 0');
  });

  it('sets robfig’s wildcard bit only for a bare * or ?', () => {
    expect(cron('* * ? * *').dayOfMonth.star).toBe(true);
    expect(cron('* * */2 * *').dayOfMonth.star).toBe(false);
  });

  it.each([
    ['', /Type a cron expression/],
    ['* * * *', /five fields.*this has 4/],
    ['0 0 12 * * ?', /6 fields.*Quartz/],
    ['cron(0 12 * * ? *)', /AWS EventBridge/],
    ['rate(5 minutes)', /rate expression/],
    ['@reboot', /no schedule/],
    ['@fortnightly', /not a cron macro/],
    ['60 * * * *', /60 is out of range for the minute field \(0–59\)/],
    ['* 24 * * *', /24 is out of range for the hour/],
    ['* * 0 * *', /0 is out of range for the day of month/],
    ['* * * 13 *', /13 is out of range for the month field \(1–12 or JAN–DEC\)/],
    ['* * * * 8', /8 is out of range for the day of week/],
    ['*/0 * * * *', /step .* above 0/],
    ['30-10 * * * *', /runs backwards/],
    ['0 0 L * *', /Quartz extensions/],
    ['0 0 15W * *', /Quartz extensions/],
    ['0 0 * * 5L', /Quartz extensions/],
    ['0 0 * * FRI#2', /Quartz extensions/],
    ['0 0 * * funday', /not a valid day of week/],
    ['1,,2 * * * *', /not a valid minute/],
  ])('rejects %j with a useful message', (expression, message) => {
    const result = parseCron(expression);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(message);
  });
});

describe('describeCron', () => {
  it.each([
    ['* * * * *', 'Every minute'],
    ['*/5 * * * *', 'Every 5 minutes'],
    ['*/15 * * * *', 'Every 15 minutes'],
    ['*/45 * * * *', 'Every hour, at minutes 0 and 45'],
    ['5,35 * * * *', 'Every hour, at minutes 5 and 35'],
    ['0 * * * *', 'Every hour, on the hour'],
    ['30 * * * *', 'Every hour, at minute 30'],
    ['0 */2 * * *', 'Every 2 hours, on the hour'],
    ['0 */5 * * *', 'At 00:00, 05:00, 10:00, 15:00 and 20:00'],
    ['0 0 * * *', 'At 00:00'],
    ['@daily', 'At 00:00'],
    ['0 0,12 * * *', 'At 00:00 and 12:00'],
    ['0 9-17 * * *', 'Every hour on the hour, from 09:00 through 17:00'],
    [
      '*/15 9-17 * * 1-5',
      'Every 15 minutes from 09:00 through 17:59 on weekdays (Monday through Friday)',
    ],
    ['* 9 * * *', 'Every minute from 09:00 through 09:59'],
    ['30 9 * * 1-5', 'At 09:30 on weekdays (Monday through Friday)'],
    ['0 0 * * 0', 'At 00:00 on Sunday'],
    ['0 0 * * 6,0', 'At 00:00 on Saturday and Sunday'],
    ['0 8 * * 1,3,5', 'At 08:00 on Monday, Wednesday and Friday'],
    ['0 0 * * 5-7', 'At 00:00 on Friday through Sunday'],
    ['0 0 1 * *', 'At 00:00 on day 1 of the month'],
    ['0 0 1,15 * *', 'At 00:00 on days 1 and 15 of the month'],
    ['0 0 */2 * *', 'At 00:00 on every 2nd day of the month'],
    ['0 0 1 1 *', 'At 00:00 on day 1 of the month in January'],
    ['0 0 1 */3 *', 'At 00:00 on day 1 of the month in January, April, July and October'],
    ['0 9 1 * 1', 'At 09:00 on day 1 of the month, and on every Monday'],
    ['0 9 1-31 * 1', 'At 09:00'],
    ['5/10 * * * *', 'Every hour, at minutes 5, 15, 25, 35, 45 and 55'],
    ['3-59/7 * * * *', 'Every 7 minutes, starting at minute 3 of every hour'],
    ['0-30 * * * *', 'At minutes 0 through 30 past every hour'],
  ])('%s reads as %j', (expression, text) => {
    expect(describeCron(cron(expression))).toBe(text);
  });
});

describe('fieldBreakdown', () => {
  it('names every field beside what it matches', () => {
    expect(fieldBreakdown(cron('*/15 9-17 * jan,feb mon-fri'))).toEqual([
      { label: 'Minute', text: '*/15', meaning: 'every 15th minute' },
      { label: 'Hour', text: '9-17', meaning: '9 through 17' },
      { label: 'Day of month', text: '*', meaning: 'every day' },
      { label: 'Month', text: 'jan,feb', meaning: 'January and February' },
      { label: 'Day of week', text: 'mon-fri', meaning: 'Monday through Friday' },
    ]);
  });
});

describe('nextRuns', () => {
  const after = new Date('2026-12-07T10:02:30Z'); // a Monday

  it.each([
    ['*/5 * * * *', ['2026-12-07T10:05', '2026-12-07T10:10', '2026-12-07T10:15']],
    ['0 9 * * 1-5', ['2026-12-08T09:00', '2026-12-09T09:00', '2026-12-10T09:00']],
    ['0 0 1 * *', ['2027-01-01T00:00', '2027-02-01T00:00', '2027-03-01T00:00']],
    ['0 0 29 2 *', ['2028-02-29T00:00', '2032-02-29T00:00']],
    // Either day field matches: the 1st, or any Friday.
    ['0 12 1 * 5', ['2026-12-11T12:00', '2026-12-18T12:00', '2026-12-25T12:00']],
  ])('%s in UTC', (expression, expected) => {
    expect(iso(nextRuns(cron(expression), after, expected.length))).toEqual(expected);
  });

  it('runs strictly after the start, even on a matching minute', () => {
    expect(iso(nextRuns(cron('*/5 * * * *'), new Date('2026-12-07T10:05:00Z'), 1))).toEqual([
      '2026-12-07T10:10',
    ]);
  });

  it('returns nothing for a schedule that can never fire', () => {
    expect(nextRuns(cron('0 0 30 2 *'), after, 3)).toEqual([]);
  });

  it('reads the schedule in the chosen time zone', () => {
    // 09:00 in Istanbul (UTC+3 all year) is 06:00 UTC.
    expect(iso(nextRuns(cron('0 9 * * *'), after, 2, 'Europe/Istanbul'))).toEqual([
      '2026-12-08T06:00',
      '2026-12-09T06:00',
    ]);
    // 09:00 in New York is 14:00 UTC in winter and 13:00 UTC in summer.
    expect(
      iso(nextRuns(cron('0 9 * * *'), new Date('2027-03-13T00:00:00Z'), 2, 'America/New_York'))
    ).toEqual(['2027-03-13T14:00', '2027-03-14T13:00']);
  });

  it('runs a time skipped by spring-forward once, at the first minute after the gap', () => {
    // 2027-03-14 02:30 does not exist in New York; 03:00 EDT is 07:00 UTC.
    expect(
      iso(nextRuns(cron('30 2 * * *'), new Date('2027-03-13T12:00:00Z'), 3, 'America/New_York'))
    ).toEqual(['2027-03-14T07:00', '2027-03-15T06:30', '2027-03-16T06:30']);
  });

  it('runs a fixed time once when clocks fall back, but follows the wall clock for * hours', () => {
    // 2027-11-07 01:30 happens twice in New York: 05:30 and 06:30 UTC.
    const from = new Date('2027-11-07T04:00:00Z');
    expect(iso(nextRuns(cron('30 1 * * *'), from, 2, 'America/New_York'))).toEqual([
      '2027-11-07T05:30',
      '2027-11-08T06:30',
    ]);
    expect(iso(nextRuns(cron('30 * * * *'), from, 3, 'America/New_York'))).toEqual([
      '2027-11-07T04:30',
      '2027-11-07T05:30',
      '2027-11-07T06:30',
    ]);
  });
});

describe('shortestGapMinutes', () => {
  it.each([
    ['* * * * *', 1],
    ['*/5 * * * *', 5],
    ['*/7 * * * *', 4],
    ['0 * * * *', 60],
    ['0 0 * * *', 1440],
  ])('%s → %i minutes', (expression, gap) => {
    expect(shortestGapMinutes(cron(expression))).toBe(gap);
  });
});

describe('cronNotes', () => {
  it.each([
    ['*/45 * * * *', /gap from :45 to the next :00 is 15 minutes, not 45/],
    ['0 */5 * * *', /last run of the day is at 20:xx .* 4 hours later, not 5/],
    ['0 9 1 * 1', /matches either one/],
    ['0 9 */2 * 1', /Linux cron \(Vixie cron, cronie\)/],
    ['0 0 * * 5-7', /7 means Sunday/],
    ['0 0 31 * *', /Months without that day are skipped/],
    ['@daily', /@daily is shorthand for 0 0 \* \* \*/],
  ])('%s warns', (expression, note) => {
    expect(cronNotes(cron(expression)).join('\n')).toMatch(note);
  });

  it('has nothing to say about a plain schedule', () => {
    expect(cronNotes(cron('*/15 * * * *'))).toEqual([]);
  });
});

describe('platform dialects', () => {
  it.each([
    ['*/5 * * * *', '*/5 * * * *', '*/5 * * * *', 'cron(0/5 * * * ? *)'],
    ['0 9 * * mon-fri', '0 9 * * 1-5', '0 9 * * MON-FRI', 'cron(0 9 ? * MON-FRI *)'],
    ['0 0 1 jan *', '0 0 1 1 *', '0 0 1 1 *', 'cron(0 0 1 1 ? *)'],
    ['0 0 * * 0,6', '0 0 * * 0,6', '0 0 * * SUN,SAT', 'cron(0 0 ? * SUN,SAT *)'],
    ['0 0 * * 5-7', '0 0 * * 0,5,6', '0 0 * * SUN,FRI,SAT', 'cron(0 0 ? * SUN,FRI,SAT *)'],
    ['0 0 */2 * *', '0 0 */2 * *', '0 0 */2 * *', 'cron(0 0 1/2 * ? *)'],
    ['10-40/10 * * * *', '10-40/10 * * * *', '10-40/10 * * * *', 'cron(10,20,30,40 * * * ? *)'],
    ['5/15 * * * *', '5-59/15 * * * *', '5-59/15 * * * *', 'cron(5/15 * * * ? *)'],
    ['@hourly', '0 * * * *', '0 * * * *', 'cron(0 * * * ? *)'],
  ])('%s → numeric %j, Cloudflare %j, AWS %j', (expression, numeric, cloudflare, aws) => {
    const parsed = cron(expression);
    expect(numericCron(parsed)).toBe(numeric);
    expect(cloudflareCron(parsed)).toBe(cloudflare);
    expect(awsCron(parsed)).toEqual({ expression: aws });
  });

  it('refuses an AWS form for a schedule that sets both day fields', () => {
    expect(awsCron(cron('0 9 1 * 1'))).toEqual({ reason: expect.stringMatching(/two schedules/) });
  });
});
