import { useState } from 'react';

const head = 'f72c410';
const scenarios = [
  {
    label: 'Earlier build',
    commit: 'a5e129b',
    status: 'Wait for the new build',
    detail:
      'The URL still serves the previous commit. Wait for the preview check on the latest push before testing.',
  },
  {
    label: 'Current build',
    commit: head,
    status: 'Ready for human review',
    detail:
      'All preview workloads are live at the PR head. Test the change. The production job still needs its own approval.',
  },
  {
    label: 'Bot PR skipped',
    commit: null,
    status: 'No preview to review',
    detail:
      'A bot opened this PR. Ask a maintainer to check preview eligibility. A neutral check does not confirm a build.',
  },
];

export function PreviewReviewExample() {
  const [selected, setSelected] = useState(scenarios[0]);
  return (
    <section
      id="preview-review"
      aria-labelledby="preview-review-title"
      className="my-9 scroll-mt-24 overflow-hidden rounded-2xl border border-border bg-card text-sm text-card-foreground"
    >
      <div className="p-5 sm:p-6">
        <p className="mb-2 font-mono text-xs text-muted-foreground">Example · shop-api · PR #42</p>
        <h2 id="preview-review-title" className="text-2xl font-medium tracking-tight">
          Which preview should I review?
        </h2>
        <div role="group" aria-label="Preview scenario" className="mt-4 flex flex-wrap gap-2">
          {scenarios.map((scenario) => (
            <button
              type="button"
              key={scenario.label}
              aria-pressed={scenario === selected}
              onClick={() => setSelected(scenario)}
              className="rounded-full border border-border px-3.5 py-2 font-medium hover:border-brand focus-visible:outline-brand aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background"
            >
              {scenario.label}
            </button>
          ))}
        </div>
      </div>
      <div
        role="status"
        aria-atomic="true"
        className="border-t border-border bg-muted/40 p-5 sm:p-6"
      >
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-[1fr_1fr_2fr]">
          <div>
            <dt className="text-xs text-muted-foreground">PR head</dt>
            <dd className="mt-1 font-mono">{head}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Live commit</dt>
            <dd className="mt-1 font-mono">{selected.commit ?? 'None'}</dd>
          </div>
          <div className="col-span-2 min-w-0 sm:col-span-1">
            <dt className="text-xs text-muted-foreground">Preview URL</dt>
            <dd className="mt-1 font-mono wrap-anywhere">
              {selected.commit ? 'pr-42-shop-api.gregale.app' : 'None'}
            </dd>
          </div>
        </dl>
        <p className="mt-5 text-base font-medium">{selected.status}</p>
        <p className="mt-1 leading-relaxed text-muted-foreground">{selected.detail}</p>
      </div>
    </section>
  );
}
