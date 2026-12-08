import { useState } from 'react';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { pageHead } from '@/lib/seo';
import { CRON_MACROS, numericCron, parseCron } from '@/lib/cron-explain';
import { CRON_PLATFORMS } from '@/lib/cron-platforms';
import {
  CRON_PAGES,
  CRON_TOOL_DESCRIPTION,
  CRON_TOOL_NAME,
  CRON_TOOL_TITLE,
} from '@/lib/cron-pages';
import { CRON_TOOL_FAQ } from '@/lib/cron-page-content';
import { CronExplainer } from '@/components/tools/cron-explainer';
import { CronBuilder } from '@/components/tools/cron-builder';
import {
  CronFaq,
  CronOnGregale,
  CronPageLinks,
  CronReading,
} from '@/components/tools/cron-sections';

const DEFAULT_EXPRESSION = '*/5 * * * *';

/**
 * The cron tool. The expression lives in `?e=`, so a decoded schedule is a
 * link you can paste into a pull request or a chat.
 */
export const Route = createFileRoute('/tools/cron/')({
  validateSearch: (search: Record<string, unknown>): { e?: string } =>
    typeof search.e === 'string' ? { e: search.e } : {},
  head: () => pageHead({ title: CRON_TOOL_TITLE, description: CRON_TOOL_DESCRIPTION }),
  component: CronTool,
});

function CronTool() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: '/tools/cron/' });
  const [expression, setExpression] = useState(search.e ?? DEFAULT_EXPRESSION);
  const change = (next: string) => {
    setExpression(next);
    void navigate({
      search: { e: next === DEFAULT_EXPRESSION ? undefined : next },
      replace: true,
    });
  };
  const parsed = parseCron(expression);
  const gregaleExample = parsed.ok ? numericCron(parsed.cron) : '0 3 * * *';
  return (
    <>
      <header className="max-w-3xl">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-brand">Free tool</p>
        <h1 className="mt-4 text-balance text-5xl font-medium leading-tight tracking-tight sm:text-6xl">
          {CRON_TOOL_NAME}
        </h1>
        <p className="mt-5 text-pretty text-lg leading-relaxed text-muted-foreground">
          Paste a cron expression to read it in plain English and see when it runs next, in UTC or
          your own time zone. Or build one from a schedule. Then copy it in the form GitHub Actions,
          Kubernetes, Vercel, Cloudflare, AWS and other schedulers expect, because they do not all
          read cron the same way.
        </p>
      </header>

      <div className="mt-10 space-y-6">
        <CronExplainer value={expression} onChange={change} />
        <CronBuilder onBuild={change} />
      </div>

      <CronPageLinks pages={CRON_PAGES} title="Common cron expressions" />
      <CronSyntax />
      <SchedulerTable />
      <CronOnGregale expression={gregaleExample} />
      <CronReading />
      <CronFaq entries={CRON_TOOL_FAQ} />
    </>
  );
}

const FIELDS = [
  ['Minute', '0–59', '* , - /'],
  ['Hour', '0–23', '* , - /'],
  ['Day of month', '1–31', '* , - / ?'],
  ['Month', '1–12 or JAN–DEC', '* , - /'],
  ['Day of week', '0–6 or SUN–SAT (0 is Sunday)', '* , - / ?'],
] as const;

const OPERATORS = [
  ['*', 'Every value of the field', '* * * * * runs every minute'],
  [',', 'A list of values', '0 9,17 * * * runs at 09:00 and 17:00'],
  ['-', 'A range, both ends included', '0 9-17 * * * runs on the hour from 09:00 to 17:00'],
  ['/', 'A step through a range', '*/15 * * * * runs at :00, :15, :30 and :45'],
  ['?', 'Same as *, in the day fields', '0 0 ? * MON runs at midnight on Mondays'],
] as const;

function CronSyntax() {
  return (
    <section aria-labelledby="cron-syntax-title" className="mt-16">
      <h2 id="cron-syntax-title" className="text-3xl font-medium tracking-tight">
        Cron syntax
      </h2>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">
        A standard cron expression is five fields separated by spaces. A job runs when the minute,
        hour and month all match, and the day matches the day-of-month or day-of-week field.
      </p>
      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[32rem] text-left text-sm">
          <thead className="text-muted-foreground">
            <tr className="border-b border-border">
              <th scope="col" className="py-2 pr-4 font-medium">
                Field
              </th>
              <th scope="col" className="py-2 pr-4 font-medium">
                Allowed values
              </th>
              <th scope="col" className="py-2 font-medium">
                Characters
              </th>
            </tr>
          </thead>
          <tbody>
            {FIELDS.map(([field, values, characters]) => (
              <tr key={field} className="border-b border-border">
                <th scope="row" className="py-2 pr-4 font-medium">
                  {field}
                </th>
                <td className="py-2 pr-4">{values}</td>
                <td className="py-2 font-mono">{characters}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-8 overflow-x-auto">
        <table className="w-full min-w-[32rem] text-left text-sm">
          <thead className="text-muted-foreground">
            <tr className="border-b border-border">
              <th scope="col" className="py-2 pr-4 font-medium">
                Character
              </th>
              <th scope="col" className="py-2 pr-4 font-medium">
                Means
              </th>
              <th scope="col" className="py-2 font-medium">
                Example
              </th>
            </tr>
          </thead>
          <tbody>
            {OPERATORS.map(([character, means, example]) => (
              <tr key={character} className="border-b border-border">
                <th scope="row" className="py-2 pr-4 font-mono font-medium">
                  {character}
                </th>
                <td className="py-2 pr-4">{means}</td>
                <td className="py-2 font-mono text-[13px]">{example}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3 className="mt-10 text-xl font-medium tracking-tight">Macros</h3>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
        Linux cron, Kubernetes and Netlify accept these shortcuts. GitHub Actions and Gregale do
        not, so write the five fields there.
      </p>
      <ul className="mt-4 grid gap-2 font-mono text-sm sm:grid-cols-2">
        {Object.entries(CRON_MACROS).map(([macro, expression]) => (
          <li key={macro} className="flex justify-between gap-4 rounded-lg bg-muted px-3 py-2">
            <span>{macro}</span>
            <span className="text-muted-foreground">{expression}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function SchedulerTable() {
  return (
    <section aria-labelledby="cron-schedulers-title" className="mt-16">
      <h2 id="cron-schedulers-title" className="text-3xl font-medium tracking-tight">
        How schedulers differ
      </h2>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">
        The same five fields mean different things depending on where they run. Each row links to
        the platform’s own documentation.
      </p>
      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <thead className="text-muted-foreground">
            <tr className="border-b border-border">
              <th scope="col" className="py-2 pr-4 font-medium">
                Scheduler
              </th>
              <th scope="col" className="py-2 pr-4 font-medium">
                Time zone
              </th>
              <th scope="col" className="py-2 font-medium">
                Watch for
              </th>
            </tr>
          </thead>
          <tbody>
            {CRON_PLATFORMS.map((platform) => (
              <tr key={platform.id} className="border-b border-border align-top">
                <th scope="row" className="py-3 pr-4 font-medium">
                  <a
                    href={platform.docs}
                    {...(platform.docs.startsWith('/')
                      ? {}
                      : { target: '_blank', rel: 'noopener noreferrer' })}
                    className="hover:text-brand"
                  >
                    {platform.name}
                  </a>
                </th>
                <td className="py-3 pr-4 text-muted-foreground">{platform.timeZone}</td>
                <td className="py-3 text-muted-foreground">{platform.watch}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
