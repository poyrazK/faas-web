import type { SandboxJobTrigger } from '@/lib/api/sandbox-jobs';
import { parseCron, shortestGapMinutes } from '@/lib/cron-explain';

/** The parts of a trigger the dialog edits, as its controls hold them. */
export interface TriggerDraft {
  repository: string;
  /** Known when the repository was picked from the installation's list. */
  installationId?: number;
  pullRequests: boolean;
  baseBranches: string;
  pushes: boolean;
  pushBranches: string;
  scheduled: boolean;
  cron: string;
  timezone: string;
  scheduleBranch: string;
}

export function draftOfTrigger(trigger: SandboxJobTrigger | null): TriggerDraft {
  const { schedule } = trigger ?? {};
  return {
    repository: trigger?.repository ?? '',
    installationId: trigger?.installation_id,
    pullRequests: !trigger?.skip_pull_requests,
    baseBranches: trigger?.base_branches?.join(', ') ?? '',
    pushes: Boolean(trigger?.push_branches?.length),
    pushBranches: trigger?.push_branches?.join(', ') ?? '',
    scheduled: Boolean(schedule),
    cron: schedule?.cron ?? '0 3 * * *',
    timezone: schedule?.timezone || 'UTC',
    scheduleBranch: schedule?.branch ?? 'main',
  };
}

const names = (text: string) => [...new Set(text.split(/[\s,]+/).filter(Boolean))];

/**
 * The trigger to store. PUT replaces the whole trigger, so what the dialog does
 * not edit is carried over, except settings the new choices make invalid
 * (faas `SandboxJobTrigger.Validate`).
 */
export function triggerOfDraft(
  current: SandboxJobTrigger | null,
  draft: TriggerDraft
): SandboxJobTrigger {
  const next: SandboxJobTrigger = { ...current, repository: draft.repository.trim() };
  const base = names(draft.baseBranches);
  const push = draft.pushes ? names(draft.pushBranches) : [];
  const set = <K extends keyof SandboxJobTrigger>(
    key: K,
    value: SandboxJobTrigger[K] | false | 0
  ) => {
    if (value) next[key] = value;
    else delete next[key];
  };
  set('installation_id', draft.installationId);
  set('skip_pull_requests', !draft.pullRequests);
  set('base_branches', draft.pullRequests && base.length > 0 && base);
  set('push_branches', push.length > 0 && push);
  set(
    'schedule',
    draft.scheduled && {
      cron: draft.cron.trim(),
      ...(draft.timezone.trim() &&
        draft.timezone.trim() !== 'UTC' && { timezone: draft.timezone.trim() }),
      branch: draft.scheduleBranch.trim(),
    }
  );
  if (!draft.pullRequests) delete next.merge_result;
  if (!draft.pullRequests && push.length === 0) delete next.changes;
  if (!draft.scheduled && push.length === 0) delete next.skip_failure_email;
  return next;
}

/** Whether two reads of a trigger hold the same settings. */
export function sameTrigger(a: SandboxJobTrigger | null, b: SandboxJobTrigger | null): boolean {
  const settings = (trigger: SandboxJobTrigger | null) =>
    trigger && JSON.stringify(triggerOfDraft(trigger, draftOfTrigger(trigger)));
  return settings(a) === settings(b);
}

/** What a run by hand does not do, or undefined when it does the same. */
export function manualRunNote(trigger: SandboxJobTrigger | null): string | undefined {
  if (trigger?.workflow) {
    return `This runs only this job, not the pipeline ${trigger.workflow} that GitHub starts.`;
  }
  const names = Object.keys(trigger?.matrix ?? {});
  if (names.length === 0) return undefined;
  return `This runs the job once, without a value for ${names.join(', ')}. Only runs that GitHub or the schedule starts set the matrix.`;
}

/** Settings only the CLI and the API change, in words. */
export function otherSettings(trigger: SandboxJobTrigger): string[] {
  return [
    trigger.matrix && Object.keys(trigger.matrix).length > 0 && 'matrix',
    trigger.workflow && `pipeline ${trigger.workflow}`,
    trigger.changes && 'file filter',
    trigger.merge_result && 'merge result',
    trigger.skip_failure_email && 'no failure email',
  ].filter((setting): setting is string => Boolean(setting));
}

export type TriggerField = 'repository' | 'events' | 'push_branches' | 'schedule' | 'branch';

export function triggerErrors(draft: TriggerDraft): Partial<Record<TriggerField, string>> {
  const errors: Partial<Record<TriggerField, string>> = {};
  if (!repositoryName(draft.repository)) {
    errors.repository = 'Enter a repository as owner/name.';
  }
  if (!draft.pullRequests && !draft.pushes && !draft.scheduled) {
    errors.events = 'Choose at least one way to start the job.';
  }
  if (draft.pushes && names(draft.pushBranches).length === 0) {
    errors.push_branches = 'Enter at least one branch.';
  }
  if (draft.scheduled) {
    const cron = parseCron(draft.cron);
    const gap = cron.ok ? shortestGapMinutes(cron.cron) : undefined;
    if (!cron.ok) errors.schedule = 'Enter a five-field cron schedule.';
    else if (gap !== undefined && gap < 60) errors.schedule = 'Run it at most once an hour.';
    if (names(draft.scheduleBranch).length !== 1) errors.branch = 'Enter one branch.';
  }
  return errors;
}

export function repositoryName(text: string): boolean {
  return /^[\w.-]+\/[\w.-]+$/.test(text.trim());
}
