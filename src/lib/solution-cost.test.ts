import { describe, expect, it } from 'vitest';
import { ARTICLES } from './articles';
import { monthlyCompute } from './compute-estimates';
import { FEATURES } from './features';
import { PLAN_CATALOG } from './plan-catalog';
import { databaseHoursPerDay, memoryLabel, startingSpendCap } from './plan-fit';
import { SOLUTIONS, solutionMarkdown } from './solutions';
import account from '../../content/docs/account.md?raw';
import agentBudget from '../../content/docs/agent-budget.md?raw';
import apiKeys from '../../content/docs/api-keys.md?raw';
import throttle from '../../content/docs/edge-rate-limits.md?raw';
import eventDriven from '../../content/docs/event-driven.md?raw';
import logs from '../../content/docs/logs.md?raw';
import keepWarm from '../../content/docs/scale-to-zero-keep-warm.md?raw';

const paid = PLAN_CATALOG.plans.filter((plan) => plan.monthly > 0);
const [hobby, pro, scale] = paid;
const priced = SOLUTIONS.filter((solution) => solution.cost);

const cost = (slug: string) => SOLUTIONS.find((solution) => solution.slug === slug)!.cost!;
const holds = (slug: string) => cost(slug).plans.map((row) => row.holds);
const flat = (text: string) => text.replace(/\s+/g, ' ');
const allMonth = (memoryMb: number) => monthlyCompute(memoryMb, 24 * 3600).usage;

