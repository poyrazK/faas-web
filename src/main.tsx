import { StrictMode } from 'react';
import ReactDOM from 'react-dom/client';
import { RouterProvider, createRouter } from '@tanstack/react-router';
import { hasOAuthPending } from './lib/auth';
import { routeTree } from './routeTree.gen';
import { RouteError, RoutePending } from './components/route-status';
import { featureFlags } from './lib/feature-flags';
import { installErrorReporting } from './lib/error-reporting';
import { installTelemetry, noteLeaving, notePath } from './lib/telemetry';
import { installTranslationGuard } from './lib/translation-guard';
import './index.css';

// Before React renders: a translated page otherwise crashes on its next update.
installTranslationGuard();

// Off by default; with the flag off this folds away and the reporter is not
// in the bundle at all (see `lib/feature-flags.ts`).
if (featureFlags.errorReporting) installErrorReporting();

/**
 * `defaultPreload: 'intent'` warms a route's code-split chunk and loaders on
 * hover or focus, so by the time the click lands the page is usually already
 * there. The delay keeps a cursor merely crossing a nav item from fetching
 * twenty chunks; `preloadStaleTime` stops a re-hover from refetching what we
 * just pulled.
 */
const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
  defaultPreloadDelay: 80,
  defaultPreloadStaleTime: 30_000,
  // Every route inherits these, so a route that throws degrades to a scoped
  // error panel instead of a blank document. `defaultPendingMs` swallows the
  // fast cases entirely: a chunk that arrives inside 200ms never flashes a
  // loader, and one that does show stays up long enough not to strobe.
  defaultErrorComponent: RouteError,
  defaultPendingComponent: RoutePending,
  defaultPendingMs: 200,
  defaultPendingMinMs: 400,
  // Back/forward returns to where the reader was — a deep-scrolled table into
  // a detail page and back should not land mid-page or at the top.
  scrollRestoration: true,
});

// Product analytics, off by default (see `lib/telemetry.ts`). The router
// reports each page so a sign-in form knows which page sent the visitor.
if (featureFlags.productAnalytics) {
  notePath(router.state.location.pathname, router.state.location.searchStr);
  // Replay stops before a page it must not record renders, and starts again
  // once a page it may record has.
  router.subscribe('onBeforeNavigate', (event) =>
    noteLeaving(event.toLocation.pathname, event.toLocation.searchStr)
  );
  router.subscribe('onResolved', (event) =>
    notePath(event.toLocation.pathname, event.toLocation.searchStr)
  );
  installTelemetry({
    posthog: import.meta.env.VITE_POSTHOG_KEY,
    gregale: import.meta.env.VITE_GREGALE_EVENTS_KEY,
  });
}

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

const root = document.getElementById('root')!;
const app = (
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>
);

// The console can be served the landing HTML as its SPA fallback. Only
// hydrate matching public documents, never OAuth handoffs or empty dev shells.
const path = window.location.pathname;
const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
if (
  root.hasChildNodes() &&
  canonical &&
  new URL(canonical.href).pathname === path &&
  ((path === '/' && !hasOAuthPending()) ||
    /^\/(articles|features|integrations|solutions|vs|docs)\/[^/]+$/.test(path) ||
    ['/about', '/tools', '/pricing', '/integrations'].includes(path))
) {
  // Wait for both the lazy route component and its loader. Mounting the
  // pending UI first would drop the readable HTML. Hydration also lets
  // HeadContent claim the existing title and description without duplicating them.
  void router.load().then(() => ReactDOM.hydrateRoot(root, app));
} else {
  ReactDOM.createRoot(root).render(app);
}
