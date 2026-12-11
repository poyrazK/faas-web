import { resolve } from 'node:path';
import type { Plugin } from 'vite';
import { latestArticles } from './articles';

const ENTRY = 'virtual:latest-articles';
const RESOLVED = `\0${ENTRY}`;

/**
 * Exposes only the 12–24 latest article slugs and titles to the site and docs
 * footers, keeping the full 500 KB article registry out of the main bundle.
 */
export function latestArticlesPlugin(): Plugin {
  const source = resolve('src/lib/articles.ts');
  return {
    name: 'gregale-latest-articles',
    resolveId(id) {
      return id === ENTRY ? RESOLVED : undefined;
    },
    load(id) {
      if (id !== RESOLVED) return undefined;
      this.addWatchFile(source);
      const items = latestArticles().map(({ slug, title }) => ({ slug, title }));
      return `export const LATEST_ARTICLES = ${JSON.stringify(items)};\n`;
    },
  };
}
