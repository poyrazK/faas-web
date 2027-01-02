import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PLAN_CATALOG, formatPlanPrice } from './plan-catalog';
import { ARTICLES } from './articles';
import { findDoc } from './docs-manifest';
import { FEATURE_VENDORS, vendorsForFeature } from './feature-vendors';
import {
  FEATURES,
  FEATURES_DESCRIPTION,
  FEATURES_TITLE,
  findFeature,
  featureMarkdown,
  FEATURE_SECTIONS,
} from './features';
import { RESEARCH_PUBLICATIONS } from './research';

describe('features catalog', () => {
  it('defines all 52 feature pages with unique slugs and required fields', () => {
    expect(FEATURES).toHaveLength(52);
    expect(FEATURES_TITLE).toBe('Features');
    expect(FEATURES_DESCRIPTION.length).toBeGreaterThan(20);

    const slugs = new Set(FEATURES.map((feature) => feature.slug));
    expect(slugs.size).toBe(52);

    const articleSlugs = new Set(ARTICLES.map((article) => article.slug));
    const researchSlugs = new Set(RESEARCH_PUBLICATIONS.map((pub) => pub.slug));

    for (const feature of FEATURES) {
      expect(findFeature(feature.slug)).toBe(feature);
      expect(feature.title.trim().length).toBeGreaterThan(0);
      expect(feature.headline.trim().length).toBeGreaterThan(0);
      expect(feature.summary.trim().length).toBeGreaterThan(0);
      expect(feature.overview.trim().length).toBeGreaterThan(0);
      expect(feature.codeTitle.trim().length).toBeGreaterThan(0);
      expect(feature.codeSnippet.trim().length).toBeGreaterThan(0);
      expect(feature.updatedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(feature.highlights.length).toBeGreaterThanOrEqual(3);
      if (feature.lead) expect(feature.comparison).toBeUndefined();
      else expect(feature.comparison!.length).toBeGreaterThanOrEqual(3);
      expect(feature.faq.length).toBeGreaterThanOrEqual(2);
      expect(feature.docSlugs.length).toBeGreaterThanOrEqual(1);
      expect(feature.articleSlugs.length).toBeGreaterThanOrEqual(1);

      for (const doc of feature.docSlugs) {
        expect(findDoc(doc.slug), `${feature.slug}: missing doc ${doc.slug}`).toBeDefined();
      }
      for (const slug of feature.articleSlugs) {
        expect(articleSlugs.has(slug), `${feature.slug}: missing article ${slug}`).toBe(true);
      }
      for (const slug of feature.researchSlugs ?? []) {
        expect(researchSlugs.has(slug), `${feature.slug}: missing research ${slug}`).toBe(true);
      }
      for (const entry of feature.faq) {
        // FAQ JSON-LD tests forbid raw backticks in structured FAQ answers.
        expect(entry.question).not.toContain('`');
        expect(entry.answer).not.toContain('`');
      }

      const combined = JSON.stringify(feature).toLowerCase();
      expect(combined).not.toContain('open source');
      expect(combined).not.toContain('open-source');
      expect(combined).not.toContain('/solutions');
    }
  });

  it('gives every product and overview page a problem, a dated run, limits and alternatives', () => {
    const pages = FEATURES.filter((feature) => feature.group);
    expect(pages).toHaveLength(44);
    for (const feature of pages) {
      expect(feature.problem?.length, feature.slug).toBeGreaterThan(80);
      expect(feature.limits?.length, feature.slug).toBeGreaterThanOrEqual(3);
      expect(feature.elsewhere?.length, feature.slug).toBeGreaterThanOrEqual(2);
      expect(feature.proof?.results.length, feature.slug).toBeGreaterThanOrEqual(3);
      expect(feature.proof!.ranOn <= feature.updatedOn, feature.slug).toBe(true);
      expect(feature.summary.length, feature.slug).toBeLessThanOrEqual(160);

      const md = featureMarkdown(feature, 'https://gregale.dev');
      expect(md).toContain(`## The problem\n\n${feature.problem}`);
      expect(md).toContain(`## From a production run on ${feature.proof!.ranOn}`);
      expect(md).toContain('## Limits');
      expect(md).toContain('## When something else fits better');
    }
  });

  it('opens a page with a lead with its name and measured results, and a real console picture', () => {
    const pages = FEATURES.filter((feature) => feature.lead);
    expect(pages.map((feature) => feature.slug).sort()).toEqual([
      'ai-gateway',
      'alerts',
      'autoscaling',
      'costs-by-app',
      'custom-domains',
      'database-branches',
      'deployments',
      'docker-compose-projects',
      'docker-images',
      'environments',
      'error-tracking-and-logs',
      'feature-flags',
      'firecracker-scale-to-zero',
      'functions',
      'gradual-releases',
      'internal-tools',
      'managed-postgres',
      'metrics-and-logs',
      'object-storage',
      'one-platform',
      'private-services',
      'pull-request-previews',
      'recover-deleted-data',
      'redis-compatible-cache',
      'release-debugging',
      'reliability',
      'scheduled-tasks',
      'secrets-and-keys',
      'teams',
      'tested-backups',
    ]);
    for (const feature of pages) {
      const { facts, picture, planNote } = feature.lead!;
      expect(feature.headline.startsWith(`${feature.title}:`), feature.slug).toBe(true);
      expect(feature.pricingCta, feature.slug).toBeUndefined();

      expect(facts).toHaveLength(3);
      const measured = feature.proof!.results.map((row) => row.value);
      for (const { value } of facts) {
        const number = value.replace(/ s$/, '');
        expect(
          measured.some((entry) => entry.startsWith(number)),
          `${feature.slug}: ${value}`
        ).toBe(true);
      }

      if (!picture) {
        // The console has no screen for these; do not draw one.
        expect([
          'feature-flags',
          'redis-compatible-cache',
          'tested-backups',
          'database-branches',
        ]).toContain(feature.slug);
      } else {
        for (const [file, width, height] of [
          [picture.name, picture.width, picture.height],
          [`${picture.name}-mobile`, picture.mobileWidth, picture.mobileHeight],
        ] as const) {
          const webp = readFileSync(`public/product/${file}.webp`);
          expect(webp.toString('ascii', 12, 16)).toBe('VP8 ');
          expect(webp.readUInt16LE(26) & 0x3fff, `${file} width`).toBe(width * 2);
          expect(webp.readUInt16LE(28) & 0x3fff, `${file} height`).toBe(height * 2);
        }
        expect(picture.alt.length).toBeGreaterThan(40);
        expect(picture.caption).toContain('example data');
      }

      const md = featureMarkdown(feature, 'https://gregale.dev');
      expect(md).toContain(`**${feature.headline}**`);
      expect(md).toContain(planNote);
    }
  });

  it('names beta products as beta', () => {
    const beta = ['ai-gateway', 'data-api', 'redis-compatible-cache', 'scenario-tests'];
    for (const slug of [
      ...beta,
      'deploy-scans',
      'feature-flags',
      'teams',
      'alerts',
      'durable-workflows',
      'autoscaling',
      'response-cache',
      'gradual-releases',
      'environments',
      'metrics-and-logs',
      'release-debugging',
      'product-analytics',
      'background-work',
      'failed-work',
      'events',
      'front-door-rules',
      'row-history',
    ]) {
      const feature = findFeature(slug)!;
      expect(feature.maturity, slug).toContain('Beta');
      expect(feature.limits!.join(' '), slug).toContain('in beta');
    }
    expect(findFeature('error-tracking-and-logs')!.limits!.join(' ')).toContain('in beta');
  });

  it('puts each feature in exactly one group on the index', () => {
    const grouped = FEATURE_SECTIONS.flatMap((section) => section.features);
    expect(new Set(grouped).size).toBe(FEATURES.length);
    expect(grouped).toHaveLength(FEATURES.length);
    for (const section of FEATURE_SECTIONS) expect(section.features.length).toBeGreaterThan(0);
  });

  it('keeps hosted MCP and realtime limits in sync with the published plans', () => {
    const [, hobby, pro, scale] = PLAN_CATALOG.plans;
    const realtime = findFeature('realtime-scale-to-zero')!;
    const mcp = findFeature('mcp-hosting')!;
    for (const feature of [mcp, realtime]) {
      expect(feature.summary).toContain(`${formatPlanPrice(hobby.monthly)} a month`);
    }
    const plans = readFileSync('content/docs/plans.md', 'utf8')
      .split('## Managed realtime')[1]
      .split('## ')[0];
    for (const plan of [hobby, pro, scale]) {
      const row = plans.split('\n').find((line) => line.startsWith(`| **${plan.name}** |`))!;
      const limit = row.split('|')[4].trim();
      expect(JSON.stringify(realtime)).toContain(limit);
      expect(plan.maxRequestTimeout).toMatch(/^\d+m$/);
      expect(mcp.faq[0].answer).toContain(`${parseInt(plan.maxRequestTimeout, 10) * 60} seconds`);
    }
  });

  it('renders valid Markdown copies for every feature', () => {
    for (const feature of FEATURES) {
      const md = featureMarkdown(feature, 'https://gregale.dev');
      expect(md.startsWith(`# ${feature.title}\n`)).toBe(true);
      expect(md).toContain(feature.summary);
      expect(md.includes('## Typical PaaS vs. Gregale')).toBe(!feature.lead);
      expect(md).toContain(`## ${vendorsForFeature(feature.slug)?.heading}`);
      expect(md).toContain(feature.codeSnippet);
      for (const question of feature.faq) {
        expect(md).toContain(`### ${question.question}\n\n${question.answer}`);
      }
      expect(
        md.trimEnd().endsWith(`Canonical URL: https://gregale.dev/features/${feature.slug}`)
      ).toBe(true);
    }
  });

  it('dates and sources a vendor comparison for every feature', () => {
    const slugs = new Set(FEATURES.map((feature) => feature.slug));
    expect(Object.keys(FEATURE_VENDORS).sort()).toEqual([...slugs].sort());

    for (const feature of FEATURES) {
      const vendors = vendorsForFeature(feature.slug);
      expect(vendors, `${feature.slug}: missing vendor section`).toBeDefined();
      if (!vendors) continue;
      expect(vendors.heading).toMatch(/^How /);
      expect(vendors.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(vendors.checkedOn <= feature.updatedOn).toBe(true);

      const platforms = vendors.rows.map((row) => row.platform);
      expect(new Set(platforms).size).toBe(platforms.length);
      expect(platforms.filter((name) => name !== 'Gregale').length).toBeGreaterThanOrEqual(4);
      expect(platforms.at(-1)).toBe('Gregale');
      for (const row of vendors.rows) expect(row.approach.trim().length).toBeGreaterThan(20);

      expect(vendors.sources.length).toBeGreaterThanOrEqual(3);
      for (const source of vendors.sources) expect(source.url).toMatch(/^https:\/\//);

      const combined = JSON.stringify(vendors).toLowerCase();
      expect(combined).not.toContain('open source');
      expect(combined).not.toContain('open-source');
      expect(combined).not.toContain('`');
    }
  });
});
