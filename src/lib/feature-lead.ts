/**
 * The first screen of a page written for a team that compares hosts: what we
 * measured and a picture of the product, before the explanation. A page with
 * a lead names the product in its headline and has no "Typical PaaS" table.
 */
export interface FeatureLead {
  /** Up to three results from `proof`, in a few words each. */
  facts: readonly { value: string; label: string }[];
  /** Left out when the console has no screen for the feature. */
  picture?: {
    /** `public/product/<name>.webp` and `<name>-mobile.webp`, both at twice their size. */
    name: string;
    width: number;
    height: number;
    mobileWidth: number;
    mobileHeight: number;
    alt: string;
    caption: string;
  };
  /** What the feature means for the plan you choose, before the plan itself. */
  planNote: string;
}

/** Heading over `highlights` on a page with a lead. */
export const LEAD_HIGHLIGHTS = 'What your team can rely on';
