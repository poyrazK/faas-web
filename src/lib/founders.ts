/**
 * The people behind Gregale, in one place. The About page, the byline on
 * every article and the structured data all read from here, so a name or
 * link changes once.
 *
 * Each founder's `slug` is the anchor of their section on /about, and the
 * `@id` of their Person node in the structured data.
 */

export const ABOUT_ROUTE = '/about';
export const HOW_WE_TEST_ANCHOR = 'how-we-test';
export const ABOUT_TITLE = 'About Gregale';
export const ABOUT_DESCRIPTION =
  'Gregale is built by two co-founders in Turkey. Who runs it, where it runs, and how we write and test the guides on this site.';

export interface FounderLink {
  label: string;
  href: string;
}

export interface Founder {
  slug: string;
  name: string;
  role: string;
  bio: string;
  links: FounderLink[];
  sameAs?: string[];
}

export const FOUNDERS: Founder[] = [
  {
    slug: 'poyraz-kucukarslan',
    name: 'Poyraz Küçükarslan',
    role: 'Co-founder',
    bio: 'Poyraz is a co-founder of Gregale, based in Turkey. He works on the platform and the guides on this site, and takes the founder calls.',
    links: [{ label: 'Book a 20-minute call', href: 'https://cal.com/poyrazk/talk-to-a-founder' }],
    sameAs: ['https://github.com/poyrazK'],
  },
  {
    slug: 'bahadir-kosapinar',
    name: 'Bahadır Koşapınar',
    role: 'Co-founder',
    bio: 'Bahadır is a co-founder of Gregale, based in Turkey.',
    links: [],
  },
];

/** The anchor link for a founder's section on the About page. */
export function founderPath(founder: Founder): string {
  return `${ABOUT_ROUTE}#${founder.slug}`;
}

/** schema.org Person nodes, keyed to the About page sections. */
export function founderPersons(siteUrl: string) {
  return FOUNDERS.map((founder) => ({
    '@type': 'Person',
    '@id': `${siteUrl}${founderPath(founder)}`,
    name: founder.name,
    jobTitle: founder.role,
    url: `${siteUrl}${founderPath(founder)}`,
    worksFor: { '@id': `${siteUrl}/#org` },
    ...(founder.sameAs?.length ? { sameAs: founder.sameAs } : {}),
  }));
}

/** References to the founders' Person nodes, for an author or founder field. */
export function founderRefs(siteUrl: string) {
  return FOUNDERS.map((founder) => ({
    '@type': 'Person',
    '@id': `${siteUrl}${founderPath(founder)}`,
    name: founder.name,
    url: `${siteUrl}${founderPath(founder)}`,
  }));
}
