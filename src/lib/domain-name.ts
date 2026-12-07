/**
 * Hostname rules shared by the domain form and the domains route's search
 * validator. The validator runs from the main bundle, so these stay out of the
 * form's module and its component tree.
 */

/** A registrable hostname: labels of letters/digits/hyphens, at least one dot. */
export const HOST_RULE = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i;

/** A custom domain as the API names it: a hostname, or `*.` and a zone of two labels or more. */
export const isDomainName = (value: string) => HOST_RULE.test(value.replace(/^\*\./, ''));
