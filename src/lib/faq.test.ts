import { describe, expect, it } from 'vitest';
import { faqJsonLd, LANDING_FAQ, pricingFaq, pricingJsonLd } from './faq';
import { PLAN_CATALOG, formatPlanPrice } from './plan-catalog';
import postgres from '../../content/docs/postgres.md?raw';
import usageLimits from '../../content/docs/postgres-usage-limits.md?raw';

describe('pricing FAQ', () => {
  it('quotes the generated catalog rather than fixed figures', () => {
    const text = pricingFaq(PLAN_CATALOG)
      .map((entry) => entry.answer)
      .join(' ');
    const [free, hobby] = PLAN_CATALOG.plans;
    expect(text).toContain(`${free.includedGbHours} GB-RAM-hours`);
    expect(text).toContain(`${formatPlanPrice(PLAN_CATALOG.overagePerGbHour)} per GB-RAM-hour`);
    expect(text).toContain(`${hobby.name} costs ${formatPlanPrice(hobby.monthly)} a month`);
  });

  it('says how long a database can be awake, as the database guides do', () => {
    const { answer } = pricingFaq(PLAN_CATALOG).find((entry) => /database/.test(entry.question))!;
    expect(answer).toContain(
      'about 3 hours a day on Hobby, about 10 hours a day on Pro and all day on Scale.'
    );
    const limits = usageLimits.replace(/\s+/g, ' ');
    expect(limits).toContain('databases are suspended until the 1st of next month or an upgrade');
    expect(limits).toContain('databases keep running up to twice the allowance');
    expect(limits).toContain(
      'Overage is off by default on Hobby and Pro, and on by default on Scale'
    );
    expect(postgres.replace(/\s+/g, ' ')).toContain('by default after 2 minutes without activity');
  });

  it('offers every catalog plan at its catalog price', () => {
    const ld = pricingJsonLd(PLAN_CATALOG, 'https://gregale.dev');
    expect(ld.offers.map((offer) => [offer.name, Number(offer.price)])).toEqual(
      PLAN_CATALOG.plans.map((plan) => [plan.name, plan.monthly])
    );
  });
});

describe('faqJsonLd', () => {
  it('maps each entry to a schema.org Question with its visible answer', () => {
    const ld = faqJsonLd(LANDING_FAQ);
    expect(ld['@type']).toBe('FAQPage');
    expect(ld.mainEntity).toHaveLength(LANDING_FAQ.length);
    expect(ld.mainEntity[0]).toEqual({
      '@type': 'Question',
      name: LANDING_FAQ[0].question,
      acceptedAnswer: { '@type': 'Answer', text: LANDING_FAQ[0].answer },
    });
  });
});
