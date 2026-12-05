import { describe, expect, it } from 'vitest';
import { ARTICLES, LATEST_ARTICLE_COUNT, latestArticles, type Article } from './articles';

const article = (slug: string, publishedOn: string): Article => ({
  slug,
  title: slug,
  summary: '',
  publishedOn,
  updatedOn: publishedOn,
  faq: [],
});

describe('latestArticles', () => {
  it('lists the newest first and keeps registry order within a day', () => {
    const registry = [
      article('old', '2026-11-01'),
      article('same-day-a', '2026-12-05'),
      article('middle', '2026-12-01'),
      article('same-day-b', '2026-12-05'),
    ];
    expect(latestArticles(3, registry).map((entry) => entry.slug)).toEqual([
      'same-day-a',
      'same-day-b',
      'middle',
    ]);
  });

  it('picks articles no older than any it leaves out', () => {
    const latest = latestArticles();
    expect(latest).toHaveLength(LATEST_ARTICLE_COUNT);
    const oldestListed = latest.map((entry) => entry.publishedOn).sort()[0];
    for (const entry of ARTICLES) {
      if (!latest.includes(entry)) expect(entry.publishedOn <= oldestListed, entry.slug).toBe(true);
    }
  });
});
