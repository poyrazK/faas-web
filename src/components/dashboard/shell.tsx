import { VerifyEmailNotice } from '@/components/onboarding/verify-email-notice';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useRouterState } from '@tanstack/react-router';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  IconoirProvider,
  ArrowLeft,
  CloudXmark,
  HomeSimpleDoor,
  LogOut,
  Menu,
  NavArrowDown,
  Search,
  SidebarCollapse,
  SidebarExpand,
  Settings,
  Xmark,
} from 'iconoir-react';
import { useData } from '@/lib/store';
import { useAuth } from '@/lib/auth';
import { useProjectMembership } from '@/lib/api/projects';
import { ProjectSwitcher, projectHome } from '@/components/dashboard/project-switcher';
import { EnvironmentLine, EnvironmentSwitcher } from '@/components/dashboard/environment-switcher';
import { useEnvironmentScope } from '@/lib/environment-scope';
import { EnvironmentBannerProvider } from '@/components/dashboard/production-only-banner';
import { ProjectScopeProvider, isAccountPath, useProjectScope } from '@/lib/project-scope';
import { WorkspaceSwitcher } from './workspace-switcher';
import { useSweepNavigate } from '@/components/sweep-link';
import { useToast } from '@/components/ui/toast';
import { ConfirmProvider } from '@/components/ui/confirm';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipProvider } from '@/components/ui/tooltip';
import { NewAppButton } from './new-app-button';
import { NeedsAttentionButton } from './needs-attention';
import { SupportNotificationsButton } from './support/support-notifications';
import { CommandPalette } from './command-palette';
import { DISCLOSURE_CLOSE, DISCLOSURE_OPEN, EASE } from './motion';
import {
  findNavHub,
  isDisclosureHub,
  matchesNavPath,
  ACCOUNT_NAV_GROUPS,
  PROJECT_NAV_GROUPS,
  visibleNavGroups,
  type NavHub,
  type NavItem,
  SECTION_LABELS,
  sidebarSectionsFor,
} from './nav-config';
import { DashboardSecondaryNavigation } from './secondary-navigation';
import { AppRail, appOfPath } from './app-rail';
import { recordVisit } from '@/lib/recents';
import { cn } from '@/lib/utils';
import { useFocusTrap } from '@/lib/use-focus-trap';
import { NavMaturity, useCapabilityOff } from './nav-access';

const COLLAPSE_KEY = 'gregale.sidebar.collapsed';
const OPEN_GROUPS_KEY = 'gregale.sidebar.closedGroups';

// Text leaves before the rail narrows; on entry it waits for room to read.
function sidebarLabelClass(hidden: boolean) {
  return cn(
    'truncate whitespace-nowrap transition-opacity ease-console motion-reduce:transition-none motion-reduce:delay-0',
    hidden ? 'opacity-0 duration-75 delay-0' : 'opacity-100 duration-150 delay-75'
  );
}

// Shared by the rail and the content offset so pinning never opens a gap.
function sidebarSizeClass(collapsed: boolean) {
  return cn('ease-in motion-reduce:transition-none', collapsed ? 'duration-180' : 'duration-240');
}

/**
 * Which disclosures the reader has shut.
 *
 * Stored as the closed set, not the open one, so open stays the default even
 * after a hub is added — an unknown hub is open because nobody has closed it.
 */
