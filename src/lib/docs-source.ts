import { withRelatedArticles } from './articles';
import { withPlatformLinks } from './docs-related';
import { withRelatedResearch } from './research';

/**
 * One guide's markdown, loaded on its own.
 *
 * The glob is lazy, so every guide is its own chunk and a docs page downloads
 * only the guide it shows. The prerender awaits the route loader, so the HTML
 * crawlers see still has the full text.
 */
const LOADERS = import.meta.glob<string>('/content/docs/*.md', {
  query: '?raw',
  import: 'default',
});

/**
 * The markdown as the page renders it: line endings normalised and the
 * related-reading footers appended.
 *
 * A Windows checkout can vendor these files with CRLF endings, and `.` in a JS
 * regex refuses to match `\r` — which silently breaks `stripTitle` and renders
 * the title twice. Normalising once here heals every consumer, the
 * copy-to-clipboard text included.
 */
export function decorateDocSource(slug: string, raw: string): string {
  return withPlatformLinks(
    slug,
    withRelatedArticles(slug, withRelatedResearch(slug, raw.replace(/\r\n/g, '\n')))
  );
}

export async function loadDocSource(slug: string): Promise<string | undefined> {
  const load = LOADERS[`/content/docs/${slug}.md`];
  return load ? decorateDocSource(slug, await load()) : undefined;
}
