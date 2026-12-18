import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import type {
  FixRetentionDays,
  FixRetentionSnapshot,
  ReleaseRecoveryValidation,
} from '@/lib/api/product-analytics';
import { withRouter } from '@/test/router';
import { RecoveryValidationHistory } from './release-recovery-validation';

const dayMs = 24 * 60 * 60 * 1000;
const mobile: FixRetentionSnapshot['segment'] = {
  property: 'device',
  kind: 'value',
  value: 'mobile',
};

function capture(
  activationAt: string,
  days: FixRetentionDays,
  entryDays = 1
): FixRetentionSnapshot {
  const at = Date.parse(activationAt);
  const date = (offset: number) => new Date(at + offset * dayMs).toISOString();
  const beforeEnd = -(days + 1);
  return {
    segment: mobile,
    path: 'retry_payment',
    return: { event: 'paid' },
    follow_up_days: days,
    as_of: date(entryDays + days + 1),
    captured_at: date(entryDays + days + 1),
    before: {
      from: date(beforeEnd - entryDays),
      until: date(beforeEnd),
      affected: 50,
      eligible: 50,
      returned: 15,
      rate: 0.3,
    },
    after: {
      from: activationAt,
      until: date(entryDays),
      affected: 60,
      eligible: 60,
      returned: 27,
      rate: 0.45,
    },
    gap_pp: 15,
    overlap: 0,
    full_pre_fix_baseline: true,
    before_crosses_fix: false,
  };
}

function validation(
  release_id: string,
  snapshot: FixRetentionSnapshot,
  retention_snapshots: ReleaseRecoveryValidation['retention_snapshots']
): ReleaseRecoveryValidation {
  const period = { entrants: 100, reached_step: 80, completed: 50, hit_path: 15 };
  return {
    release_id,
    before: { ...period, from: snapshot.before.from, until: snapshot.before.until },
    after: { ...period, from: snapshot.after.from, until: snapshot.after.until },
    observation_until: snapshot.as_of,
    saved_at: snapshot.as_of,
    retention_snapshots,
  };
}