function readClosedGroups(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(OPEN_GROUPS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function readCollapsed(): boolean {
  // Expanded is the default, and collapsing (⌘B) is the stored exception.
  //
  // It was the other way round, which worked when the rail was a flat list of
  // twenty-six icons: dense enough to aim at, and the labels were a hover away.
  // Against hubs-plus-sections it stops working — the second level cannot fit
  // in 40px, so the default state became ten unlabelled glyphs and a long
  // emptiness under them, and every destination cost a hover before it could
  // even be read. A console this wide is scanned far more often than it is
  // aimed at; the rail should answer "what is here" without being asked.
  if (typeof window === 'undefined') return false;
  return window.localStorage.getItem(COLLAPSE_KEY) === '1';
}

/**
 * One navigable row of the rail, at either level.
 *
 * Hub and section share an implementation so they can never drift in padding,
 * focus ring or active treatment — only indent, weight and colour separate
 * them, which is exactly the difference a reader should see.
 */
function NavRow({
  item,
  nested = false,
  collapsed = false,
  labelCls,
  onNavigate,
  pathname,
  hash,
  current,
  scope,
}: {
  item: NavItem;
  nested?: boolean;
  collapsed?: boolean;
  labelCls: string;
  onNavigate?: () => void;
  pathname: string;
  hash: string;
  current: boolean;
  /** The project the link should carry: a slug inside a project, undefined to leave one. */
  scope?: { project?: string; env?: string };
}) {
  const { to, label, icon: Icon, exact } = item;
  const maturityCapability = item.maturityCapability ?? item.capability;
  const onThisPath = matchesNavPath(pathname, { to, exact: true });
  const search = scope
    ? onThisPath
      ? (previous: Record<string, unknown>) => ({ ...previous, ...scope })
      : scope
    : onThisPath
      ? true
      : undefined;
  const link = (
    <Link
      to={to}
      search={search as never}
      hash={onThisPath ? hash : undefined}
      activeOptions={{ exact: exact ?? false, includeSearch: false }}
      onClick={onNavigate}
      // Collapsed, the label span is opacity-0 — the accessible name must
      // survive on the link itself, and the visual label moves into a tooltip
      // (title="" is mouse-only).
      aria-label={collapsed ? label : undefined}
      aria-current={current ? 'page' : undefined}
      className={cn(
        'pressable relative flex h-8 items-center rounded-md text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
        // The nested row trades its icon for indent: a second column of glyphs
        // reads as ten more destinations rather than as detail under one.
        nested ? 'h-7 gap-2.5 pl-7 pr-2.5' : 'gap-2.5 px-2.5',
        current
          ? 'bg-muted font-medium text-foreground'
          : 'text-muted-foreground hover:bg-muted hover:text-foreground'
      )}
    >
      <>
        {!nested && (
          <Icon
            aria-hidden="true"
            className={cn(
              'h-4 w-4 shrink-0 transition-colors duration-150',
              current ? 'text-brand' : item.sidebarIconClassName
            )}
          />
        )}
        <span aria-hidden={collapsed} className={labelCls}>
          {label}
        </span>
        {!collapsed && maturityCapability && <NavMaturity capabilities={[maturityCapability]} />}
      </>
    </Link>
  );
  // Keep the same link mounted while focus expands the rail.
  return nested ? (
    link
  ) : (
    <Tooltip content={label} side="right">
      {link}
    </Tooltip>
  );
}

/**
 * A hub that owns sections is a disclosure, not a destination.
 *
 * Its landing page rides along as the group's first child ("Overview"), which
 * is what lets the parent be a button: two links to one URL would be two
 * `aria-current="page"` rows, because the router spreads that attribute onto
 * every active link last and unconditionally.
 */
function NavDisclosure({
  hub,
  open,
  onToggle,
  onBranch,
  collapsed,
  labelCls,
  children,
}: {
  hub: NavHub;
  open: boolean;
  onToggle: () => void;
  onBranch: boolean;
  collapsed: boolean;
  labelCls: string;
  children: ReactNode;
}) {
  const reduce = useReducedMotion();
  const Icon = hub.icon;
  const panelId = `nav-${hub.to.replace(/\W+/g, '-')}`;
  // The panel clips itself while its height is in motion, and stops once it
  // has settled — a focus ring on the first or last row is drawn outside the
  // row's box, and a permanently clipped panel would shave it off.
  //
  // Seeded from `open` rather than from `true`: the rail mounts with
  // `initial={false}`, so a group that is already open never
  // animates and never fires the handlers below. Starting clipped would leave
  // it clipped until its first toggle.
  const [clip, setClip] = useState(() => !open);
  const openT = reduce ? { duration: 0 } : DISCLOSURE_OPEN;
  const closeT = reduce ? { duration: 0 } : DISCLOSURE_CLOSE;
  return (
    <>
      <Tooltip content={hub.label} side="right">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={panelId}
          data-sidebar-disclosure
          aria-label={collapsed ? hub.label : undefined}
          className={cn(
            'pressable flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
            'text-muted-foreground hover:bg-muted hover:text-foreground',
            onBranch && 'text-foreground',
            onBranch && collapsed && 'bg-brand/10 ring-1 ring-inset ring-brand/15'
          )}
        >
          <Icon
            aria-hidden="true"
            className={cn(
              'h-4 w-4 shrink-0 transition-colors duration-150',
              onBranch ? 'text-brand' : hub.sidebarIconClassName
            )}
          />
          <span aria-hidden={collapsed} className={labelCls}>
            {hub.label}
          </span>
          {!collapsed && hub.capability && (
            <NavMaturity capabilities={[hub.capability]} className="ml-0" />
          )}
          {/* The chevron rides the panel's own curve and direction rather than
              a CSS transition of its own, so the two read as one gesture
              instead of two things that happen to start together. */}
          <motion.span
            aria-hidden="true"
            className={cn('ml-auto flex shrink-0', labelCls)}
            initial={false}
            animate={{ rotate: open ? 0 : -90 }}
            transition={open ? openT : closeT}
          >
            <NavArrowDown className="h-3.5 w-3.5" />
          </motion.span>
        </button>
      </Tooltip>
      {/* Keep the group mounted through rail changes, so icons slide into
          place and keyboard focus never loses its disclosure trigger. */}
      <motion.ul
        id={panelId}
        data-sidebar-panel
        inert={!open}
        aria-hidden={!open}
        initial={false}
        animate={{ height: open ? 'auto' : 0, opacity: open ? 1 : 0 }}
        transition={{
          height: open ? openT : closeT,
          opacity: { duration: reduce ? 0 : open ? 0.14 : 0.07, delay: reduce || !open ? 0 : 0.04 },
        }}
        onAnimationStart={() => setClip(true)}
        onAnimationComplete={() => setClip(!open)}
        className={cn(
          'relative ml-[18px] flex flex-col gap-0.5 border-l border-border',
          clip && 'overflow-hidden'
        )}
      >
        {children}
      </motion.ul>
    </>
  );
}

function SidebarBody({
  onNavigate,
  onOpenSearch,
  collapsed = false,
}: {
  /** Opens the command palette; the rail's search field is its front door. */
  onOpenSearch?: () => void;
  onNavigate?: () => void;
  collapsed?: boolean;
}) {
  const { pathname, hash } = useRouterState({ select: (s) => s.location });
  const currentHub = findNavHub(pathname);
  const app = appOfPath(pathname);
  const isOff = useCapabilityOff();
  const scope = useProjectScope();
  // Supabase-style: before a project is chosen the rail is the way in; inside
  // one it is everything about that project.
  const accountRail = !scope.project && isAccountPath(pathname);
  const groups = useMemo(
    () => visibleNavGroups(accountRail ? ACCOUNT_NAV_GROUPS : PROJECT_NAV_GROUPS, isOff),
    [isOff, accountRail]
  );
  // Account links leave the project; project links carry it (or nothing,
  // across all apps).
  const linkScope = { project: scope.project ?? undefined };
  const home = scope.project ? projectHome(scope.project) : null;
  // The project's own page names the project in its path (`project:
  // undefined`), which the environment middleware would read as leaving the
  // project; carry the environment explicitly so the way back keeps it.
  const environment = useEnvironmentScope();
  const homeScope = home && {
    ...home.search,
    env:
      environment.applies && environment.environment !== 'production'
        ? environment.environment
        : undefined,
  };
  const [closedGroups, setClosedGroups] = useState<string[]>(readClosedGroups);
  const toggleGroup = useCallback((key: string) => {
    setClosedGroups((previous) => {
      const next = previous.includes(key)
        ? previous.filter((entry) => entry !== key)
        : [...previous, key];
      try {
        window.localStorage.setItem(OPEN_GROUPS_KEY, JSON.stringify(next));
      } catch {
        // Storage unavailable — the rail still opens and shuts for this visit.
      }
      return next;
    });
  }, []);
  // Horizontal geometry stays fixed; nested groups fold on the vertical axis.
  const labelCls = sidebarLabelClass(collapsed);
  return (
    <>
      {/* Inside the console the logo is the way home: the account Overview,
          leaving any project — not the marketing site. */}
      <Link
        to="/dashboard"
        search={{ project: undefined }}
        onClick={onNavigate}
        className="relative flex h-9 items-center overflow-hidden px-2.5 py-1"
        aria-label="Gregale — go to Overview"
      >
        {/* Mint recolours of the wordmark: the brand green vanishes on the
            console's near-black, so the dark surface gets its own step.
            Both renditions stay mounted, anchored to the same left edge, and
            crossfade — an image swap reads as a blink, a crossfade as the
            wordmark condensing into its mark. */}
        <img
          src="/mark-on-dark.png"
          alt=""
          className={cn('absolute h-7 w-7', sidebarLabelClass(!collapsed))}
        />
        <img
          src="/logo-on-dark.png"
          alt=""
          className={cn('absolute h-7 w-auto max-w-none transition-opacity ease-console', labelCls)}
        />
      </Link>

      {/* The rail's own way in. The palette is the real search, so this is a
          button wearing a field's clothes rather than a second input to
          maintain — and it puts the shortcut where someone looking for search
          will actually look. */}
      <button
        type="button"
        onClick={onOpenSearch}
        aria-label="Quick search"
        className="pressable mt-4 flex h-8 w-full items-center gap-2.5 overflow-hidden well rounded-xl bg-muted/40 px-2.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        <Search aria-hidden="true" className="h-4 w-4 shrink-0" />
        <span aria-hidden={collapsed} className={labelCls}>
          Quick search
        </span>
        <kbd
          aria-hidden="true"
          className={cn('ml-auto font-mono text-[11px] text-muted-foreground/70', labelCls)}
        >
          ⌘K
        </kbd>
      </button>

      {/* Inside an app, the rail is that app's sections. */}
      {app ? (
        <AppRail slug={app} collapsed={collapsed} labelCls={labelCls} onNavigate={onNavigate} />
      ) : (
        /* scrollbar-none: at 40px-wide rows a native scrollbar eats the rail
          and shoves the icons off-center (it did). */
        <nav
          aria-label="Main"
          className="scrollbar-none mt-3 flex min-h-0 flex-1 flex-col gap-3 overflow-x-hidden overflow-y-auto"
        >
          {/* The way back out: inside a project the rail is that project's,
              so it leads with a row that leaves it. */}
          {!accountRail && (
            <ul className="flex flex-col gap-px">
              <li>
                <NavRow
                  item={{
                    to: '/dashboard',
                    label: 'Back to Overview',
                    icon: ArrowLeft,
                    exact: true,
                  }}
                  collapsed={collapsed}
                  labelCls={labelCls}
                  onNavigate={onNavigate}
                  pathname={pathname}
                  hash={hash}
                  current={false}
                  scope={{ project: undefined }}
                />
              </li>
            </ul>
          )}
          {home && (
            <ul className="flex flex-col gap-px">
              <li>
                <NavRow
                  item={{
                    to: home.to,
                    label: 'Project overview',
                    icon: HomeSimpleDoor,
                    exact: true,
                  }}
                  collapsed={collapsed}
                  labelCls={labelCls}
                  onNavigate={onNavigate}
                  pathname={pathname}
                  hash={hash}
                  current={matchesNavPath(pathname, { to: home.to, exact: true })}
                  scope={homeScope ?? home.search}
                />
              </li>
            </ul>
          )}
          {groups.map((group, gi) => (
            <div key={group.title ?? `group-${gi}`} className={cn(group.bottom && 'mt-auto')}>
              {/* One fixed-height slot per group header, whichever face it
                wears — the heading when wide, a hairline when narrow — so
                the rows below never shift vertically during the change. */}
              {group.title && (
                <div className="relative h-6">
                  <p
                    className={cn(
                      'absolute bottom-1 left-2.5 text-xs font-medium text-muted-foreground/70',
                      labelCls
                    )}
                  >
                    {group.title}
                    {group.shared && (
                      <span
                        className="ml-1.5 font-normal text-muted-foreground/60"
                        title="Databases and buckets belong to your account, not to one project."
                      >
                        · shared
                      </span>
                    )}
                  </p>
                  <div
                    aria-hidden
                    className={cn(
                      'absolute inset-x-1 top-2.5 h-px bg-border',
                      sidebarLabelClass(!collapsed)
                    )}
                  />
                </div>
              )}

              <ul className="flex flex-col gap-px">
                {group.items.map((hub) => {
                  // Collapsed, the rail is 40px of icons — there is no room for a
                  // second level, and the hub tooltip is the whole affordance.
                  const disclosure = isDisclosureHub(hub);
                  const onBranch = currentHub?.to === hub.to;
                  if (!disclosure) {
                    return (
                      <li key={hub.to}>
                        <NavRow
                          item={hub}
                          collapsed={collapsed}
                          labelCls={labelCls}
                          onNavigate={onNavigate}
                          pathname={pathname}
                          hash={hash}
                          current={onBranch}
                          scope={linkScope}
                        />
                      </li>
                    );
                  }
                  const sections = sidebarSectionsFor(hub);
                  // Open unless shut: a hub nobody has closed is a hub whose
                  // contents should be readable without being asked for.
                  const open = !collapsed && !closedGroups.includes(hub.to);
                  return (
                    <li key={hub.to}>
                      <NavDisclosure
                        hub={hub}
                        open={open}
                        onToggle={() => toggleGroup(hub.to)}
                        onBranch={onBranch}
                        collapsed={collapsed}
                        labelCls={labelCls}
                      >
                        {sections.map((section) => (
                          <li key={`${section.to}-${section.label}`}>
                            <NavRow
                              item={section}
                              nested
                              collapsed={collapsed}
                              labelCls={labelCls}
                              onNavigate={onNavigate}
                              pathname={pathname}
                              hash={hash}
                              current={!collapsed && matchesNavPath(pathname, section)}
                              scope={linkScope}
                            />
                          </li>
                        ))}
                      </NavDisclosure>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
      )}
    </>
  );
}

// Section labels come from the nav config, so a renamed nav item cannot
// drift out of sync with the breadcrumb.

/**
 * Keep the workspace/path voice while linking back to the owning hub.
 */
function Breadcrumbs() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { workflows } = useData();
  const { account } = useAuth();

  const segments = pathname
    .replace(/^\/dashboard\/?/, '')
    .split('/')
    .filter(Boolean);
  const [section, detail] = segments;
  const appPage = section === 'apps' && Boolean(detail) && detail !== 'new';
  // Only an app page needs to know its project; elsewhere this stays idle.
  const membership = useProjectMembership(appPage ? (account?.id ?? '') : '');
  const scope = useProjectScope();
  // Inside a project the switcher names it, so the trail doesn't again.
  const project = appPage && !scope.project ? membership.projectOfApp.get(detail) : undefined;
  const hub = findNavHub(pathname);
  const pageLabel = section ? (SECTION_LABELS[section] ?? section) : 'Overview';
  const trail: { label: string; to?: string; search?: Record<string, string> }[] = [];
  const projectPage = section === 'projects' && Boolean(detail);
  // Inside a project, its own page and its apps' pages hang off the switcher.
  if (hub && (hub.label !== pageLabel || detail) && !(scope.project && (projectPage || appPage))) {
    trail.push({ label: hub.label, to: hub.to });
  }
  if (!(['apps', 'projects'].includes(section) && detail)) trail.push({ label: pageLabel });
  if (projectPage && !scope.project) trail.push({ label: detail });
  if (project)
    trail.push({ label: project, to: `/dashboard/projects/${encodeURIComponent(project)}` });
  // A release page trails through its app and the app's Deployments tab.
  const releasePage = appPage && segments[2] === 'releases' && Boolean(segments[3]);
  if (section === 'apps' && detail) {
    trail.push({
      label: detail === 'new' ? 'New app' : (workflows.find((w) => w.id === detail)?.name ?? 'App'),
      ...(releasePage ? { to: `/dashboard/apps/${encodeURIComponent(detail)}` } : {}),
    });
  }
  if (releasePage) {
    trail.push({
      label: 'Deployments',
      to: `/dashboard/apps/${encodeURIComponent(detail)}`,
      search: { tab: 'Deployments' },
    });
    trail.push({ label: 'Release' });
  }
  const orgSupport = section === 'orgs' && segments[2] === 'support';
  if (section === 'support' || orgSupport) {
    const conversation = orgSupport ? Boolean(segments[3]) : Boolean(detail);
    trail.splice(0, trail.length, {
      label: 'Support',
      ...(conversation
        ? {
            to: orgSupport
              ? `/dashboard/orgs/${encodeURIComponent(detail)}/support`
              : '/dashboard/support',
            ...(orgSupport ? {} : { search: { scope: 'personal' as const } }),
          }
        : {}),
    });
    if (conversation) trail.push({ label: 'Conversation' });
  }
  // An agent's page and the policy hang off the Agents list, not off a second "Agents".
  if (section === 'agents' && detail)
    trail.splice(
      0,
      trail.length,
      { label: 'Agents', to: '/dashboard/agents' },
      { label: detail === 'policy' ? 'Policy' : 'Agent' }
    );

  return (
    <nav
      aria-label="Breadcrumb"
      className="flex min-w-0 items-center gap-1.5 overflow-hidden text-sm"
    >
      <WorkspaceSwitcher />
      <ProjectSwitcher />
      <EnvironmentSwitcher />

      {trail.map(({ label, to, search }, i) => {
        const last = i === trail.length - 1;
        return (
          <span
            key={i}
            className={cn(
              'hidden min-w-0 items-center gap-1.5',
              last ? '@lg/topbar:flex' : '@3xl/topbar:flex'
            )}
          >
            <span aria-hidden className="shrink-0 text-muted-foreground/40">
              /
            </span>
            {to && !last && !matchesNavPath(pathname, { to, exact: true }) ? (
              <Link
                to={to}
                search={search}
                activeOptions={{ exact: true }}
                className="pressable truncate rounded-md px-1 py-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                {label}
              </Link>
            ) : (
              <span
                aria-current={last ? 'page' : undefined}
                className={cn('truncate', last ? 'text-foreground' : 'text-muted-foreground')}
              >
                {label}
              </span>
            )}
          </span>
        );
      })}
    </nav>
  );
}

/**
 * Account control — identity and sign-out belong together, in one place.
 * A real Radix menu: the previous hand-rolled version declared `role="menu"`
 * but had no arrow-key model, no focus move, and no focus restore.
 */
function AccountMenu({ onSignOut }: { onSignOut: () => void }) {
  const { user } = useAuth();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Account"
        className="account-shine inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-card text-[11px] font-medium text-foreground outline-none transition-colors duration-150 hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[state=open]:bg-muted sm:size-9"
      >
        <span aria-hidden="true">{user?.initials ?? 'GG'}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={10}
        collisionPadding={12}
        className="account-shine w-64 max-w-[calc(100vw-1.5rem)] rounded-xl border-transparent p-1.5"
      >
        <DropdownMenuLabel className="px-2.5 py-2.5">
          <p className="truncate text-sm font-medium text-foreground">{user?.name}</p>
          <p className="mt-0.5 truncate text-xs font-normal text-muted-foreground">{user?.email}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator className="mx-2.5 my-1" />
        <DropdownMenuItem asChild className="min-h-11 rounded-lg sm:min-h-10">
          <Link to="/dashboard/settings">
            <Settings aria-hidden="true" className="size-4" />
            Workspace settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={onSignOut}
          className="min-h-11 rounded-lg data-[highlighted]:bg-destructive/10 data-[highlighted]:text-destructive sm:min-h-10"
        >
          <LogOut aria-hidden="true" className="size-4" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * One outage, said once.
 *
 * Without this every panel on the page reports the same unreachable API
 * separately, which reads as many independent failures instead of one.
 */
function UnreachableBanner() {
  const { apiReachable, refreshAccount } = useAuth();
  const [retrying, setRetrying] = useState(false);
  if (apiReachable) return null;

  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-3 rounded-lg border px-4 py-3 text-sm"
      style={{
        borderColor: 'color-mix(in oklab, var(--status-warning) 40%, transparent)',
        background: 'color-mix(in oklab, var(--status-warning) 8%, transparent)',
      }}
    >
      <CloudXmark className="h-4 w-4 shrink-0" style={{ color: 'var(--status-warning)' }} />
      <p className="text-foreground">
        Cannot reach the API.{' '}
        <span className="text-muted-foreground">
          Pages show what they know and nothing more — no figure here is stale.
        </span>
      </p>
      <button
        type="button"
        disabled={retrying}
        onClick={() => {
          setRetrying(true);
          void refreshAccount()
            .catch(() => {})
            .finally(() => setRetrying(false));
        }}
        className="pressable ml-auto rounded-full bg-muted px-3 py-1 text-xs hover:border-border-secondary disabled:opacity-50"
      >
        {retrying ? 'Checking…' : 'Check again'}
      </button>
    </div>
  );
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  // Persisted, so the sidebar keeps its width across navigations and reloads.
  const [collapsed, setCollapsed] = useState(readCollapsed);
  // Hovering (or keyboard focus entering) the collapsed rail expands it as
  // an overlay — the content column does not shift, so it is a peek, not a
  // relayout. Pinning it open is still ⌘B / the footer toggle. Both edges
  // carry intent delays: a cursor crossing the rail on its way somewhere
  // else should not flap it open and shut.
  const [railHovered, setRailHovered] = useState(false);
  const railCollapsed = collapsed && !railHovered;
  const railRef = useRef<HTMLElement>(null);
  const railPointerInside = useRef(false);
  const railTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const clearRailTimer = useCallback(() => clearTimeout(railTimer.current), []);
  const enterRail = () => {
    railPointerInside.current = true;
    clearRailTimer();
    if (collapsed) railTimer.current = setTimeout(() => setRailHovered(true), 100);
  };
  const leaveRail = () => {
    railPointerInside.current = false;
    clearRailTimer();
    railTimer.current = setTimeout(() => {
      if (!railRef.current?.contains(document.activeElement)) setRailHovered(false);
    }, 140);
  };
  useEffect(() => clearRailTimer, [clearRailTimer]);
  const drawerRef = useRef<HTMLElement>(null);
  useFocusTrap(drawerRef, mobileOpen);
  const reduce = useReducedMotion();

  const toggleCollapsed = useCallback(() => {
    // A keyboard collapse must not strand focus inside an inert nested group.
    const focused = document.activeElement;
    if (!collapsed && focused instanceof HTMLElement && railRef.current?.contains(focused)) {
      const panel = focused.closest('[data-sidebar-panel]');
      panel?.parentElement?.querySelector<HTMLElement>('[data-sidebar-disclosure]')?.focus();
    }
    clearRailTimer();
    setRailHovered(false);
    setCollapsed((v) => !v);
  }, [collapsed, clearRailTimer]);
  useEffect(() => {
    window.localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0');
  }, [collapsed]);
  const { signOut } = useAuth();
  const { toast } = useToast();
  const sweepNavigate = useSweepNavigate();
  const navigate = useNavigate();

  // ⌘K / Ctrl+K anywhere in the dashboard; ⌘B toggles the rail, the same
  // binding editors use; Escape closes the mobile drawer. `g` then a letter
  // jumps between sections, vi-style — the CLI-first crowd's home turf.
  const chordArm = useRef(0);
  useEffect(() => {
    // The g-chord map: g then one of these. Kept beside the handler so a new
    // section is one line away from a shortcut.
    const CHORDS = {
      o: '/dashboard',
      a: '/dashboard/apps',
      t: '/dashboard/templates',
      i: '/dashboard/import',
      d: '/dashboard/releases',
      b: '/dashboard/builds',
      c: '/dashboard/crons',
      q: '/dashboard/queues',
      l: '/dashboard/logs',
      u: '/dashboard/usage',
      k: '/dashboard/keys',
      s: '/dashboard/settings',
    } as const;
    const typingTarget = (t: EventTarget | null) =>
      t instanceof HTMLElement &&
      (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);

    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;

      // Chords never fire while typing, with modifiers held, or under a
      // dialog — a palette or modal owns the keyboard while it is up.
      if (
        !mod &&
        !e.altKey &&
        !typingTarget(e.target) &&
        !document.querySelector('[role="dialog"][aria-modal="true"]')
      ) {
        if (chordArm.current > Date.now()) {
          chordArm.current = 0;
          const to = CHORDS[e.key.toLowerCase() as keyof typeof CHORDS];
          if (to) {
            e.preventDefault();
            void navigate({ to });
            return;
          }
        } else if (e.key.toLowerCase() === 'g') {
          chordArm.current = Date.now() + 900;
          return;
        }
      }
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => {
          // Never open behind another dialog — a Modal already holds the
          // focus trap, and a palette underneath it would fight for the
          // keyboard. (Open palettes still close: they match the selector
          // themselves, and !v is then false.)
          if (!v && document.querySelector('[role="dialog"][aria-modal="true"]')) return v;
          return !v;
        });
      }
      if (mod && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        toggleCollapsed();
      }
      if (e.key === 'Escape') setMobileOpen(false);
    };
    // The overview's search field opens the same palette; it reaches the
    // shell through this event so the two stay uncoupled.
    const onOpenPalette = () => {
      setPaletteOpen((v) => {
        if (!v && document.querySelector('[role="dialog"][aria-modal="true"]')) return v;
        return true;
      });
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('gregale:open-palette', onOpenPalette);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('gregale:open-palette', onOpenPalette);
    };
  }, [navigate, toggleCollapsed]);

  // Every dashboard navigation lands in the overview's Recents column.
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  useEffect(() => {
    recordVisit(pathname);
  }, [pathname]);

  // Toasts render at the root, outside this tree, so the dark palette has to
  // reach them too: mirror `console` onto <html> while the shell is mounted.
  // The same pass retunes `theme-color`, or mobile browser chrome stays the
  // marketing site's paper white above the console's charcoal canvas.
  useEffect(() => {
    document.documentElement.classList.add('console');

    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const previous = meta?.content;
    if (meta) {
      meta.content = getComputedStyle(document.documentElement)
        .getPropertyValue('--background')
        .trim();
    }

    return () => {
      document.documentElement.classList.remove('console');
      if (meta && previous !== undefined) meta.content = previous;
    };
  }, []);

  // The drawer overlays the page, so the page beneath must not scroll.
  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [mobileOpen]);

  const handleSignOut = () => {
    // Clears the local session synchronously; the server call settles behind
    // the navigation. See `signOut` in `lib/auth.tsx`.
    void signOut();
    toast({ kind: 'info', title: 'Signed out' });
    sweepNavigate('/login');
  };

  // `console` re-declares the colour tokens to the dark palette for everything
  // beneath it. The shell and its 21 routes are written entirely in tokens, so
  // nothing below this line knows the marketing site is now light.
  return (
    // Iconoir draws at 1.5px, which goes faint at the 14–16px the console
    // works at, on a near-black ground. Set once here rather than per icon;
    // the landing keeps the lighter default, where the sizes are larger.
    <ProjectScopeProvider>
      <EnvironmentBannerProvider>
        <IconoirProvider iconProps={{ strokeWidth: 1.8 }}>
          <TooltipProvider>
            <ConfirmProvider>
              <div className="console min-h-screen bg-background text-foreground">
                <a
                  href="#main"
                  className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:text-sm focus:ring-2 focus:ring-ring"
                >
                  Skip to content
                </a>
                {/* Outside production, a thin line across the top says so. */}
                <EnvironmentLine />
                {/* Desktop sidebar */}
                <aside
                  ref={railRef}
                  onMouseEnter={enterRail}
                  onMouseLeave={leaveRail}
                  onFocus={() => {
                    clearRailTimer();
                    if (collapsed) setRailHovered(true);
                  }}
                  onBlur={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                      clearRailTimer();
                      if (!railPointerInside.current) setRailHovered(false);
                    }
                  }}
                  className={cn(
                    // The stored width is applied before first paint (readCollapsed
                    // in the state initializer), so this transition only ever runs
                    // on a real hover or toggle, never on load. Horizontal padding
                    // is constant across both widths — geometry that never moves
                    // is what keeps the expansion smooth.
                    'fixed inset-y-0 left-0 z-30 hidden flex-col overflow-hidden border-r border-border bg-card px-3 py-4 transition-[width] lg:flex',
                    sidebarSizeClass(railCollapsed),
                    railCollapsed ? 'w-16' : 'w-56',
                    // Hover-expanded over pinned-collapsed content: a floating
                    // peek, so it carries elevation the pinned states do not.
                    collapsed && !railCollapsed && 'shadow-elevation-3'
                  )}
                >
                  <SidebarBody
                    collapsed={railCollapsed}
                    onOpenSearch={() => setPaletteOpen(true)}
                  />

                  {/* Identity and sign-out live in the top bar's account menu, so the
            sidebar footer holds only the collapse toggle. */}
                  <div className="mt-auto shrink-0 overflow-hidden border-t border-border pt-2">
                    <Tooltip
                      content={`${collapsed ? 'Pin sidebar open' : 'Collapse sidebar'} (⌘B)`}
                      side="right"
                    >
                      <button
                        type="button"
                        onClick={toggleCollapsed}
                        aria-label={collapsed ? 'Pin sidebar open' : 'Collapse sidebar'}
                        aria-keyshortcuts="Meta+B Control+B"
                        className="pressable flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        {collapsed ? (
                          <SidebarExpand className="h-4 w-4 shrink-0" />
                        ) : (
                          <SidebarCollapse className="h-4 w-4 shrink-0" />
                        )}
                        <span className={sidebarLabelClass(railCollapsed)}>
                          {collapsed ? 'Pin open' : 'Collapse'}
                        </span>
                      </button>
                    </Tooltip>
                  </div>
                </aside>

                {/* Mobile drawer. The palette, the modal, and the toasts all move —
              the drawer matching them is what makes the chrome feel like one
              surface. Backdrop fades; the panel slides in from the edge it
              belongs to, or cross-fades under reduced motion. */}
                <AnimatePresence>
                  {mobileOpen && (
                    <motion.button
                      key="drawer-backdrop"
                      aria-hidden="true"
                      tabIndex={-1}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.15 }}
                      className="fixed inset-0 z-50 bg-overlay/50 backdrop-blur-sm lg:hidden"
                      onClick={() => setMobileOpen(false)}
                    />
                  )}
                  {mobileOpen && (
                    <motion.aside
                      key="drawer-panel"
                      ref={drawerRef}
                      role="dialog"
                      aria-modal="true"
                      aria-label="Navigation"
                      initial={reduce ? { opacity: 0 } : { x: '-100%' }}
                      animate={reduce ? { opacity: 1 } : { x: 0 }}
                      exit={reduce ? { opacity: 0 } : { x: '-100%' }}
                      transition={{ duration: 0.25, ease: EASE }}
                      className="fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-border bg-card px-3 py-5 lg:hidden"
                    >
                      <button
                        aria-label="Close navigation"
                        className="pressable absolute right-3 top-4 rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                        onClick={() => setMobileOpen(false)}
                      >
                        <Xmark className="h-4 w-4" />
                      </button>
                      <SidebarBody
                        onNavigate={() => setMobileOpen(false)}
                        onOpenSearch={() => setPaletteOpen(true)}
                      />
                    </motion.aside>
                  )}
                </AnimatePresence>

                <div
                  className={cn(
                    'min-h-screen transition-[padding]',
                    sidebarSizeClass(collapsed),
                    collapsed ? 'lg:pl-16' : 'lg:pl-56'
                  )}
                >
                  {/* Top bar */}
                  <header className="@container/topbar sticky top-0 z-20 border-b border-border bg-background px-4 sm:px-6">
                    <div className="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-1 py-0.5">
                      <div className="flex min-w-[min(3.25rem,100%)] flex-1 items-center gap-2">
                        <button
                          aria-label="Open navigation"
                          className="pressable shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground lg:hidden"
                          onClick={() => setMobileOpen(true)}
                        >
                          <Menu className="h-4 w-4" />
                        </button>
                        <Breadcrumbs />
                      </div>
                      <div className="ml-auto flex max-w-full min-w-0 flex-wrap items-center justify-end gap-1.5">
                        <NeedsAttentionButton />
                        <SupportNotificationsButton />
                        <NewAppButton />
                        {/* Search lives on the overview; ⌘K also opens the palette. */}
                        <AccountMenu onSignOut={handleSignOut} />
                      </div>
                    </div>
                  </header>

                  <main id="main" tabIndex={-1} className="px-4 py-6 outline-none sm:px-6">
                    {/* Wide enough for a dense table, still a measure: past ~1280px
                a label/value pair stops scanning as a pair. */}
                    <div className="mx-auto flex max-w-[1280px] flex-col gap-5">
                      <UnreachableBanner />
                      <VerifyEmailNotice />
                      <div className="console-page flex flex-col gap-5">
                        <DashboardSecondaryNavigation />
                        {children}
                      </div>
                    </div>
                  </main>
                </div>

                <CommandPalette
                  open={paletteOpen}
                  onOpenChange={setPaletteOpen}
                  onSignOut={handleSignOut}
                  onToggleSidebar={toggleCollapsed}
                />
              </div>
            </ConfirmProvider>
          </TooltipProvider>
        </IconoirProvider>
      </EnvironmentBannerProvider>
    </ProjectScopeProvider>
  );
}
