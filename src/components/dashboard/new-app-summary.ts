import type { AppSource } from './new-app-source';
import { publicAccessSummary } from './new-app-settings';
import { sourceName } from './new-app-sources';

export interface SummaryRow {
  key: string;
  label: string;
  value: string;
  /** Identifiers (names, refs, URLs) read better in the mono face. */
  mono?: boolean;
}

export interface SummaryInput {
  /** 0 Source, 1 Configure, 2 Review: rows appear once their step is reached. */
  step: 0 | 1 | 2;
  source?: AppSource;
  repo: string;
  ref: string;
  templateName?: string;
  /** A starter the wizard deploys on create (ADR-20261206162856). */
  starterDeploys?: boolean;
  /** A function written in the console: the file its first deploy carries. */
  handlerFile?: string;
  name: string;
  workspaceLabel: string;
  workspaceIsOrg: boolean;
  projectLabel?: string;
  appType: 'function' | 'app';
  runtimeLabel?: string;
  memoryMb: number;
  scaleToZero: boolean;
  visibility: 'public' | 'internal';
  /** The account's plan: it decides whether a public URL wants an API key. */
  plan?: string;
  predictedUrl?: string;
}

/**
 * What the app will be, as far as the person has told us. One list feeds the
 * rail (as it fills in) and Review (in full), so the two cannot drift. A row
 * appears only once its value is known: nothing here is a guessed default.
 */
export function summaryRows(i: SummaryInput): SummaryRow[] {
  if (!i.source) return [];
  const repoRef = `${i.repo.trim()}@${i.ref.trim() || 'main'}`;
  // A picked template rides in the Source row: its name is usually the app's
  // name too, and a row of its own would say the same thing twice.
  const source =
    i.source === 'template' && i.templateName
      ? `${sourceName(i.source)} · ${i.templateName}`
      : sourceName(i.source);
  const rows: SummaryRow[] = [{ key: 'source', label: 'Source', value: source }];
  if (i.source === 'git' && i.repo.trim())
    rows.push({ key: 'repository', label: 'Repository', value: repoRef, mono: true });
  if (i.name) rows.push({ key: 'name', label: 'Name', value: i.name, mono: true });
  if (i.workspaceIsOrg || i.step >= 2)
    rows.push({ key: 'workspace', label: 'Workspace', value: i.workspaceLabel });

  if (i.projectLabel) rows.push({ key: 'project', label: 'Project', value: i.projectLabel });
  if (i.step >= 1) {
    rows.push({
      key: 'type',
      label: 'How it runs',
      value: i.appType === 'app' ? 'Web app or API' : 'Function handler',
    });
    if (i.appType === 'function' && i.runtimeLabel)
      rows.push({ key: 'runtime', label: 'Runtime', value: i.runtimeLabel });
    rows.push({ key: 'memory', label: 'Memory', value: `${i.memoryMb} MB`, mono: true });
    rows.push({
      key: 'scale',
      label: 'When idle',
      value: i.scaleToZero ? 'Sleeps until the next request' : 'Keeps one instance running',
    });
    rows.push({
      key: 'visibility',
      label: 'Access',
      value:
        i.visibility === 'internal' ? 'Internal only. No public URL.' : publicAccessSummary(i.plan),
    });
  }
  if (i.step >= 2) {
    rows.push(
      i.source === 'git'
        ? {
            key: 'first-deploy',
            label: 'First deploy',
            value: `${repoRef}, right after create`,
            mono: true,
          }
        : i.source === 'function' && i.handlerFile
          ? {
              key: 'first-deploy',
              label: 'First deploy',
              value: `${i.handlerFile}, right after create`,
              mono: true,
            }
          : i.source === 'template' && i.starterDeploys && i.templateName
            ? {
                key: 'first-deploy',
                label: 'First deploy',
                value: `${i.templateName} starter, right after create`,
                mono: true,
              }
            : { key: 'first-deploy', label: 'First deploy', value: 'Later, from the CLI' }
    );
    rows.push(
      i.visibility === 'internal'
        ? { key: 'url', label: 'Public URL', value: 'None (internal service only)' }
        : i.predictedUrl
          ? { key: 'url', label: 'Public URL', value: i.predictedUrl, mono: true }
          : { key: 'url', label: 'Public URL', value: 'Assigned on create' }
    );
  }
  return rows;
}
