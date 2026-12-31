import { Link } from '@tanstack/react-router';
import { ArrowRight } from 'iconoir-react';
import { PLAN_CATALOG } from '@/lib/plan-catalog';
import { teamPlan } from '@/lib/plan-fit';

const PRO = teamPlan(PLAN_CATALOG);
const SCALE = PLAN_CATALOG.plans[PLAN_CATALOG.plans.length - 1];

const POINTS = [
  {
    title: 'The whole backend in one place',
    body: 'APIs, Postgres, file storage, a cache and scheduled jobs share one account and one bill. Your team learns one tool, and new people need one login.',
    doc: 'postgres',
    label: 'Add Postgres to an app',
  },
  {
    title: 'Releases that stop themselves',
    body: 'A new version starts with 1% of your traffic. It moves up while it stays healthy, and goes back on its own if it starts to return errors.',
    doc: 'rollouts',
    label: 'How a release moves up',
  },
  {
    title: 'A virtual machine for every app',
    body: 'Each running copy has its own Firecracker microVM with its own kernel. It shares neither with your other apps nor with other customers.',
    doc: 'security',
    label: 'How apps are kept apart',
  },
  {
    title: 'A running copy of every pull request',
    body: `Reviewers open the change at its own address before you merge. ${PRO.name} runs ${PRO.previewEnvironments} of these at a time, ${SCALE.name} runs ${SCALE.previewEnvironments}.`,
    doc: 'preview-environments',
    label: 'Set up previews',
  },
];

/** What a team gets, in the order the product is sold: one place, safe releases, a VM per app. */
export function TeamValue() {
  return (
    <section
      id="teams"
      aria-labelledby="teams-title"
      className="relative scroll-mt-24 border-t border-border"
    >
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
        <h2
          id="teams-title"
          className="max-w-[40rem] text-balance text-[40px] font-medium leading-[1.05] tracking-[-0.02em] text-foreground sm:text-[52px]"
        >
          For teams that ship a product, not servers.
        </h2>
        <div className="mt-10 grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2 lg:mt-12">
          {POINTS.map((point) => (
            <div key={point.title} className="flex flex-col bg-card p-6 sm:p-8">
              <h3 className="text-xl font-medium tracking-tight text-foreground">{point.title}</h3>
              <p className="mt-3 flex-1 text-pretty leading-relaxed text-muted-foreground">
                {point.body}
              </p>
              <Link
                to="/docs/$slug"
                params={{ slug: point.doc }}
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-brand underline-offset-4 hover:underline"
              >
                {point.label}
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
