import { describe, expect, it } from 'vitest';
import {
  ARTICLES,
  LATEST_ARTICLE_COUNT,
  LATEST_ARTICLE_MAX,
  latestArticles,
  type Article,
} from './articles';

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

  it('keeps every article from the last day it reaches, up to the maximum', () => {
    const registry = [
      article('today', '2026-12-06'),
      article('yesterday-a', '2026-12-05'),
      article('yesterday-b', '2026-12-05'),
      article('yesterday-c', '2026-12-05'),
      article('older', '2026-12-04'),
    ];
    expect(latestArticles(2, registry, 10).map((entry) => entry.slug)).toEqual([
      'today',
      'yesterday-a',
      'yesterday-b',
      'yesterday-c',
    ]);
    expect(latestArticles(2, registry, 3)).toHaveLength(3);
    expect(latestArticles(2, [])).toEqual([]);
  });

  it('lists every article newer than the oldest it lists', () => {
    const latest = latestArticles();
    expect(latest.length).toBeGreaterThanOrEqual(LATEST_ARTICLE_COUNT);
    expect(latest.length).toBeLessThanOrEqual(LATEST_ARTICLE_MAX);
    const lastDay = latest.map((entry) => entry.publishedOn).sort()[0];
    for (const entry of ARTICLES) {
      if (latest.includes(entry)) continue;
      expect(entry.publishedOn <= lastDay, entry.slug).toBe(true);
      // Below the maximum, the last day is listed whole.
      if (latest.length < LATEST_ARTICLE_MAX)
        expect(entry.publishedOn, entry.slug).not.toBe(lastDay);
    }
  });
});
