import { Markdown } from '@/components/docs/markdown';
import { articleDate } from '@/lib/collection-meta';
import type { ProductionRun } from '@/lib/production-run';

/** A dated production run on a feature or solution page: `src/lib/production-run.ts`. */
export function ProductionRunSection({ run }: { run: ProductionRun }) {
  return (
    <section aria-labelledby="proof-title" className="mt-12 border-t border-border pt-10">
      <h2 id="proof-title" className="scroll-mt-28 text-2xl font-medium tracking-tight sm:text-3xl">
        From a production run
      </h2>
      <p className="mt-3 text-pretty leading-relaxed text-muted-foreground">
        <time dateTime={run.ranOn} className="font-medium text-foreground">
          {articleDate(run.ranOn)}.
        </time>{' '}
        {run.intro}
      </p>
      {run.output ? (
        <div className="mt-5">
          <Markdown source={`\`\`\`${run.language ?? 'text'}\n${run.output}\n\`\`\``} />
        </div>
      ) : null}
      <dl className="mt-6 divide-y divide-border rounded-2xl border border-border">
        {run.results.map((row) => (
          <div
            key={row.label}
            className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-5 py-3.5"
          >
            <dt className="text-sm text-muted-foreground sm:text-base">{row.label}</dt>
            <dd className="font-medium">{row.value}</dd>
          </div>
        ))}
      </dl>
      {run.note ? <p className="mt-4 text-sm text-muted-foreground">{run.note}</p> : null}
    </section>
  );
}
