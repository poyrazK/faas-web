import { useId, useState } from 'react';
import { DAY_NAMES, pad2 } from '@/lib/cron-explain';

type Mode = 'minutes' | 'hours' | 'daily' | 'weekly' | 'monthly';

const MINUTE_STEPS = [1, 2, 3, 4, 5, 6, 10, 12, 15, 20, 30];
const HOUR_STEPS = [1, 2, 3, 4, 6, 8, 12];
const WEEK = [1, 2, 3, 4, 5, 6, 0];
const SELECT = 'h-9 rounded-md border border-border bg-background px-2 text-sm text-foreground';

export interface BuilderState {
  mode: Mode;
  every: number;
  minute: number;
  hour: number;
  days: number[];
  dayOfMonth: number;
}

/** Consecutive weekdays as a range: [1,2,3,4,5] → 1-5. */
function dayList(days: readonly number[]): string {
  const sorted = [...days].sort((a, b) => a - b);
  const groups: number[][] = [];
  for (const day of sorted) {
    const last = groups[groups.length - 1];
    if (last && day === last[last.length - 1] + 1) last.push(day);
    else groups.push([day]);
  }
  return groups
    .map((group) =>
      group.length >= 3 ? `${group[0]}-${group[group.length - 1]}` : group.join(',')
    )
    .join(',');
}

export function buildCron(state: BuilderState): string {
  const { minute, hour } = state;
  switch (state.mode) {
    case 'minutes':
      return state.every === 1 ? '* * * * *' : `*/${state.every} * * * *`;
    case 'hours':
      return `${minute} ${state.every === 1 ? '*' : `*/${state.every}`} * * *`;
    case 'daily':
      return `${minute} ${hour} * * *`;
    case 'weekly':
      return `${minute} ${hour} * * ${state.days.length ? dayList(state.days) : '*'}`;
    case 'monthly':
      return `${minute} ${hour} ${state.dayOfMonth} * *`;
  }
}

/** Pick a schedule from plain choices; every change writes the expression above. */
export function CronBuilder({ onBuild }: { onBuild: (expression: string) => void }) {
  const id = useId();
  const [state, setState] = useState<BuilderState>({
    mode: 'daily',
    every: 5,
    minute: 0,
    hour: 9,
    days: [1, 2, 3, 4, 5],
    dayOfMonth: 1,
  });
  const update = (patch: Partial<BuilderState>) => {
    const next = { ...state, ...patch };
    if (patch.mode === 'minutes' && !MINUTE_STEPS.includes(next.every)) next.every = 5;
    if (patch.mode === 'hours' && !HOUR_STEPS.includes(next.every)) next.every = 1;
    setState(next);
    onBuild(buildCron(next));
  };
  const number = (value: string) => Number.parseInt(value, 10);
  const time = (
    <label className="flex items-center gap-2">
      <span>at</span>
      <input
        type="time"
        value={`${pad2(state.hour)}:${pad2(state.minute)}`}
        onChange={(event) => {
          const [h, m] = event.target.value.split(':').map(number);
          if (Number.isFinite(h) && Number.isFinite(m)) update({ hour: h, minute: m });
        }}
        className={SELECT}
      />
    </label>
  );
  return (
    <section
      aria-labelledby={`${id}-title`}
      className="rounded-2xl border border-border p-5 sm:p-8"
    >
      <h2 id={`${id}-title`} className="text-xl font-medium tracking-tight">
        Build an expression
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Pick a schedule and the expression above updates.
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-2">
          <span>Run</span>
          <select
            value={state.mode}
            onChange={(event) => update({ mode: event.target.value as Mode })}
            className={SELECT}
          >
            <option value="minutes">every few minutes</option>
            <option value="hours">every few hours</option>
            <option value="daily">every day</option>
            <option value="weekly">on days of the week</option>
            <option value="monthly">every month</option>
          </select>
        </label>
        {state.mode === 'minutes' && (
          <label className="flex items-center gap-2">
            <span>every</span>
            <select
              value={state.every}
              onChange={(event) => update({ every: number(event.target.value) })}
              className={SELECT}
            >
              {MINUTE_STEPS.map((step) => (
                <option key={step} value={step}>
                  {step === 1 ? 'minute' : `${step} minutes`}
                </option>
              ))}
            </select>
          </label>
        )}
        {state.mode === 'hours' && (
          <>
            <label className="flex items-center gap-2">
              <span>every</span>
              <select
                value={state.every}
                onChange={(event) => update({ every: number(event.target.value) })}
                className={SELECT}
              >
                {HOUR_STEPS.map((step) => (
                  <option key={step} value={step}>
                    {step === 1 ? 'hour' : `${step} hours`}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2">
              <span>at minute</span>
              <select
                value={state.minute}
                onChange={(event) => update({ minute: number(event.target.value) })}
                className={SELECT}
              >
                {Array.from({ length: 60 }, (_, minute) => (
                  <option key={minute} value={minute}>
                    {pad2(minute)}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        {state.mode === 'daily' && time}
        {state.mode === 'monthly' && (
          <>
            <label className="flex items-center gap-2">
              <span>on day</span>
              <select
                value={state.dayOfMonth}
                onChange={(event) => update({ dayOfMonth: number(event.target.value) })}
                className={SELECT}
              >
                {Array.from({ length: 31 }, (_, index) => (
                  <option key={index + 1} value={index + 1}>
                    {index + 1}
                  </option>
                ))}
              </select>
            </label>
            {time}
          </>
        )}
        {state.mode === 'weekly' && (
          <>
            <fieldset className="flex flex-wrap gap-1.5">
              <legend className="sr-only">Days of the week</legend>
              {WEEK.map((day) => {
                const on = state.days.includes(day);
                return (
                  <label
                    key={day}
                    className={`cursor-pointer rounded-md border px-2.5 py-1.5 ${
                      on
                        ? 'border-brand bg-brand/10 text-foreground'
                        : 'border-border text-muted-foreground'
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={on}
                      onChange={() =>
                        update({
                          days: on ? state.days.filter((d) => d !== day) : [...state.days, day],
                        })
                      }
                    />
                    {DAY_NAMES[day].slice(0, 3)}
                  </label>
                );
              })}
            </fieldset>
            {time}
          </>
        )}
      </div>
    </section>
  );
}
