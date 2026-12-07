/**
 * Pure helpers for rendering a markdown page: anchors, contents, reading time.
 *
 * Kept apart from `docs-content` and `docs-source` on purpose. The Markdown
 * renderer is on every article and docs page, and importing a helper from a
 * module that globs `content/docs/*.md` pulls that glob into the renderer's
 * chunk — which once put all 129 guides (2.2 MB) on every article page.
 */

export interface Heading {
  /** Anchor target; matches the id the renderer puts on the heading. */
  id: string;
  text: string;
  /** 2 or 3. `#` is the page title and is rendered from the manifest instead. */
  level: number;
}

/**
 * GitHub-compatible heading slugs, so an anchor copied from the source
 * markdown lands in the same place here.
 */
export function slugifyHeading(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '-');
}

/**
 * Headings for the on-page contents.
 *
 * Fenced code blocks are stripped first: a `# comment` inside a bash sample is
 * not a heading, and treating it as one puts nonsense in the sidebar.
 */
export function extractHeadings(markdown: string): Heading[] {
  const withoutCode = markdown.replace(/```[\s\S]*?```/g, '');
  const headings: Heading[] = [];

  for (const line of withoutCode.split('\n')) {
    const match = /^(#{2,3})\s+(.+?)\s*$/.exec(line);
    if (!match) continue;
    const text = match[2].replace(/`/g, '');
    headings.push({ id: slugifyHeading(text), text, level: match[1].length });
  }

  return headings;
}

/**
 * Estimated reading time, for the index cards and the page header.
 *
 * Prose pace (~220 wpm) over a plain word split. Code samples and tables count
 * as words, which overweights them slightly — close enough for a label that is
 * explicitly an estimate ("~3 min"), and honest enough not to need more.
 */
export function readingMinutes(markdown: string): number {
  const words = markdown.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

/**
 * Drops the leading `# Title` line.
 *
 * The page renders its title from the manifest, which is the string that is
 * also in the nav, the `<title>`, and the index card. Letting the markdown
 * supply a second one would put two different titles on the same page.
 */
export function stripTitle(markdown: string): string {
  return markdown.replace(/^#\s+.+?\n+/, '');
}
