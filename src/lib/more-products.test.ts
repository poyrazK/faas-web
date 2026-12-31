import { describe, expect, it } from 'vitest';
import { GROUPS } from '@/components/landing/feature-groups';
import { findDoc } from './docs-manifest';
import { FEATURES } from './features';
import { AGENT_PRODUCTS, EXTRA_PRODUCTS, MORE_PRODUCTS, moreProductHref } from './more-products';

describe('products without a feature page', () => {
  it('sends each one to a published guide or a hub', () => {
    for (const product of MORE_PRODUCTS) {
      expect(Boolean(product.doc) !== Boolean(product.path), product.title).toBe(true);
      if (product.doc) expect(findDoc(product.doc), product.doc).toBeDefined();
      expect(moreProductHref(product)).toMatch(/^\/(docs\/[a-z0-9-]+|integrations|templates)$/);
    }
  });

  it('never repeats a product or a section', () => {
    const titles = [...FEATURES, ...MORE_PRODUCTS].map((product) => product.title);
    expect(new Set(titles).size).toBe(titles.length);
    expect(AGENT_PRODUCTS.id).not.toBe(EXTRA_PRODUCTS.id);
  });

  it('holds every homepage product that has no feature page', () => {
    const listed = MORE_PRODUCTS.map(moreProductHref);
    for (const feature of GROUPS.flatMap((group) => group.features)) {
      if (!feature.page)
        expect(listed, feature.id).toContain(feature.hub ?? `/docs/${feature.doc}`);
    }
  });
});
