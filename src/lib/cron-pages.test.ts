import { describe, expect, it } from 'vitest';
import { ARTICLES } from './articles';
import { parseCron } from './cron-explain';
import { cronPlatformRows, CRON_PLATFORMS } from './cron-platforms';
import {
  CRON_PAGES,
  CRON_TOOL_DESCRIPTION,
  cronPageDescription,
  cronPageTitle,
} from './cron-pages';
import {
  CRON_ARTICLES,
  CRON_PAGE_CONTENT,
  cronPageContent,
  cronPageFaq,
  relatedCronPages,
} from './cron-page-content';
import { META_DESCRIPTION_MAX, TITLE_MAX } from './seo';
import { DOC_ENTRIES } from './docs-manifest';

function parsed(expression: string) {
  const result = parseCron(expression);
  if (!result.ok) throw new Error(result.error);
  return result.cron;
}

describe('cron expression pages', () => {
  it('have unique, URL-safe slugs and unique expressions that parse', () => {
    const slugs = CRON_PAGES.map((page) => page.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(new Set(CRON_PAGES.map((page) => page.expression)).size).toBe(CRON_PAGES.length);
    for (const page of CRON_PAGES) {
      expect(page.slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(parseCron(page.expression).ok, page.expression).toBe(true);
      expect(cronPageContent(page).uses.length).toBeGreaterThanOrEqual(3);
    }
    expect(Object.keys(CRON_PAGE_CONTENT).sort()).toEqual(slugs.sort());
  });

  it('fit their titles and descriptions into a search result', () => {
    expect(CRON_TOOL_DESCRIPTION.length).toBeLessThanOrEqual(META_DESCRIPTION_MAX);
    for (const page of CRON_PAGES) {
      expect(cronPageTitle(page).length, page.slug).toBeLessThanOrEqual(TITLE_MAX);
      expect(cronPageDescription(page).length, page.slug).toBeLessThanOrEqual(META_DESCRIPTION_MAX);
    }
  });

  it('answer what the expression means first, in the words the explainer uses', () => {
    const [first, ...rest] = cronPageFaq(
      CRON_PAGES.find((page) => page.slug === 'every-5-minutes')!
    );
    expect(first).toEqual({
      question: 'What does */5 * * * * mean in cron?',
      answer: expect.stringMatching(/^Every 5 minutes\. The \*\/5 in a crontab means/),
    });
    expect(rest).toHaveLength(2);
    for (const entry of rest) {
      expect(entry.question).toContain('*/5 * * * *');
      expect(entry.answer.length).toBeGreaterThan(20);
    }
  });

  it('link four other pages, same group first', () => {
    for (const page of CRON_PAGES) {
      const related = relatedCronPages(page);
      expect(related).toHaveLength(4);
      expect(related).not.toContain(page);
    }
    expect(
      relatedCronPages(CRON_PAGES.find((page) => page.slug === 'every-5-minutes')!).every(
        (page) => page.group === 'minutes'
      )
    ).toBe(true);
  });

  it('link articles that exist, under their current titles', () => {
    for (const link of CRON_ARTICLES) {
      expect(ARTICLES.find((article) => article.slug === link.slug)?.title).toBe(link.title);
    }
  });
});

describe('cronPlatformRows', () => {
  const row = (expression: string, id: string) =>
    cronPlatformRows(parsed(expression)).find((r) => r.platform.id === id)!;

  it('covers every platform once, and links Gregale to a docs page that exists', () => {
    const rows = cronPlatformRows(parsed('*/5 * * * *'));
    expect(rows.map((r) => r.platform.id)).toEqual(CRON_PLATFORMS.map((p) => p.id));
    expect(DOC_ENTRIES.some((entry) => `/docs/${entry.slug}` === CRON_PLATFORMS[0].docs)).toBe(
      true
    );
  });

  it.each([
    ['*/5 * * * *', 'github', 'ok'],
    ['*/2 * * * *', 'github', 'limited'],
    ['*/2 * * * *', 'railway', 'unsupported'],
    ['*/7 * * * *', 'railway', 'unsupported'],
    ['0 0 * * *', 'vercel', 'ok'],
    ['0 * * * *', 'vercel', 'limited'],
    ['0 9 1 * 1', 'vercel', 'unsupported'],
    ['0 9 1 * 1', 'aws', 'unsupported'],
    ['0 9 * * MON-FRI', 'vercel', 'rewritten'],
    ['0 9 * * 1-5', 'cloudflare', 'rewritten'],
    ['0 9 * * *', 'cloudflare', 'ok'],
    ['@daily', 'gregale', 'rewritten'],
    ['@daily', 'kubernetes', 'ok'],
    ['@daily', 'netlify', 'ok'],
    ['0 0 * * 7', 'kubernetes', 'rewritten'],
    ['0 9 * * MON', 'gregale', 'ok'],
    ['*/5 * * * *', 'heroku', 'unsupported'],
  ])('%s on %s is %s', (expression, id, fit) => {
    expect(row(expression, id).fit).toBe(fit);
  });

  it('writes each platform’s own spelling', () => {
    expect(row('0 9 * * 1-5', 'cloudflare').code).toBe('[triggers]\ncrons = ["0 9 * * MON-FRI"]');
    expect(row('0 9 * * 1-5', 'aws').code).toBe('cron(0 9 ? * MON-FRI *)');
    expect(row('@daily', 'gregale').code).toContain('--schedule "0 0 * * *"');
    expect(row('@daily', 'github').code).toBe('on:\n  schedule:\n    - cron: "0 0 * * *"');
    expect(row('*/7 * * * *', 'railway').notes[0]).toMatch(/4-minute gap/);
  });
});
