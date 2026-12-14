import { basename, resolve } from 'node:path';
import type { Plugin } from 'vite';
import { ARTICLES, latestArticles } from './articles';

const ENTRY = 'virtual:latest-articles';
const RESOLVED = `\0${ENTRY}`;

/**
 * Keep the article registry on the build side. Footers get the latest titles.
 * A detail route imports one Markdown file with ?article, which bundles its
 * matching metadata and FAQ with the body in the same lazy chunk.
 */
export function latestArticlesPlugin(): Plugin {
  const source = resolve('src/lib/articles.ts');
  const bySlug = new Map(ARTICLES.map((article) => [article.slug, article]));
  return {
    name: 'gregale-latest-articles',
    resolveId(id) {
      return id === ENTRY ? RESOLVED : undefined;
    },
    load(id) {
      if (id.endsWith('.md?article')) {
        const file = id.slice(0, -'?article'.length);
        const article = bySlug.get(basename(file, '.md'));
        if (!article) this.error(`Missing article metadata for ${file}`);
        this.addWatchFile(source);
        return `export const article = ${JSON.stringify(article)};
          export { default as body } from ${JSON.stringify(file + '?raw')};`;
      }
      if (id !== RESOLVED) return undefined;
      this.addWatchFile(source);
      const items = latestArticles().map(({ slug, title }) => ({ slug, title }));
      return `export const LATEST_ARTICLES = ${JSON.stringify(items)};\n`;
    },
  };
}
