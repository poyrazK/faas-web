import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PLAN_CATALOG } from './plan-catalog';

const SLUGS = [
  'best-sandbox-for-ai-agents',
  'ai-agent-sandbox-pricing',
  'e2b-alternatives',
  'run-claude-code-codex-in-cloud-sandbox',
];

/** Prettier pads table cells, so compare with runs of spaces collapsed. */
const flat = (path: string) => readFileSync(path, 'utf8').replace(/ +/g, ' ');
const article = (slug: string) => flat(`content/articles/${slug}.md`);
const beta = flat('content/docs/sandbox-beta.md');

describe('sandbox articles', () => {
  it('computes the Gregale costs from the plan catalog', () => {
    const [free, hobby, pro, scale] = PLAN_CATALOG.plans;
    const pricing = article('ai-agent-sandbox-pricing');
    const rate = 0.05;
    expect(beta).toContain('(256 MB floor, plus 8 MB)');
    expect(beta.replace(/\s+/g, ' ')).toContain('then at $0.05 per GB-hour');

    const gb = (1024 + 8) / 1024;
    const month = (plan: typeof hobby, hours: number) =>
      plan.monthly + Math.max(0, hours * gb - plan.includedGbHours) * rate;
    expect(pricing).toContain(`| $${(gb * rate).toFixed(4)} | $${(gb * rate).toFixed(4)} |`);
    expect(pricing).toContain(`| Gregale Hobby | **$${month(hobby, 250).toFixed(2)}** |`);
    expect(pricing).toContain(`| Gregale Pro | **$${month(pro, 2000).toFixed(2)}** |`);
    expect(pricing).toContain(
      `Free ${free.includedGbHours} GB-hours, Hobby $${hobby.monthly} with ` +
        `${hobby.includedGbHours}, Pro $${pro.monthly} with ` +
        pro.includedGbHours.toLocaleString('en-US')
    );
    expect(pricing).toContain(`Scale is $${scale.monthly} and allows 20`);
  });

  it('computes the other vendors’ hourly costs from the rates it lists', () => {
    const pricing = article('ai-agent-sandbox-pricing');
    // CPU $ an hour for one vCPU, memory and disk $ an hour, CPU billed only when busy.
    const vendors: [string, number, number, boolean][] = [
      ['E2B', 0.0504, 0.0162, false],
      ['Daytona', 0.0504, 0.0162, false],
      ['Modal', 0.1419 / 2, 0.024, false],
      ['Vercel Sandbox', 0.128, 2 * 0.0212, true],
      ['Cloudflare Sandbox', 0.072, 6 * 0.009 + 12 * 0.000252, true],
      ['Fly.io Sprites', 0.0385, 0.021875, true],
    ];
    for (const [name, cpu, fixed, activeOnly] of vendors) {
      const row = pricing.split('\n').find((line) => line.startsWith(`| **${name}**`)) ?? '';
      const shown = [...row.matchAll(/\$(\d\.\d+)/g)].map((match) => Number(match[1]));
      expect(shown, name).toHaveLength(2);
      expect(shown[0], name).toBeCloseTo(cpu + fixed, 3);
      expect(shown[1], name).toBeCloseTo(cpu * (activeOnly ? 0.1 : 1) + fixed, 3);
    }
  });

  it('quotes the plan limits the sandbox beta guide states', () => {
    expect(beta).toContain(
      '| Sessions running at once (shared with agent runs) | 1 | 2 | 5 | 20 |'
    );
    expect(beta).toContain('| Session RAM | 1 GB | 1 GB | 2 GB | 4 GB |');
    expect(beta).toContain('| Longest session lifetime | 30 min | 1 h | 4 h | 24 h |');
    expect(beta).toContain('| Longest command | 5 min | 5 min | 30 min | 60 min |');
    const setup = article('run-claude-code-codex-in-cloud-sandbox');
    for (const row of ['1 | 1 GB | 30 minutes', '2 | 1 GB | 1 hour', '5 | 2 GB | 4 hours']) {
      expect(setup).toContain(`| ${row} |`);
    }
    const skill = flat('public/.well-known/agent-skills/gregale-sandbox/SKILL.md');
    expect(skill).toContain('| Pro | 5 | 2 GB | 4 h | 30 min |');
    expect(skill).toContain('| Scale | 20 | 4 GB | 24 h | 60 min |');
  });

  it.each(SLUGS)('%s says who wrote it and claims no speed target', (slug) => {
    expect(article(slug)).toContain('_Gregale publishes this page');
    // The sub-200 ms start is a goal, not a result.
    expect(article(slug)).not.toMatch(/200 ?ms|0\.2 seconds|fastest/i);
  });
});
