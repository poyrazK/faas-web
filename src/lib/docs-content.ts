import { decorateDocSource } from './docs-source';

/**
 * Every guide's markdown, inlined at build time.
 *
 * Only the docs search (loaded when someone starts searching) and the tests
 * read this. A page renders one guide through `loadDocSource`, and the
 * renderer's helpers live in `doc-markdown`, so importing this module from a
 * page component would put all 129 guides back on every page.
 */
const FILES = import.meta.glob('/content/docs/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

export function docSource(slug: string): string | undefined {
  const source = FILES[`/content/docs/${slug}.md`];
  return source === undefined ? undefined : decorateDocSource(slug, source);
}
