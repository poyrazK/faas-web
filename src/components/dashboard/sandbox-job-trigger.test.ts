import { describe, expect, it } from 'vitest';
import type { SandboxJobTrigger } from '@/lib/api/sandbox-jobs';
import {
  draftOfTrigger,
  manualRunNote,
  sameTrigger,
  triggerErrors,
  triggerOfDraft,
} from './sandbox-job-trigger';

const FULL: SandboxJobTrigger = {
  repository: 'acme/api',
  installation_id: 7,
  base_branches: ['main'],
  push_branches: ['main', 'release'],
  schedule: { cron: '0 3 * * *', timezone: 'Europe/Istanbul', branch: 'main' },
  matrix: { NODE: ['20', '22'] },
  changes: { include: ['web/**'] },
  merge_result: true,
  skip_failure_email: true,
};

describe('a trigger through the dialog', () => {
  it('stays the same when nothing is edited', () => {
    expect(triggerOfDraft(FULL, draftOfTrigger(FULL))).toEqual(FULL);
  });

  it('does not send back what the server reports about the schedule', () => {
    const current = {
      ...FULL,
      schedule: { ...FULL.schedule!, next_run_at: 'x', last_error: 'missed' },
    };
    expect(triggerOfDraft(current, draftOfTrigger(current)).schedule).toEqual(FULL.schedule);
  });

  it('drops the settings that the new choices make invalid', () => {
    const draft = draftOfTrigger(FULL);
    expect(
      triggerOfDraft(FULL, { ...draft, pullRequests: false, pushes: false, timezone: 'UTC' })
    ).toEqual({
      repository: 'acme/api',
      installation_id: 7,
      skip_pull_requests: true,
      schedule: { cron: '0 3 * * *', branch: 'main' },
      matrix: FULL.matrix,
      skip_failure_email: true,
    });
    expect(triggerOfDraft(FULL, { ...draft, pushes: false, scheduled: false })).toEqual({
      repository: 'acme/api',
      installation_id: 7,
      base_branches: ['main'],
      matrix: FULL.matrix,
      changes: FULL.changes,
      merge_result: true,
    });
  });

  it('compares settings, not what the server reports', () => {
    const later = { ...FULL, schedule: { ...FULL.schedule!, next_run_at: 'x' } };
    expect(sameTrigger(FULL, later)).toBe(true);
    expect(sameTrigger(FULL, { ...FULL, matrix: { NODE: ['24'] } })).toBe(false);
    expect(sameTrigger(null, FULL)).toBe(false);
    expect(sameTrigger(null, null)).toBe(true);
  });

  it('says what a run by hand leaves out', () => {
    expect(manualRunNote(null)).toBeUndefined();
    expect(manualRunNote({ repository: 'acme/api' })).toBeUndefined();
    expect(manualRunNote({ repository: 'acme/api', workflow: 'ship' })).toMatch(/pipeline ship/);
  });

  it('says what is wrong before the server does', () => {
    const draft = draftOfTrigger(null);
    expect(triggerErrors({ ...draft, repository: 'acme/api' })).toEqual({});
    expect(
      triggerErrors({ ...draft, repository: 'api', pullRequests: false, pushes: false })
    ).toEqual({
      repository: 'Enter a repository as owner/name.',
      events: 'Choose at least one way to start the job.',
    });
    expect(
      triggerErrors({
        ...draft,
        repository: 'acme/api',
        pushes: true,
        scheduled: true,
        cron: '*/15 * * * *',
        scheduleBranch: 'a b',
      })
    ).toEqual({
      push_branches: 'Enter at least one branch.',
      schedule: 'Run it at most once an hour.',
      branch: 'Enter one branch.',
    });
  });
});
