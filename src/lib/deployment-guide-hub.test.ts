import { describe, expect, it } from 'vitest';
import { ARTICLES } from './articles';
import { DEPLOYMENT_GUIDE_GROUPS, deploymentGuideSource } from './deployment-guide-hub';

const bodies = import.meta.glob<string>('../../content/articles/*.md', {
  eager: true,
  query: '?raw',
  import: 'default',
});

describe('deployment guide hub', () => {
  it('uses distinct published articles and their corresponding runnable repositories', () => {
    const guides = DEPLOYMENT_GUIDE_GROUPS.flatMap((group) => group.guides);
    expect(new Set(guides.map((guide) => `${guide.article}#${guide.section ?? ''}`)).size).toBe(
      guides.length
    );
    expect(new Set(guides.map((guide) => guide.repository)).size).toBe(guides.length);
    const published = new Set(ARTICLES.map((article) => article.slug));
    for (const guide of guides) {
      expect(published.has(guide.article), guide.article).toBe(true);
      expect(bodies[`../../content/articles/${guide.article}.md`], guide.article).toContain(
        deploymentGuideSource(guide.repository)
      );
    }
  });
});
