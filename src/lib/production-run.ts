/**
 * One dated run on production, shown on `/features/<slug>` and
 * `/solutions/<slug>`. Re-run it before changing a number.
 *
 * Loaded by `scripts/prerender.mjs` with plain Node: no JSX, no `?raw`.
 */
export interface ProductionResult {
  label: string;
  value: string;
}

export interface ProductionRun {
  /** The day we ran it, as YYYY-MM-DD. */
  ranOn: string;
  intro: string;
  language?: string;
  output?: string;
  results: readonly ProductionResult[];
  note?: string;
}

/** Markdown section matching `ProductionRunSection`. */
export function productionRunMarkdown(proof: ProductionRun): string {
  return [
    `## From a production run on ${proof.ranOn}`,
    proof.intro,
    ...(proof.output ? [`\`\`\`${proof.language ?? 'text'}\n${proof.output}\n\`\`\``] : []),
    proof.results.map((row) => `- ${row.label}: ${row.value}`).join('\n'),
    ...(proof.note ? [proof.note] : []),
  ].join('\n\n');
}