describe('what a solution costs a team', () => {
  it('names the paid plans on each of these pages, in its own words', () => {
    expect(priced.map((solution) => solution.slug).sort()).toEqual([
      'ai-built-apps',
      'ai-coding-agent-guardrails',
      'b2b-saas',
      'chat-bots',
      'multi-service-networking',
      'safe-production-deploys',
      'security-questionnaire',
      'shopify-apps',
    ]);
    const names = paid.map((plan) => plan.name);
    for (const { slug, cost: entry } of priced) {
      expect(
        entry!.plans.map((row) => row.plan),
        slug
      ).toEqual(names);
      expect(names, slug).toContain(entry!.plan);
    }
    const texts = priced.flatMap(({ cost: entry }) => [entry!.heading, entry!.intro, entry!.note]);
    expect(new Set(texts).size).toBe(texts.length);
  });

  it('shows prices and seats from the plan catalog in the Markdown copy', () => {
    const articles = new Map(ARTICLES.map((article) => [article.slug, article]));
    for (const solution of priced) {
      const md = solutionMarkdown(solution, articles, 'https://gregale.dev', PLAN_CATALOG);
      expect(md).toContain(`## ${solution.cost!.heading}`);
      expect(md).toContain('| $10 | up to 10 |');
      expect(md).toContain('| $30 | up to 50 |');
      expect(md).toContain('| $99 | up to 200 |');
      expect(md.split('(recommended)')).toHaveLength(2);
      expect(md).toContain('Team organizations are in beta.');
    }
    expect(flat(account)).toContain('Hobby seats 10 members, Pro 50 and Scale 200.');
  });

  it('gives the database hours that each allowance holds', () => {
    const hours = paid.map(databaseHoursPerDay);
    expect(hours).toEqual([3, 10, 24]);
    for (const slug of ['b2b-saas', 'ai-built-apps', 'shopify-apps']) {
      const rows = holds(slug);
      expect(rows[0], slug).toContain(`awake about ${hours[0]} hours a day`);
      expect(rows[1], slug).toContain(`${pro.postgres!.databases} databases`);
      expect(rows[1], slug).toContain(`awake about ${hours[1]} hours a day`);
      expect(rows[2], slug).toContain(`${scale.postgres!.databases} databases`);
      expect(rows[2], slug).toContain('awake all day');
    }
    const page = FEATURES.find((feature) => feature.slug === 'managed-postgres')!;
    expect(page.limits!.join(' ')).toContain(
      `about ${hours[0]} hours a day on Hobby, about ${hours[1]} hours a day on Pro and all day on Scale`
    );
    expect(page.faq[0].answer).toContain(`Pro, $${pro.monthly} a month`);
    expect(page.faq[0].answer).toContain(`Scale, $${scale.monthly} a month`);
  });

  it('matches the plan limits for apps, memory and previews', () => {
    paid.forEach((plan, i) => {
      const memory = `with up to ${memoryLabel(plan.ramMb)} each.`;
      expect(holds('multi-service-networking')[i]).toContain(
        `${plan.deployedApps} services ${memory} ${plan.previewEnvironments} pull requests`
      );
      expect(holds('chat-bots')[i]).toContain(`${plan.deployedApps} apps ${memory}`);
      for (const slug of ['safe-production-deploys', 'ai-coding-agent-guardrails']) {
        expect(holds(slug)[i], slug).toContain(
          `${plan.previewEnvironments} pull request previews at a time`
        );
      }
    });
  });

  it('matches the limits in the guides', () => {
    const agents = holds('ai-coding-agent-guardrails');
    expect(flat(apiKeys)).toContain('10 on Hobby, 50 on Pro and 200 on Scale');
    [10, 50, 200].forEach((keys, i) => expect(agents[i]).toContain(`${keys} API keys`));
    paid.forEach((plan, i) => {
      const budget = startingSpendCap(PLAN_CATALOG, plan) / 2;
      expect(agentBudget).toContain(`| ${plan.name} | $${budget} a month |`);
      expect(agents[i]).toContain(`An agent may add $${budget} a month`);
    });

    expect(throttle).toContain('| Buckets per rule | 100 | 1000 | 5000 | 10000 |');
    ['1,000', '5,000', '10,000'].forEach((customers, i) =>
      expect(holds('b2b-saas')[i]).toContain(`counts up to ${customers} `)
    );

    expect(flat(eventDriven)).toContain('Hobby 1,200, Pro 3,000, Scale 6,000');
    expect(eventDriven).toContain('| Delivery attempts before the dead letter | 3 | 10 | 25 |');
    ['1,200', '3,000', '6,000'].forEach((webhooks, i) =>
      expect(holds('shopify-apps')[i]).toContain(`${webhooks} webhooks a minute`)
    );

    paid.forEach((plan, i) => {
      const days = [7, 30, 90][i];
      expect(logs).toContain(`| ${plan.name} | ${days} days |`);
      for (const slug of ['safe-production-deploys', 'security-questionnaire']) {
        expect(holds(slug)[i], slug).toContain(`go back ${days} days`);
      }
    });
    expect(flat(keepWarm)).toContain('Hobby can keep 1 instance warm');
  });

  it('calculates the examples from the plan catalog', () => {
    const three = 3 * allMonth(512);
    const extra = three - pro.includedGbHours;
    const bill = pro.monthly + extra * PLAN_CATALOG.overagePerGbHour;
    const services = cost('multi-service-networking').note;
    expect(services).toContain(`${Math.round(three).toLocaleString('en-US')} GB-RAM-hours`);
    expect(services).toContain(`$${bill.toFixed(2)}: the price of $${pro.monthly}`);
    expect(services).toContain(`${Math.round(extra)} hours above`);

    expect(cost('b2b-saas').note).toContain(`${Math.round(2 * allMonth(512))} of the 1,000`);

    const cap = startingSpendCap(PLAN_CATALOG, pro);
    expect(cost('ai-coding-agent-guardrails').note).toContain(
      `$${cap} above the price, so plan and compute stop at $${pro.monthly + cap}`
    );

    // Forty messages a day that keep the bot awake for a full minute each.
    const { hours, usage } = monthlyCompute(256, 40 * 60);
    expect(cost('chat-bots').note).toContain(`${hours} hours in a month`);
    expect(cost('chat-bots').note).toContain(
      `about ${Math.round(usage)} of the ${hobby.includedGbHours} GB-RAM-hours`
    );
    const bots = SOLUTIONS.find((solution) => solution.slug === 'chat-bots')!;
    expect(bots.faq[0].answer).toContain(`about ${Math.round(allMonth(256))} GB-RAM-hours`);
    expect(allMonth(256)).toBeLessThan(hobby.includedGbHours);
  });
});
