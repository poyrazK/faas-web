import { freeApiExamples } from './compute-estimates.ts';
import { formatCatalogPrice, type CatalogPlan } from './plan-catalog-parser.ts';
import {
  PLAN_MEMBERS,
  breakEvenGbHours,
  databaseHoursPerDay,
  startingSpendCap,
  teamPlan,
  teamPlanHolds,
} from './plan-fit.ts';

/**
 * Question-and-answer copy shown on public pages, kept in plain TypeScript.
 *
 * Two readers need the same strings: the page components that render them,
 * and `scripts/prerender.mjs`, which writes them out as schema.org `FAQPage`
 * structured data. Google only honours FAQ markup whose answers match the
 * visible page, so the text lives here once rather than being restated in the
 * build script. Nothing in this file may import JSX or a Vite-only module
 * (`?raw`): the prerender script loads it with plain Node.
 */

export interface FaqEntry {
  question: string;
  answer: string;
}

interface Catalog {
  currency: string;
  overagePerGbHour: number;
  plans: CatalogPlan[];
}

/** Landing page "A few practical questions", in display order. */
export const LANDING_FAQ = [
  {
    question: 'Can I start using Gregale today?',
    answer:
      'Yes. Sign up, deploy from your terminal or GitHub, and your API is live on a Gregale URL with TLS.',
  },
  {
    question: 'What stays in my application?',
    answer:
      'Your business logic, user authorization and data-isolation rules. You also handle effects in external systems, including duplicate requests where needed.',
  },
  {
    question: 'Does my application have to run all the time?',
    answer:
      'No. About a second after its last request, an idle app pauses and stops being billed, and the next request resumes it in milliseconds. The idle timeout depends on the plan. A parked app restores a snapshot or starts cold. Apps doing background work, and long-running workers, keep running while they work.',
  },
  {
    question: 'What does it cost?',
    answer:
      'You pay a monthly price that includes compute, Postgres and pull request previews. Past the included compute you pay for what you use, up to a spend cap you set. We recommend Pro for a team in production. You can try one app on Free.',
  },
] as const satisfies readonly FaqEntry[];

/** The cheapest paid plan, by monthly price. Shared by the FAQ and the page's
 * meta description so the two cannot quote different plans. */
export function cheapestPaidPlan(catalog: Catalog): CatalogPlan {
  const paid = catalog.plans.slice(1);
  return paid.reduce((low, plan) => (plan.monthly < low.monthly ? plan : low), paid[0]);
}

/** The pricing page's meta description, which its Markdown copy also opens with. */
export function pricingDescription(catalog: Catalog): string {
  const usd = (amount: number) => formatCatalogPrice(amount, catalog.currency);
  const paid = catalog.plans.filter((plan) => plan.monthly > 0);
  return (
    `Gregale plans cost ${usd(cheapestPaidPlan(catalog).monthly)} to ${usd(Math.max(...paid.map((plan) => plan.monthly)))} a month and include compute, ` +
    `Postgres and pull request previews. More compute is ${usd(catalog.overagePerGbHour)} per GB-RAM-hour, up to your spend cap.`
  );
}

/**
 * Pricing page questions. Every number is read from the generated plan
 * catalog (`content/docs/plans.md`), so a price change cannot leave a stale
 * figure in the copy or in the structured data.
 */
