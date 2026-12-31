import { useCallback, type ComponentProps } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { useGlimm, type SweepOptions } from 'glimm/react';
import { track, type CtaPlace } from '@/lib/telemetry';

/**
 * Navigation wrapped in a glimm sweep.
 *
 * Deliberately opt-in per destination rather than intercepting every link:
 * the sweep is worth a beat on the big context switches (marketing → auth →
 * onboarding → app) and is friction on routine in-app navigation.
 */

/** Destinations that warrant a sweep. Keeps TanStack's typed `to` happy. */
export type SweepTo =
  | '/'
  | '/login'
  | '/signup'
  | '/dashboard'
  // Onboarding can hand off straight into the new-app wizard — the same
  // setup-to-console switch as '/dashboard', landing one page deeper.
  | '/dashboard/apps/new'
  | '/onboarding';

type SweepLinkProps = Omit<ComponentProps<typeof Link>, 'to' | 'search'> & {
  to: SweepTo;
  /** For /signup and /login: where to go once signed in. */
  search?: { next?: string };
  sweepOptions?: SweepOptions;
  /** Marks a call to action for product analytics: where on the page it sits. */
  cta?: CtaPlace;
};

export function SweepLink({
  to,
  search,
  sweepOptions,
  cta,
  children,
  onClick,
  ...rest
}: SweepLinkProps) {
  const { sweep } = useGlimm();
  const navigate = useNavigate();

  return (
    // Still a real <a> with an href, so middle-click, cmd-click, "open in new
    // tab", and crawlers all behave normally.
    <Link
      to={to}
      // The router can't type `search` for a union of destinations.
      search={search as ComponentProps<typeof Link>['search']}
      {...rest}
      onClick={(e) => {
        // Callers use this for side effects like closing a menu.
        onClick?.(e);
        // Before the modifier check: a cmd-click into a new tab is still a click.
        if (cta) track('cta_clicked', { place: cta, target: to });
        // Let the browser handle modified clicks itself.
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        sweep(() => navigate({ to, search }), sweepOptions);
      }}
    >
      {children}
    </Link>
  );
}

/** Programmatic equivalent, for navigation that follows an async action. */
export function useSweepNavigate() {
  const { sweep } = useGlimm();
  const navigate = useNavigate();

  return useCallback(
    (to: SweepTo, sweepOptions?: SweepOptions) => sweep(() => navigate({ to }), sweepOptions),
    [sweep, navigate]
  );
}
