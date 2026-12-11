/**
 * Route search validators run from the main bundle on every page (route
 * options other than `component` are not code-split), so they live apart from
 * the page module that would drag its whole component tree in with them.
 */

export type AlertsView = 'rules' | 'channels';

export function validateAlertsSearch(search: Record<string, unknown>): { view?: 'channels' } {
  return search.view === 'channels' ? { view: 'channels' } : {};
}