export function pricingFaq(catalog: Catalog): FaqEntry[] {
  const usd = (amount: number) => formatCatalogPrice(amount, catalog.currency);
  const [free] = catalog.plans;
  const cheapest = cheapestPaidPlan(catalog);
  const model = freeApiExamples(free);
  const busy = model.examples.at(-1)!;
  const paid = catalog.plans.filter((plan) => plan.monthly > 0);
  const team = teamPlan(catalog);
  const largest = catalog.plans[catalog.plans.length - 1];
  return [
    {
      question: 'Which plan should a team choose?',
      answer:
        `We recommend ${team.name} for a team in production. It costs ${usd(team.monthly)} a month for ${teamPlanHolds(catalog)}. ` +
        `${cheapest.name} costs ${usd(cheapest.monthly)} a month and fits one product with a few small services. ` +
        `${largest.name} raises every limit, and costs less than ${team.name} once you use more than about ` +
        `${breakEvenGbHours(catalog, team, largest).toLocaleString('en-US')} GB-RAM-hours a month.`,
    },
    {
      question: 'Do you charge per person?',
      answer:
        `No. The price covers the whole organization: up to ${paid.map((plan) => `${PLAN_MEMBERS[plan.name]} people on ${plan.name}`).join(', ')}. ` +
        'Create the organization first and choose the plan for it, because a personal account cannot have other members.',
    },
    {
      question: 'How is compute billed?',
      answer:
        `For one app instance without sidecars, multiply running hours by (configured MB + ${model.overheadMb} MB) ÷ 1,024. ` +
        `Gregale bills a ${free.ramMb} MB instance at ${model.meteredMb} MB. CPU is included. On paid plans, extra compute costs ` +
        `${usd(catalog.overagePerGbHour)} per GB-RAM-hour, up to a spend cap you control.`,
    },
    {
      question: 'What happens when we use more than the plan includes?',
      answer:
        `Extra compute is billed at ${usd(catalog.overagePerGbHour)} per GB-RAM-hour until you reach your spend cap. ` +
        `The cap starts at ${paid.map((plan) => `${usd(startingSpendCap(catalog, plan))} on ${plan.name}`).join(', ')}, and you can change it. ` +
        'At the cap your apps stop and new requests get an error, so the bill cannot grow further. Set an alert before that point.',
    },
    {
      question: 'How long can our database be awake?',
      answer:
        `One small database can be awake ${paid
          .map((plan) => {
            const hours = databaseHoursPerDay(plan);
            return hours === 24
              ? `all day on ${plan.name}`
              : `about ${hours} hours a day on ${plan.name}`;
          })
          .join(', ')
          .replace(/, ([^,]*)$/, ' and $1')}. ` +
        'Your databases share that time, and one that needs more power uses it faster. ' +
        'A database sleeps after 2 minutes without activity, and sleeping uses no time. ' +
        'If the time runs out, your databases stop until the 1st of the next month or until you upgrade, and they keep their data. ' +
        `With database overage on, they can run for up to twice the included time. Overage is billed, and it is on from the start on ${largest.name}.`,
    },
    {
      question: 'Can we change the plan later?',
      answer:
        'Yes. An upgrade starts as soon as the payment for the rest of the month goes through. ' +
        'A downgrade starts at the end of the billing period, once your apps, databases and files fit the smaller plan.',
    },
    {
      question: 'Do I pay while my app is idle?',
      answer:
        'No. About a second after its last request, an idle app pauses and billing stops; the ' +
        'next request can resume it in memory. The idle timeout depends on the plan. ' +
        'A parked app restores a snapshot or starts cold. ' +
        'An app doing background work keeps running, and billed, while it works.',
    },
    {
      question: 'Are builds charged?',
      answer:
        'No. Builds are free. Each plan includes build minutes per month, and deploying a ' +
        'prebuilt image uses none.',
    },
    {
      question: 'Do prices include tax?',
      answer:
        'Prices are monthly in US dollars, before tax. The billing provider adds any sales tax ' +
        'or VAT that applies where you live at checkout.',
    },
    {
      question: 'Is there a free plan?',
      answer:
        `Yes, for a trial. ${free.name} runs ${free.deployedApps} deployed ${free.deployedApps === 1 ? 'app' : 'apps'} ` +
        `with ${free.ramMb} MB of RAM and ${free.includedGbHours} GB-RAM-hours of compute a month. ` +
        'It stops there instead of billing you. ' +
        (model.maxDailyRequestsAtExampleRate === null
          ? 'That covers a full month for one instance.'
          : `At ${model.billedSecondsPerRequest} billed seconds per isolated request, that is ${model.maxDailyRequestsAtExampleRate.toLocaleString('en-US')} requests a day. ` +
            `${busy.requestsPerDay.toLocaleString('en-US')} a day would use ${busy.gbRamHours.toFixed(2)} GB-RAM-hours, ${busy.withinFreeCompute ? 'within' : 'above'} the allowance.`),
    },
  ];
}

/** schema.org `FAQPage` for a list of entries. */
export function faqJsonLd(entries: readonly FaqEntry[]) {
  return {
    '@type': 'FAQPage',
    mainEntity: entries.map((entry) => ({
      '@type': 'Question',
      name: entry.question,
      acceptedAnswer: { '@type': 'Answer', text: entry.answer },
    })),
  };
}

/** schema.org `SoftwareApplication` carrying one `Offer` per plan. */
export function pricingJsonLd(catalog: Catalog, siteUrl: string) {
  return {
    '@type': 'SoftwareApplication',
    // Same node as the home page's, so the offers attach to one product.
    '@id': `${siteUrl}/#software`,
    publisher: { '@id': `${siteUrl}/#org` },
    name: 'Gregale',
    applicationCategory: 'DeveloperApplication',
    operatingSystem: 'Linux',
    url: `${siteUrl}/`,
    offers: catalog.plans.map((plan) => ({
      '@type': 'Offer',
      name: plan.name,
      price: plan.monthly.toFixed(2),
      priceCurrency: catalog.currency,
      url: `${siteUrl}/pricing`,
      // No priceSpecification: Google's software-app parser rejects a
      // UnitPriceSpecification there ("invalid object type", Rich Results
      // Test 2026-11-24). The billing period is stated in plain text instead.
      description: `${plan.name} plan, billed monthly, before tax`,
    })),
  };
}
