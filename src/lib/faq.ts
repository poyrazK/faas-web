import { freeApiExamples } from './compute-estimates.ts';
import { formatCatalogPrice, type CatalogPlan } from './plan-catalog-parser.ts';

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
      'Start on Free. Plan prices and included usage come from the platform catalog, listed on the pricing page.',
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
  return (
    `Gregale plans start free; paid plans from ${usd(cheapestPaidPlan(catalog).monthly)} a month. ` +
    `Compute is billed per GB-RAM-hour at ${usd(catalog.overagePerGbHour)} beyond each plan's allowance, with a spend cap.`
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
  return [
    {
      question: 'Is there a free plan?',
      answer:
        `Yes. ${free.name} costs ${usd(free.monthly)} and runs ${free.deployedApps} deployed ${free.deployedApps === 1 ? 'app' : 'apps'} ` +
        `with ${free.ramMb} MB of RAM and ${free.includedGbHours} GB-RAM-hours of compute a month. ` +
        `It stops at its included allowance instead of billing overage, so it never charges you.`,
    },
    {
      question: 'How is compute billed?',
      answer:
        `For one app instance without sidecars, multiply running hours by (configured MB + ${model.overheadMb} MB) ÷ 1,024. ` +
        `Gregale bills a ${free.ramMb} MB instance at ${model.meteredMb} MB. CPU is included. On paid plans, extra compute costs ` +
        `${usd(catalog.overagePerGbHour)} per GB-RAM-hour, up to a spend cap you control.`,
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
      question: 'How many API requests can I run on Gregale Free?',
      answer:
        `Free stops at ${free.includedGbHours} GB-RAM-hours of monthly compute. ` +
        (model.maxDailyRequestsAtExampleRate === null
          ? 'The allowance covers a full month for one instance. '
          : `At ${model.billedSecondsPerRequest} billed seconds per isolated request on one ${free.ramMb} MB instance, that works out to ${model.maxDailyRequestsAtExampleRate.toLocaleString('en-US')} requests a day over ${model.days} days with no other usage. `) +
        'Bursts can share running time. Background work uses more of the allowance.',
    },
    {
      question: `Will ${busy.requestsPerDay.toLocaleString('en-US')} API requests a day fit Gregale Free?`,
      answer:
        `At ${model.billedSecondsPerRequest} billed seconds per isolated request for ${model.days} days, a ${model.configuredMb} MB instance runs for ${busy.runningHours} hours. ` +
        `That uses ${busy.gbRamHours.toFixed(2)} GB-RAM-hours, ${busy.withinFreeCompute ? 'within' : 'above'} the ${free.includedGbHours} included on Free. ` +
        'Check outbound traffic and request timeouts separately.',
    },
    {
      question: 'Are builds charged?',
      answer:
        'No. Builds are free. Each plan includes build minutes per month, and deploying a ' +
        'prebuilt image uses none.',
    },
    {
      question: 'What does the cheapest paid plan cost?',
      answer:
        `${cheapest.name} costs ${usd(cheapest.monthly)} a month for up to ${cheapest.deployedApps} ` +
        `deployed apps with ${cheapest.ramMb} MB of RAM each and ${cheapest.includedGbHours} ` +
        'included GB-RAM-hours.',
    },
    {
      question: 'Do prices include tax?',
      answer:
        'Prices are monthly in US dollars, before tax. The billing provider adds any sales tax ' +
        'or VAT that applies where you live at checkout.',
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
