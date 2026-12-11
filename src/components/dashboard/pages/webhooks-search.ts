/**
 * Route search validators run from the main bundle on every page (route
 * options other than `component` are not code-split), so they live apart from
 * the page module that would drag its whole component tree in with them.
 */

export function validateWebhookSearch(search: Record<string, unknown>): {
  direction?: 'inbound' | 'outbound';
  scope?: 'account';
} {
  return {
    direction: search.direction === 'inbound' ? 'inbound' : undefined,
    scope: search.scope === 'account' ? 'account' : undefined,
  };
}
