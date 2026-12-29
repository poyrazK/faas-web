import { createContext, createElement, useContext, useMemo, type ReactNode } from 'react';
import { useRouterState } from '@tanstack/react-router';
import { useAuth } from '@/lib/auth';
import { useData } from '@/lib/store';
import { useProjectMembership } from '@/lib/api/projects';

/**
 * The project the console is looking at, Supabase-style: pick a project first,
 * then everything in the sidebar is about that project.
 *
 * The choice lives in the URL as `?project=<slug>` — shareable, and kept as
 * you move between pages (the dashboard route retains it) — except on a
 * project's own page, whose path names it. Apps that belong to no project are
 * one more scope, `_standalone`, which no real slug can collide with (slugs
 * start with a letter or digit).
 *
 * The API has no "filter by project" on account-wide reads, so a page scopes
 * itself by the project's apps: project details list their workloads, and an
 * app outside every project is standalone. Until membership has loaded, the
 * app set is `null` — a page must wait rather than show everything.
 */

export const STANDALONE = '_standalone';
const SLUG = /^(?:_standalone|[a-z0-9][a-z0-9-]{0,62})$/;

export function validateProjectSearch(search: Record<string, unknown>): { project?: string } {
  return typeof search.project === 'string' && SLUG.test(search.project)
    ? { project: search.project }
    : {};
}

/** The project a location points at: a project's own page first, then `?project=`. */
export function projectOfLocation(
  pathname: string,
  search: Record<string, unknown>
): string | null {
  const page = /^\/dashboard\/projects\/([^/]+)/.exec(pathname)?.[1];
  if (page) return decodeURIComponent(page);
  return validateProjectSearch(search).project ?? null;
}

export const projectLabel = (slug: string) => (slug === STANDALONE ? 'Standalone apps' : slug);

/**
 * Pages that belong to the account rather than to any project: the way in
 * (Overview, the Projects list) and the account's own pages. Everywhere else
 * the rail is the project menu — scoped to the chosen project, or across all
 * apps when a page is opened without one (a bookmark, ⌘K).
 */
const ACCOUNT_PATHS = [
  /^\/dashboard\/?$/,
  /^\/dashboard\/projects\/?$/,
  /^\/dashboard\/(usage|limits|budgets|invoices|plans|agents|sandbox-jobs|audit|settings|account|support)(\/|$)/,
  /^\/dashboard\/orgs\/[^/]+\/support(\/|$)/,
  /^\/dashboard\/apps\/new(\/|$)/,
];

export const isAccountPath = (pathname: string) => ACCOUNT_PATHS.some((re) => re.test(pathname));

export interface ProjectScope {
  /** The scoped project's slug (or `_standalone`), or null at account level. */
  project: string | null;
  label: string;
  /** Slugs of the apps in scope; null while membership is loading or at account level. */
  appSlugs: Set<string> | null;
  /** True once membership has loaded (or failed) for a scoped project. */
  settled: boolean;
  /** Every project the switcher can offer, plus standalone when there are such apps. */
  choices: { slug: string; label: string }[];
}

const UNSCOPED: ProjectScope = {
  project: null,
  label: '',
  appSlugs: null,
  settled: true,
  choices: [],
};

const ProjectScopeContext = createContext<ProjectScope>(UNSCOPED);

/**
 * Computes the scope once for the whole dashboard (one membership read) and
 * shares it. Outside the shell there is no project: everything is in scope.
 */
export function ProjectScopeProvider({ children }: { children: ReactNode }) {
  return createElement(ProjectScopeContext.Provider, { value: useComputedScope() }, children);
}

/** The project the console is looking at; account level outside the dashboard shell. */
export function useProjectScope(): ProjectScope {
  return useContext(ProjectScopeContext);
}

function useComputedScope(): ProjectScope {
  const { pathname, search } = useRouterState({
    select: (s) => ({ pathname: s.location.pathname, search: s.location.search }),
  });
  const named = projectOfLocation(pathname, (search ?? {}) as Record<string, unknown>);
  const { account } = useAuth();
  const { workflows } = useData();
  const membership = useProjectMembership(account?.id ?? '');

  return useMemo(() => {
    const standalone = workflows.filter((app) => !membership.projectOfApp.has(app.id));
    const ready = membership.state === 'ready';
    // An app's page opened without a project (a bookmark, a link) belongs to
    // the app's own project, which membership names once it has loaded.
    const appPage = /^\/dashboard\/apps\/(?!new(?:\/|$))([^/]+)/.exec(pathname)?.[1];
    const project =
      named ??
      (appPage && ready && workflows.some((app) => app.id === appPage)
        ? (membership.projectOfApp.get(appPage) ?? STANDALONE)
        : null);
    const choices = [
      ...membership.projects.map((p) => ({ slug: p.slug, label: p.slug })),
      ...(ready && standalone.length
        ? [{ slug: STANDALONE, label: projectLabel(STANDALONE) }]
        : []),
    ];
    if (!project) return { project, label: '', appSlugs: null, settled: true, choices };
    const appSlugs = !ready
      ? null
      : project === STANDALONE
        ? new Set(standalone.map((app) => app.id))
        : new Set((membership.workloadsOf.get(project) ?? []).map((w) => w.slug));
    return {
      project,
      label: projectLabel(project),
      appSlugs,
      settled: membership.state !== 'pending',
      choices,
    };
  }, [named, pathname, workflows, membership]);
}

/** Keep only what belongs to the scoped project's apps; everything at account level. */
export function inScope<T>(rows: T[], scope: ProjectScope, slugOf: (row: T) => string): T[] {
  if (!scope.project) return rows;
  if (!scope.appSlugs) return [];
  return rows.filter((row) => scope.appSlugs!.has(slugOf(row)));
}