it('compares retention for matching segments, durations, and entry windows and opens the exact evidence', async () => {
  const scope = { accountId: 'acct', organization: 'team', slug: 'shop', environment: 'staging' };
  const currentId = 'aa111111-0000-4000-8000-000000000001';
  const priorId = 'bb222222-0000-4000-8000-000000000002';
  const current = {
    ...capture('2026-12-18T09:00:00Z', 7),
    target: { improvement_bps: 500, min_accounts: 50 },
    assessment: { status: 'target_met', observed_improvement_pp: 15 },
  } satisfies FixRetentionSnapshot;
  const prior = {
    ...capture('2026-12-10T09:00:00Z', 7),
    target: { improvement_bps: 2_000, min_accounts: 50 },
    assessment: { status: 'target_missed', observed_improvement_pp: 15 },
    // The earlier release was captured later. Sort by release time.
    captured_at: '2027-01-01T09:00:00Z',
  } satisfies FixRetentionSnapshot;
  const longer = capture('2026-12-16T09:00:00Z', 7, 3);
  const shorter = capture(prior.after.from, 3);
  shorter.after = { ...shorter.after, affected: 0, eligible: 0, returned: 0, rate: undefined };
  shorter.gap_pp = undefined;
  const legacy = {
    ...capture('2026-12-14T09:00:00Z', 7),
    full_pre_fix_baseline: undefined,
    before_crosses_fix: true,
  };
  const other: FixRetentionSnapshot['segment'] = {
    property: 'device',
    kind: 'other',
    exclude_values: ['tablet', 'desktop'],
  };

  render(
    withRouter(
      <RecoveryValidationHistory
        scope={scope}
        review="review"
        recovery="recovery"
        current={{
          activation_id: currentId,
          validation: validation('aaaa1111-release', current, {
            0: { 7: current },
            1: { 7: { ...current, segment: other } },
          }),
        }}
        history={[
          {
            activation_id: priorId,
            window_days: 1,
            validation: validation('bbbb2222-release', prior, {
              2: { 7: prior, 3: shorter },
              3: { 7: { ...prior, segment: { ...other, exclude_values: ['desktop', 'tablet'] } } },
              4: { 7: { ...prior, segment: { ...other, exclude_values: ['tablet'] } } },
            }),
          },
          {
            activation_id: 'longer',
            window_days: 3,
            validation: validation('cccc3333-release', longer, { 0: { 7: longer } }),
          },
          {
            activation_id: 'legacy',
            window_days: 1,
            validation: validation('dddd4444-release', legacy, { 0: { 7: legacy } }),
          },
        ]}
      />
    )
  );
  const comparison = within(
    await screen.findByRole('region', { name: 'Compare retention across fixes' })
  );
  const table = within(comparison.getByRole('table', { name: 'Saved retention by fix' }));
  const user = userEvent.setup();
  expect(
    table.getAllByRole('rowheader').map((header) => header.querySelector('code')?.textContent)
  ).toEqual(['aaaa111', 'bbbb222']);
  const currentRow = within(table.getByRole('row', { name: /^Release aaaa111/ }));
  expect(currentRow.getByText('Current fix')).toBeVisible();
  expect(currentRow.getByText('30%')).toBeVisible();
  expect(currentRow.getByText('50 eligible accounts')).toBeVisible();
  expect(currentRow.getByText('45%')).toBeVisible();
  expect(currentRow.getByText('60 eligible accounts')).toBeVisible();
  expect(currentRow.getByText('+15 pp')).toBeVisible();
  expect(currentRow.getByText('Target met')).toBeVisible();
  const priorRow = within(table.getByRole('row', { name: /^Release bbbb222/ }));
  expect(priorRow.getByText('Target missed')).toBeVisible();
  const evidence = new URL(
    priorRow
      .getByRole('link', { name: 'Open saved 7-day comparison for release bbbb222' })
      .getAttribute('href')!,
    window.location.origin
  );
  expect(evidence.pathname).toBe('/dashboard/projects/shop');
  expect(evidence.searchParams.get('env')).toBe('staging');
  expect(evidence.searchParams.get('analyticsOrg')).toBe('team');
  expect(JSON.parse(evidence.searchParams.get('retentionFix')!)).toEqual({
    review: 'review',
    recovery: 'recovery',
    activation: priorId,
    segment: 2,
    savedDays: 7,
  });

  const entryWindow = comparison.getByRole('combobox', { name: 'Entry window per period' });
  await user.selectOptions(
    entryWindow,
    within(entryWindow).getByRole('option', { name: '3 days' })
  );
  expect(table.getAllByRole('rowheader')).toHaveLength(1);
  expect(table.getByRole('rowheader', { name: /^Release cccc333/ })).toBeVisible();
  expect(comparison.getByText(/One fix has a saved comparison/)).toBeVisible();

  await user.selectOptions(comparison.getByRole('combobox', { name: 'Follow-up duration' }), '3');
  expect(table.getAllByRole('rowheader')).toHaveLength(1);
  expect(table.getByRole('rowheader', { name: /^Release bbbb222/ })).toBeVisible();
  expect(table.getByText('0 eligible accounts')).toBeVisible();
  expect(table.getAllByText('—')).toHaveLength(2);

  const segment = comparison.getByRole('combobox', { name: 'Segment' });
  await user.selectOptions(
    segment,
    comparison.getByRole('option', { name: 'device · Other values (excludes desktop, tablet)' })
  );
  expect(table.getAllByRole('rowheader')).toHaveLength(2);
  await user.selectOptions(
    segment,
    comparison.getByRole('option', { name: 'device · Other values (excludes tablet)' })
  );
  expect(table.getAllByRole('rowheader')).toHaveLength(1);
  expect(table.getByRole('rowheader', { name: /^Release bbbb222/ })).toBeVisible();
});
