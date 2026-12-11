import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import { protectionKey } from '@/lib/api/object-storage';
import { spyApi } from '@/test/api';
import { BucketSettings } from './bucket-settings';
import { CleanupReclaimEstimate } from './cleanup-reclaim-estimate';
import { CleanupAffectedObjects } from './cleanup-affected-objects';

const mocks = vi.hoisted(() => ({
  access: vi.fn(),
  versioning: vi.fn(),
  lifecycle: vi.fn(),
  lifecycleHistory: vi.fn(),
  lifecycleDeletions: vi.fn(),
  setVersioning: vi.fn(),
  setLifecycle: vi.fn(),
  previewLifecycle: vi.fn(),
  clearLifecycle: vi.fn(),
  confirm: vi.fn(),
  toast: vi.fn(),
  encryption: vi.fn(),
  encryptionCaps: vi.fn(),
  setEncryption: vi.fn(),
  clearEncryption: vi.fn(),
  lock: vi.fn(),
  lockCaps: vi.fn(),
  setLock: vi.fn(),
  cors: vi.fn(),
  setCors: vi.fn(),
  clearCors: vi.fn(),
  notifications: vi.fn(),
}));
vi.mock('@/lib/api/capabilities', () => ({ useCapabilityAccess: mocks.access }));
vi.mock('@/components/ui/toast', () => ({ useToast: () => ({ toast: mocks.toast }) }));
vi.mock('@/components/ui/confirm', () => ({ useConfirm: () => mocks.confirm }));
vi.mock('@/lib/api/object-storage', async (original) => ({
  ...(await original<typeof import('@/lib/api/object-storage')>()),
  useBucketVersioning: mocks.versioning,
  useBucketLifecycle: mocks.lifecycle,
  useBucketLifecycleHistory: mocks.lifecycleHistory,
  useLifecycleDeletions: mocks.lifecycleDeletions,
  setBucketVersioning: mocks.setVersioning,
  setBucketLifecycle: mocks.setLifecycle,
  previewBucketLifecycle: mocks.previewLifecycle,
  clearBucketLifecycle: mocks.clearLifecycle,
  useBucketEncryption: mocks.encryption,
  useEncryptionCapabilities: mocks.encryptionCaps,
  setBucketEncryption: mocks.setEncryption,
  clearBucketEncryption: mocks.clearEncryption,
  useBucketObjectLock: mocks.lock,
  useObjectLockCapabilities: mocks.lockCaps,
  setBucketObjectLock: mocks.setLock,
  useBucketCors: mocks.cors,
  setBucketCors: mocks.setCors,
  clearBucketCors: mocks.clearCors,
  useBucketNotifications: mocks.notifications,
}));
const read = <T,>(data: T) => ({ data, isPending: false, error: null, refetch: vi.fn() });
const section = (name: string) => screen.getByRole('heading', { name }).closest('section')!;

afterEach(() => vi.restoreAllMocks());

const bucket = {
  id: 'bucket-one',
  name: 'assets',
  scope: 'default',
  region: 'us-east-1',
  state: 'ready' as const,
  public: false,
  created_at: '2026-10-01T00:00:00Z',
};
const versioning = (over: Record<string, unknown> = {}) => ({
  data: {
    bucket_id: 'bucket-one',
    desired_status: '',
    observed_status: '',
    state: 'ready',
    revision: 0,
    versions_required: false,
    updated_at: '2026-10-01T00:00:00Z',
    ...over,
  },
  isPending: false,
  error: null,
  refetch: vi.fn(),
});
const policy = (rules: unknown[]) => ({
  data: { bucket_id: 'bucket-one', revision: 1, rules, updated_at: '2026-10-01T00:00:00Z' },
  isPending: false,
  error: null,
  refetch: vi.fn(),
});

function show(props: { enabled?: boolean } = {}) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <BucketSettings bucket={bucket} slug="demo" onDelete={vi.fn()} deleting={false} {...props} />
    </QueryClientProvider>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.access.mockReturnValue({ access: 'on', refresh: vi.fn() });
  mocks.confirm.mockResolvedValue(true);
  mocks.versioning.mockReturnValue(versioning());
  mocks.lifecycle.mockReturnValue(policy([]));
  mocks.lifecycleHistory.mockReturnValue(read({ items: [] }));
  mocks.lifecycleDeletions.mockReturnValue(read({ items: [] }));
  mocks.encryption.mockReturnValue(read({ bucket_id: 'bucket-one', state: 'ready', revision: 0 }));
  mocks.encryptionCaps.mockReturnValue(
    read({
      algorithms: ['AES256', 'aws:kms'],
      key_ids: ['arn:gregale:kms:us-east-1:acct:key/app-data'],
      bucket_defaults: true,
    })
  );
  mocks.lock.mockReturnValue(
    read({
      bucket_id: 'bucket-one',
      state: 'ready',
      revision: 0,
      enabled_required: false,
      observed_known: true,
    })
  );
  mocks.lockCaps.mockReturnValue(
    read({
      bucket_configuration: true,
      default_event_hold: false,
      version_event_hold: false,
      write_event_hold: false,
      version_retention: true,
      version_legal_hold: true,
    })
  );
  mocks.cors.mockReturnValue(read({ bucket_id: 'bucket-one', revision: 0, rules: [] }));
  mocks.notifications.mockReturnValue(read({ bucket_id: 'bucket-one', revision: 0, rules: [] }));
});

describe('versioning', () => {
  it('turns versioning on after saying that writes pause', async () => {
    const user = userEvent.setup();
    mocks.setVersioning.mockResolvedValue(versioning({ desired_status: 'Enabled' }).data);
    show();
    expect(within(section('Versions')).getByText('Off')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Turn on versioning' }));
    expect(mocks.confirm).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Turn on versioning for assets?',
        description: expect.stringMatching(/pause for at least fifteen minutes/),
      })
    );
    await waitFor(() =>
      expect(mocks.setVersioning).toHaveBeenCalledWith('demo', 'bucket-one', 'Enabled')
    );
  });

  it('asks before suspending, as a destructive change', async () => {
    const user = userEvent.setup();
    mocks.versioning.mockReturnValue(
      versioning({ desired_status: 'Enabled', observed_status: 'Enabled' })
    );
    mocks.setVersioning.mockResolvedValue(versioning({ desired_status: 'Suspended' }).data);
    show();
    expect(within(section('Versions')).getByText('On')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Suspend versioning' }));
    expect(mocks.confirm).toHaveBeenCalledWith(
      expect.objectContaining({ destructive: true, confirmLabel: 'Suspend versioning' })
    );
    await waitFor(() =>
      expect(mocks.setVersioning).toHaveBeenCalledWith('demo', 'bucket-one', 'Suspended')
    );
  });

  it('does nothing when the confirm is dismissed', async () => {
    const user = userEvent.setup();
    mocks.confirm.mockResolvedValue(false);
    show();
    await user.click(screen.getByRole('button', { name: 'Turn on versioning' }));
    expect(mocks.setVersioning).not.toHaveBeenCalled();
  });

  it('follows a change in progress instead of offering another', () => {
    mocks.versioning.mockReturnValue(
      versioning({
        desired_status: 'Enabled',
        state: 'propagating',
        propagation_until: '2026-10-01T00:15:00Z',
        last_error_code: 'provider_uncertain',
      })
    );
    show();
    expect(screen.getByText('Changing')).toBeInTheDocument();
    expect(screen.getByText('Versioning is off, changing to on')).toBeInTheDocument();
    const progress = within(section('Versions')).getByRole('status');
    expect(within(progress).getByText('Propagating the change to storage.')).toBeInTheDocument();
    expect(within(progress).getByText('provider_uncertain')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /versioning/ })).not.toBeInTheDocument();
  });

  it('explains a conflict by its code, not its prose', async () => {
    const user = userEvent.setup();
    const conflict = new ApiError({
      status: 409,
      code: 'object_storage_conflict',
      title: 'Conflict',
      detail: 'Bucket is busy.',
    } as never);
    mocks.versioning.mockReturnValue(
      versioning({ desired_status: 'Enabled', observed_status: 'Enabled' })
    );
    mocks.setVersioning.mockRejectedValue(conflict);
    show();
    await user.click(screen.getByRole('button', { name: 'Suspend versioning' }));
    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(
        expect.objectContaining({
          kind: 'error',
          description: expect.stringMatching(/Object Lock keeps versioning on/),
        })
      )
    );
  });

  it('reads but does not change versioning while storage is off', () => {
    show({ enabled: false });
    expect(screen.getByRole('button', { name: 'Turn on versioning' })).toBeDisabled();
  });

  it('explains itself and reads nothing when the capability is off', () => {
    mocks.access.mockImplementation((id: string) => ({
      access: id === 'object-versioning' ? 'off' : 'on',
      refresh: vi.fn(),
    }));
    show();
    const panel = screen.getByRole('heading', { name: 'Versions' }).closest('section')!;
    expect(within(panel).getByText('Not enabled for this account')).toBeInTheDocument();
    expect(mocks.versioning).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: 'Cleanup rules' })).toBeInTheDocument();
  });
});

describe('cleanup rules', () => {
  it('adds a rule and saves the whole policy after a destructive confirm', async () => {
    const user = userEvent.setup();
    mocks.setLifecycle.mockResolvedValue(policy([{ id: 'r', status: 'Enabled' }]).data);
    show();
    await user.click(within(section('Cleanup rules')).getByRole('button', { name: 'Add rules' }));
    await user.click(screen.getByRole('button', { name: 'Add rule' }));
    await user.type(screen.getByLabelText('Only keys starting with'), 'tmp/');
    await user.selectOptions(screen.getByLabelText('Current objects'), 'days');
    await user.type(screen.getByLabelText('Days after writing'), '7');
    expect(
      screen.getByText('Delete objects under tmp/ 7 days after they are written')
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save rules' }));
    expect(mocks.confirm).toHaveBeenCalledWith(
      expect.objectContaining({
        destructive: true,
        description: expect.stringMatching(/cannot be recovered/),
      })
    );
    await waitFor(() =>
      expect(mocks.setLifecycle).toHaveBeenCalledWith('demo', 'bucket-one', [
        { status: 'Enabled', filter: { prefix: 'tmp/' }, expiration: { days: 7 } },
      ])
    );
  });

  it('previews the draft without saving and clears the report when the draft changes', async () => {
    const user = userEvent.setup();
    mocks.previewLifecycle.mockResolvedValueOnce({
      evaluated_at: '2026-11-27T00:00:00Z',
      scanned_objects: 50,
      partial: true,
      matches: [{ key: 'tmp/old.txt', rule_id: 'expire-tmp', action: 'create_delete_marker' }],
    });
    show();
    await user.click(within(section('Cleanup rules')).getByRole('button', { name: 'Add rules' }));
    await user.click(screen.getByRole('button', { name: 'Add rule' }));
    await user.type(screen.getByLabelText('Rule ID'), 'expire-tmp');
    await user.type(screen.getByLabelText('Only keys starting with'), 'tmp/');
    await user.selectOptions(screen.getByLabelText('Current objects'), 'days');
    await user.type(screen.getByLabelText('Days after writing'), '7');
    await user.click(screen.getByRole('button', { name: 'Preview cleanup' }));
    const report = within(await screen.findByRole('region', { name: 'Cleanup preview' }));
    expect(
      report.getByText(/1 of 50 checked current objects match.*Partial preview/)
    ).toBeInTheDocument();
    expect(report.getByText('tmp/old.txt')).toBeInTheDocument();
    expect(report.getByText('Rule expire-tmp')).toBeInTheDocument();
    expect(report.getByText('Create a delete marker and retain the version')).toBeInTheDocument();
    const estimate = within(report.getByRole('region', { name: 'Estimated space reclaimed' }));
    expect(
      estimate.getByText(/older version still takes up space.*delete marker/)
    ).toBeInTheDocument();
    expect(estimate.queryByRole('table')).not.toBeInTheDocument();
    expect(mocks.previewLifecycle).toHaveBeenCalledWith('demo', bucket.id, [
      {
        id: 'expire-tmp',
        status: 'Enabled',
        filter: { prefix: 'tmp/' },
        expiration: { days: 7 },
      },
    ]);
    expect(mocks.setLifecycle).not.toHaveBeenCalled();
    expect(mocks.confirm).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText('Days after writing'), '0');
    expect(screen.queryByRole('region', { name: 'Cleanup preview' })).toBeNull();
  });

  it('previews an older-only rule and shows eligibility, protection, and incomplete history', async () => {
    const user = userEvent.setup();
    const version = {
      last_modified: '2026-11-01T00:00:00Z',
      size_bytes: 1024,
      noncurrent_since: '2026-11-03T00:00:00Z',
      rule_id: 'archive',
    };
    mocks.previewLifecycle.mockResolvedValueOnce({
      evaluated_at: '2026-11-27T00:00:00Z',
      scanned_objects: 0,
      scanned_versions: 3,
      partial: true,
      matches: [],
      older_versions: [
        { ...version, key: 'eligible.txt', status: 'eligible' },
        {
          ...version,
          key: 'held.txt',
          status: 'protected',
          reason: 'retention',
          retain_until: '2027-01-01T00:00:00Z',
        },
        {
          key: 'unknown.txt',
          last_modified: version.last_modified,
          size_bytes: 10,
          status: 'unverified',
          reason: 'history_unavailable',
        },
      ],
    });
    show();
    await user.click(within(section('Cleanup rules')).getByRole('button', { name: 'Add rules' }));
    await user.click(screen.getByRole('button', { name: 'Add rule' }));
    await user.type(screen.getByLabelText('Rule ID'), 'archive');
    await user.click(screen.getByLabelText('Delete old versions'));
    await user.type(screen.getByLabelText('Days after replacement'), '7');
    await user.type(screen.getByLabelText('Always keep newest'), '2');
    await user.click(screen.getByRole('button', { name: 'Preview cleanup' }));
    const report = within(await screen.findByRole('region', { name: 'Cleanup preview' }));
    expect(report.getByRole('status')).toHaveTextContent(
      '3 older versions checked. Partial preview'
    );
    const estimate = within(report.getByRole('region', { name: 'Estimated space reclaimed' }));
    expect(
      estimate.getByText(/Totals cover checked items from this partial preview/)
    ).toBeInTheDocument();
    expect(
      estimate.getByText('Stored bytes eligible for permanent deletion').nextElementSibling
    ).toHaveTextContent('1 KiB');
    expect(estimate.getByText(/1 protected version · 1 unverified version/)).toBeInTheDocument();
    const archive = within(estimate.getByRole('row', { name: /archive/ }));
    expect(archive.getByRole('cell', { name: '1 KiB' })).toBeInTheDocument();
    const versions = within(report.getByRole('list', { name: 'Older versions' }));
    expect(versions.getByText('Eligible for permanent deletion')).toBeInTheDocument();
    expect(versions.getByText('Protected')).toBeInTheDocument();
    expect(versions.getByText(/Retention ends/)).toBeInTheDocument();
    expect(versions.getByText('Couldn’t verify')).toBeInTheDocument();
    expect(versions.getByText('Complete version history is unavailable.')).toBeInTheDocument();
    expect(versions.getAllByText(/Noncurrent since/)).toHaveLength(2);
    expect(mocks.previewLifecycle).toHaveBeenCalledWith('demo', bucket.id, [
      {
        id: 'archive',
        status: 'Enabled',
        noncurrent_version_expiration: { noncurrent_days: 7, newer_noncurrent_versions: 2 },
      },
    ]);
    expect(mocks.setLifecycle).not.toHaveBeenCalled();
  });

  it('keeps stored bytes and part reservations separate across cleanup rules', () => {
    const timestamp = '2026-11-27T00:00:00Z';
    const version = { key: 'old.txt', last_modified: timestamp, status: 'eligible' as const };
    render(
      <CleanupReclaimEstimate
        report={{
          evaluated_at: timestamp,
          scanned_objects: 0,
          scanned_versions: 3,
          scanned_uploads: 1,
          partial: false,
          matches: [],
          older_versions: [
            { ...version, rule_id: 'cleanup-tmp', size_bytes: 512 },
            { ...version, rule_id: 'cleanup-tmp', size_bytes: 512 },
            { ...version, key: 'archive.csv', rule_id: 'archive', size_bytes: 1024 },
          ],
          multipart_uploads: [
            {
              upload_id: 'one',
              key: 'tmp/upload',
              rule_id: 'cleanup-tmp',
              created_at: timestamp,
              status: 'eligible',
              reserved_part_bytes: 32,
            },
          ],
        }}
      />
    );
    const estimate = within(screen.getByRole('region', { name: 'Estimated space reclaimed' }));
    expect(
      estimate.getByText('Stored bytes eligible for permanent deletion').nextElementSibling
    ).toHaveTextContent('2 KiB');
    expect(
      estimate.getByText('Tracked part reservations eligible for release').nextElementSibling
    ).toHaveTextContent('32 B');
    for (const [rule, cells] of [
      ['cleanup-tmp', ['1 KiB', '32 B']],
      ['archive', ['1 KiB', '0 B']],
    ] as const) {
      const row = within(estimate.getByRole('row', { name: new RegExp(rule) }));
      expect(row.getAllByRole('cell').map((cell) => cell.textContent)).toEqual(cells);
    }
  });

  it('previews a marker-only rule and explains which markers can be removed', async () => {
    const user = userEvent.setup();
    const marker = { last_modified: '2026-11-01T00:00:00Z', rule_id: 'markers' };
    mocks.previewLifecycle.mockResolvedValueOnce({
      evaluated_at: '2026-11-27T00:00:00Z',
      scanned_objects: 0,
      scanned_delete_markers: 3,
      partial: true,
      matches: [],
      delete_markers: [
        { ...marker, key: 'sole.txt', status: 'eligible' },
        { ...marker, key: 'hidden.txt', status: 'older_versions_remain' },
        { ...marker, key: 'unverified.txt', status: 'unverified', reason: 'history_unavailable' },
      ],
    });
    show();
    await user.click(within(section('Cleanup rules')).getByRole('button', { name: 'Add rules' }));
    await user.click(screen.getByRole('button', { name: 'Add rule' }));
    await user.type(screen.getByLabelText('Rule ID'), 'markers');
    await user.selectOptions(screen.getByLabelText('Current objects'), 'markers');
    await user.click(screen.getByRole('button', { name: 'Preview cleanup' }));
    const report = within(await screen.findByRole('region', { name: 'Cleanup preview' }));
    expect(report.getByRole('status')).toHaveTextContent(
      '3 delete markers checked. Partial preview'
    );
    const markers = within(report.getByRole('list', { name: 'Delete markers' }));
    expect(markers.getByText('Eligible to remove marker')).toBeInTheDocument();
    expect(markers.getByText('Older versions remain')).toBeInTheDocument();
    expect(markers.getByText('Couldn’t verify')).toBeInTheDocument();
    expect(markers.getByText('Complete version history is unavailable.')).toBeInTheDocument();
    expect(markers.getAllByText('Rule markers')).toHaveLength(3);
    expect(mocks.previewLifecycle).toHaveBeenCalledWith('demo', bucket.id, [
      { id: 'markers', status: 'Enabled', expiration: { expired_object_delete_marker: true } },
    ]);
    expect(mocks.setLifecycle).not.toHaveBeenCalled();
    expect(mocks.confirm).not.toHaveBeenCalled();
  });

  it('shows object and abort outcomes separately from scan progress and pages through cleanup history', async () => {
    const user = userEvent.setup();
    const scan = {
      id: 'latest',
      revision: 2,
      state: 'completed',
      phase: 'multipart',
      created_at: '2026-11-27T08:00:00Z',
      scanned_keys: 0,
      scanned_uploads: 4,
    };
    const released = '9007199254740993';
    mocks.lifecycleHistory.mockImplementation((_slug, _bucket, cursor) =>
      cursor
        ? read({
            items: [
              {
                scan: { ...scan, id: 'older', revision: 1 },
                verified_multipart_aborts: 1,
                pending_multipart_aborts: 0,
              },
            ],
          })
        : read({
            items: [
              {
                scan,
                verified_multipart_aborts: 2,
                pending_multipart_aborts: 1,
                released_part_bytes: released,
                object_outcomes: {
                  permanent_deletions: 7,
                  delete_markers_created: 3,
                  expired_delete_markers_removed: 2,
                  noncurrent_delete_markers_removed: 1,
                  current_expirations_without_marker: 0,
                  unclassified_version_removals: 1,
                  exact_version_absences_verified: 4,
                  pending: 5,
                  deferred_by_object_lock: 6,
                },
              },
            ],
            next_cursor: 'latest',
          })
    );
    show();
    expect(mocks.lifecycleHistory).toHaveBeenLastCalledWith('demo', bucket.id, '', false);
    const button = screen.getByRole('button', { name: 'Cleanup history' });
    await user.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(mocks.lifecycleHistory).toHaveBeenLastCalledWith('demo', bucket.id, '', true);
    const history = within(screen.getByRole('region', { name: 'Cleanup history' }));
    expect(history.getByText('Scan finished')).toBeInTheDocument();
    expect(history.getByText(/Rule revision 2.*4 uploads checked/)).toBeInTheDocument();
    for (const [label, count] of [
      ['Permanent deletions', '7'],
      ['Delete markers created', '3'],
      ['Expired delete markers removed', '2'],
      ['Older delete markers removed', '1'],
      ['Version removals with unknown type', '1'],
      ['Exact versions verified absent', '4'],
      ['Deletions pending', '5'],
      ['Deferred by Object Lock', '6'],
    ]) {
      expect(history.getByText(label).nextElementSibling).toHaveTextContent(count);
    }
    expect(history.queryByText('Current expirations without a marker')).not.toBeInTheDocument();
    expect(history.getByText('Multipart aborts · 2 verified · 1 pending')).toBeInTheDocument();
    expect(
      history.getByText(
        `${BigInt(released).toLocaleString()} bytes released from tracked part reservations`
      )
    ).toBeInTheDocument();
    await user.click(history.getByRole('button', { name: 'Older runs' }));
    expect(mocks.lifecycleHistory).toHaveBeenLastCalledWith('demo', bucket.id, 'latest', true);
    expect(history.getByText('Released part reservations unavailable')).toBeInTheDocument();
    expect(history.queryByText('Permanent deletions')).not.toBeInTheDocument();
    expect(history.getByRole('button', { name: 'Older runs' })).toBeDisabled();
    await user.click(history.getByRole('button', { name: 'Latest runs' }));
    expect(history.getByText('Multipart aborts · 2 verified · 1 pending')).toBeInTheDocument();
    expect(mocks.setLifecycle).not.toHaveBeenCalled();
  });

  it('opens affected objects on demand and filters and pages through receipt outcomes', async () => {
    const user = userEvent.setup();
    const timestamp = '2026-11-27T08:00:00Z';
    const retainUntil = '2026-12-05T08:00:00Z';
    mocks.lifecycleHistory.mockReturnValue(
      read({
        items: [
          {
            scan: {
              id: 'run-one',
              revision: 2,
              state: 'completed',
              phase: 'objects',
              created_at: timestamp,
              scanned_keys: 3,
              scanned_uploads: 0,
            },
            pending_multipart_aborts: 0,
            verified_multipart_aborts: 0,
          },
        ],
      })
    );
    const receipt = {
      id: 'one',
      key: 'tmp/archive.csv',
      rule_id: 'expire-old',
      rule_kind: 'noncurrent',
      version_id: 'version-one',
      updated_at: timestamp,
    };
    mocks.lifecycleDeletions.mockImplementation((_slug, _bucket, _scan, { outcome, cursor }) => {
      if (cursor)
        return read({
          items: [
            {
              ...receipt,
              id: 'two',
              key: 'tmp/held-next.csv',
              outcome: 'deferred',
              verified: false,
            },
          ],
        });
      if (outcome === 'deferred')
        return read({
          items: [
            {
              ...receipt,
              key: 'tmp/held.csv',
              outcome: 'deferred',
              reason: 'object_protected',
              verified: false,
              protection_deferral: {
                reason: 'retention',
                observed_at: timestamp,
                retain_until: retainUntil,
              },
            },
            {
              ...receipt,
              id: 'held-legal',
              key: 'tmp/legal.csv',
              outcome: 'deferred',
              protection_deferral: { reason: 'legal_hold', observed_at: timestamp },
              verified: false,
            },
            {
              ...receipt,
              id: 'held-event',
              key: 'tmp/event.csv',
              outcome: 'deferred',
              protection_deferral: { reason: 'event_hold', observed_at: timestamp },
              verified: false,
            },
          ],
          next_cursor: 'one',
        });
      return read({
        items: [{ ...receipt, outcome: 'completed', effect: 'permanent_delete', verified: true }],
        next_cursor: 'one',
      });
    });
    show();
    await user.click(screen.getByRole('button', { name: 'Cleanup history' }));
    expect(mocks.lifecycleDeletions).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'View affected objects' }));
    const detail = within(screen.getByRole('region', { name: 'Affected objects' }));
    expect(detail.getByText('tmp/archive.csv')).toBeInTheDocument();
    expect(detail.getByText(/Rule expire-old/)).toBeInTheDocument();
    expect(detail.getByText('version-one')).toBeInTheDocument();
    expect(detail.getByText('Permanently deleted')).toBeInTheDocument();
    expect(detail.getByText('Verified')).toBeInTheDocument();
    await user.click(detail.getByRole('button', { name: 'Next page' }));
    expect(mocks.lifecycleDeletions).toHaveBeenLastCalledWith('demo', bucket.id, 'run-one', {
      prefix: '',
      outcome: '',
      cursor: 'one',
    });
    await user.type(detail.getByLabelText('Key prefix'), 'tmp/');
    await user.selectOptions(detail.getByLabelText('Outcome'), 'deferred');
    await user.click(detail.getByRole('button', { name: 'Apply filters' }));
    expect(mocks.lifecycleDeletions).toHaveBeenLastCalledWith('demo', bucket.id, 'run-one', {
      prefix: 'tmp/',
      outcome: 'deferred',
      cursor: '',
    });
    expect(detail.getByText('tmp/held.csv')).toBeInTheDocument();
    expect(detail.getByText(/Retained until/).querySelector('time')).toHaveAttribute(
      'dateTime',
      new Date(retainUntil).toISOString()
    );
    expect(detail.getAllByText(/Protection checked/)).toHaveLength(3);
    expect(detail.getByText('Legal hold was active.')).toBeInTheDocument();
    expect(detail.getByText('Event hold was active.')).toBeInTheDocument();
    expect(detail.queryByText('Verified')).toBeNull();
    await user.click(detail.getByRole('button', { name: 'Next page' }));
    expect(mocks.lifecycleDeletions).toHaveBeenLastCalledWith('demo', bucket.id, 'run-one', {
      prefix: 'tmp/',
      outcome: 'deferred',
      cursor: 'one',
    });
    expect(detail.getByText('tmp/held-next.csv')).toBeInTheDocument();
    expect(detail.getByText('Deferred by Object Lock', { selector: 'span' })).toBeInTheDocument();
    expect(detail.queryByText(/Protection checked/)).toBeNull();
    await user.click(detail.getByRole('button', { name: 'Previous page' }));
    expect(detail.getByText('tmp/held.csv')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Hide affected objects' }));
    expect(screen.queryByRole('region', { name: 'Affected objects' })).toBeNull();
  });

  it('checks the exact deferred version on demand and preserves the receipt when a read fails', async () => {
    const user = userEvent.setup();
    const key = 'tmp/held+ #.csv';
    const observedAt = '2026-11-27T08:00:00.000Z';
    const deadline = '2099-12-05T08:00:00.000Z';
    const identity = { version_id: 'null' };
    const receipt = {
      id: 'held-null',
      key,
      rule_id: 'expire-old',
      rule_kind: 'noncurrent',
      ...identity,
      updated_at: observedAt,
      outcome: 'deferred',
      protection_deferral: { reason: 'legal_hold', observed_at: observedAt },
    };
    mocks.lifecycleDeletions.mockReturnValue(
      read({ items: [receipt, { ...receipt, id: 'unknown', version_id: undefined }] })
    );
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } });
    const cacheKey = protectionKey('demo', bucket.id, key, identity.version_id);
    client.setQueryData([...cacheKey, 'legal-hold'], {
      ...identity,
      legal_hold: { status: 'OFF' },
    });
    client.setQueryData([...cacheKey, 'retention'], { ...identity, retention: {} });
    let finishRetention!: (result: unknown) => void;
    const firstRetention = new Promise((resolve) => {
      finishRetention = resolve;
    });
    const get = spyApi('GET').mockImplementation((path) =>
      path.endsWith('/legal-hold')
        ? Promise.resolve({
            data: { ...identity, legal_hold: { status: 'ON' } },
            response: new Response(),
          })
        : firstRetention
    );
    render(
      <QueryClientProvider client={client}>
        <CleanupAffectedObjects slug="demo" bucket={bucket.id} scan="run-one" />
      </QueryClientProvider>
    );
    expect(get).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Check current protection' }));
    const panel = within(screen.getByRole('region', { name: 'Current protection' }));
    expect(panel.getByText('Checking protection…')).toBeInTheDocument();
    const params = { path: { slug: 'demo', bucket: bucket.id }, query: { key, ...identity } };
    expect(get.mock.calls).toEqual([
      ['/v1/apps/{slug}/buckets/{bucket}/objects/protection/legal-hold', { params }],
      ['/v1/apps/{slug}/buckets/{bucket}/objects/protection/retention', { params }],
    ]);
    finishRetention({
      error: { status: 503, code: 'object_storage_unavailable', title: 'Unavailable' },
      response: new Response(null, { status: 503 }),
    });
    expect(await panel.findByText('Active')).toBeInTheDocument();
    expect(panel.getAllByText('Unavailable')).toHaveLength(2);
    const checkAgain = panel.getByRole('button', { name: 'Check again' });
    get.mockImplementation(async (path) => ({
      data: path.endsWith('/legal-hold')
        ? { ...identity, legal_hold: { status: 'OFF' } }
        : {
            ...identity,
            retention: {
              mode: 'GOVERNANCE',
              event_hold: 'ON',
              event_hold_duration: { days: 1 },
              retain_until_date: deadline,
            },
          },
      response: new Response(),
    }));
    await user.click(checkAgain);
    expect((await panel.findByText(/Active until/)).querySelector('time')).toHaveAttribute(
      'dateTime',
      deadline
    );
    expect(panel.getByText('Inactive')).toBeInTheDocument();
    expect(panel.getByText('Active')).toBeInTheDocument();
    expect(panel.getAllByText('Checked')).toHaveLength(2);
    for (const observation of screen.getAllByText(/Protection checked during cleanup/)) {
      expect(observation.querySelector('time')).toHaveAttribute('dateTime', observedAt);
    }
    expect(screen.getAllByText('Legal hold was active.')).toHaveLength(2);
    expect(get).toHaveBeenCalledTimes(4);
  });

  it('previews an abort-only draft and shows busy uploads and tracked reservations', async () => {
    const user = userEvent.setup();
    const upload = { created_at: '2026-11-01T12:00:00Z', rule_id: 'abort-tmp' };
    mocks.previewLifecycle.mockResolvedValueOnce({
      evaluated_at: '2026-11-27T00:00:00Z',
      scanned_objects: 0,
      scanned_uploads: 32,
      partial: true,
      matches: [],
      multipart_uploads: [
        {
          ...upload,
          upload_id: 'one',
          key: 'tmp/old',
          status: 'eligible',
          reserved_part_bytes: 32,
        },
        { ...upload, upload_id: 'two', key: 'tmp/busy', status: 'busy', reserved_part_bytes: 128 },
      ],
    });
    show();
    await user.click(within(section('Cleanup rules')).getByRole('button', { name: 'Add rules' }));
    await user.click(screen.getByRole('button', { name: 'Add rule' }));
    await user.type(screen.getByLabelText('Rule ID'), 'abort-tmp');
    await user.type(screen.getByLabelText('Only keys starting with'), 'tmp/');
    await user.click(screen.getByLabelText('Abort unfinished multipart uploads'));
    await user.type(screen.getByLabelText('Days after starting'), '3');
    await user.click(screen.getByRole('button', { name: 'Preview cleanup' }));
    const report = within(await screen.findByRole('region', { name: 'Cleanup preview' }));
    expect(report.getByRole('status')).toHaveTextContent(
      '32 unfinished uploads checked. Partial preview'
    );
    const estimate = within(report.getByRole('region', { name: 'Estimated space reclaimed' }));
    expect(
      estimate.getByText('Tracked part reservations eligible for release').nextElementSibling
    ).toHaveTextContent('32 B');
    expect(estimate.getByText(/1 busy upload/)).toBeInTheDocument();
    const abortRule = within(estimate.getByRole('row', { name: /abort-tmp/ }));
    expect(abortRule.getByRole('cell', { name: '32 B' })).toBeInTheDocument();
    const uploads = within(report.getByRole('list', { name: 'Unfinished multipart uploads' }));
    expect(uploads.getByText('tmp/old')).toBeInTheDocument();
    expect(uploads.getByText('Eligible to abort')).toBeInTheDocument();
    expect(uploads.getByText('32 B reserved for tracked parts')).toBeInTheDocument();
    expect(uploads.getByText('tmp/busy')).toBeInTheDocument();
    expect(uploads.getByText('Busy')).toBeInTheDocument();
    expect(uploads.getAllByText('Rule abort-tmp')).toHaveLength(2);
    expect(mocks.previewLifecycle).toHaveBeenCalledWith('demo', bucket.id, [
      {
        id: 'abort-tmp',
        status: 'Enabled',
        filter: { prefix: 'tmp/' },
        abort_incomplete_multipart_days: 3,
      },
    ]);
    expect(mocks.setLifecycle).not.toHaveBeenCalled();
    expect(mocks.confirm).not.toHaveBeenCalled();
  });

  it('saves a rule that only aborts uploads without asking', async () => {
    const user = userEvent.setup();
    mocks.setLifecycle.mockResolvedValue(policy([]).data);
    show();
    await user.click(within(section('Cleanup rules')).getByRole('button', { name: 'Add rules' }));
    await user.click(screen.getByRole('button', { name: 'Add rule' }));
    await user.click(screen.getByLabelText('Abort unfinished multipart uploads'));
    await user.type(screen.getByLabelText('Days after starting'), '3');
    await user.click(screen.getByRole('button', { name: 'Save rules' }));
    expect(mocks.confirm).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(mocks.setLifecycle).toHaveBeenCalledWith('demo', 'bucket-one', [
        { status: 'Enabled', abort_incomplete_multipart_days: 3 },
      ])
    );
  });

  it('shows what is wrong with a rule instead of sending it', async () => {
    const user = userEvent.setup();
    show();
    await user.click(within(section('Cleanup rules')).getByRole('button', { name: 'Add rules' }));
    await user.click(screen.getByRole('button', { name: 'Add rule' }));
    await user.click(screen.getByRole('button', { name: 'Save rules' }));
    expect(screen.getByText('Choose at least one thing for this rule to do.')).toBeInTheDocument();
    expect(mocks.setLifecycle).not.toHaveBeenCalled();
  });

  it('edits the rules it read, and clearing them all asks first', async () => {
    const user = userEvent.setup();
    mocks.lifecycle.mockReturnValue(
      policy([{ id: 'expire-tmp', status: 'Enabled', expiration: { days: 7 } }])
    );
    mocks.clearLifecycle.mockResolvedValue(policy([]).data);
    show();
    await user.click(screen.getByRole('button', { name: 'Edit rules' }));
    expect(screen.getByLabelText('Rule ID')).toHaveValue('expire-tmp');
    await user.click(screen.getByRole('button', { name: 'Remove rule 1' }));
    await user.click(screen.getByRole('button', { name: 'Save rules' }));
    expect(mocks.confirm).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Remove every cleanup rule from assets?',
        destructive: true,
      })
    );
    await waitFor(() => expect(mocks.clearLifecycle).toHaveBeenCalledWith('demo', 'bucket-one'));
  });

  it('names a running scan when apid answers a conflict', async () => {
    const user = userEvent.setup();
    mocks.lifecycle.mockReturnValue(
      policy([{ id: 'abort', status: 'Enabled', abort_incomplete_multipart_days: 2 }])
    );
    mocks.setLifecycle.mockRejectedValue(
      new ApiError({ status: 409, code: 'object_storage_conflict', title: 'Conflict' } as never)
    );
    show();
    await user.click(screen.getByRole('button', { name: 'Edit rules' }));
    await user.click(screen.getByRole('button', { name: 'Save rules' }));
    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(
        expect.objectContaining({ description: expect.stringMatching(/cleanup scan is running/) })
      )
    );
  });

  it('explains itself and reads nothing when the capability is off', () => {
    mocks.access.mockImplementation((id: string) => ({
      access: id === 'object-lifecycle' ? 'off' : 'on',
      refresh: vi.fn(),
    }));
    show();
    const panel = screen.getByRole('heading', { name: 'Cleanup rules' }).closest('section')!;
    expect(within(panel).getByText('Not enabled for this account')).toBeInTheDocument();
    expect(mocks.lifecycle).not.toHaveBeenCalled();
  });
});

describe('encryption', () => {
  it('sets a KMS default from the enrolled keys', async () => {
    const user = userEvent.setup();
    mocks.setEncryption.mockResolvedValue({
      bucket_id: 'bucket-one',
      state: 'waiting',
      revision: 1,
      desired_encryption: {
        algorithm: 'aws:kms',
        key_id: 'arn:gregale:kms:us-east-1:acct:key/app-data',
      },
    });
    show();
    const panel = within(section('Encryption'));
    expect(panel.getByText('Provider default')).toBeInTheDocument();
    await user.click(panel.getByRole('button', { name: 'Set a default' }));
    await user.selectOptions(panel.getByLabelText('Algorithm'), 'aws:kms');
    await user.selectOptions(
      panel.getByLabelText('Key'),
      'arn:gregale:kms:us-east-1:acct:key/app-data'
    );
    await user.click(panel.getByLabelText('Use a bucket key (fewer KMS calls)'));
    await user.click(panel.getByRole('button', { name: 'Save default' }));
    await waitFor(() =>
      expect(mocks.setEncryption).toHaveBeenCalledWith('demo', 'bucket-one', {
        algorithm: 'aws:kms',
        key_id: 'arn:gregale:kms:us-east-1:acct:key/app-data',
        bucket_key_enabled: true,
      })
    );
  });

  it('clears a default only after a destructive confirm', async () => {
    const user = userEvent.setup();
    mocks.encryption.mockReturnValue(
      read({
        bucket_id: 'bucket-one',
        state: 'ready',
        revision: 2,
        encryption: { algorithm: 'AES256' },
      })
    );
    mocks.clearEncryption.mockResolvedValue({
      bucket_id: 'bucket-one',
      state: 'waiting',
      revision: 3,
    });
    show();
    const panel = within(section('Encryption'));
    expect(
      panel.getByText('New objects are encrypted with AES-256, managed by storage.')
    ).toBeInTheDocument();
    await user.click(panel.getByRole('button', { name: 'Clear default' }));
    expect(mocks.confirm).toHaveBeenCalledWith(expect.objectContaining({ destructive: true }));
    await waitFor(() => expect(mocks.clearEncryption).toHaveBeenCalledWith('demo', 'bucket-one'));
  });

  it('explains itself and reads nothing when the capability is off', () => {
    mocks.access.mockImplementation((id: string) => ({
      access: id === 'bucket-encryption' ? 'off' : 'on',
      refresh: vi.fn(),
    }));
    show();
    expect(
      within(section('Encryption')).getByText('Not enabled for this account')
    ).toBeInTheDocument();
    expect(mocks.encryption).not.toHaveBeenCalled();
    expect(mocks.encryptionCaps).not.toHaveBeenCalled();
  });
});

describe('Object Lock', () => {
  it('says plainly that turning it on is permanent, and asks for the bucket name', async () => {
    const user = userEvent.setup();
    mocks.setLock.mockResolvedValue({
      bucket_id: 'bucket-one',
      state: 'waiting',
      revision: 1,
      enabled_required: true,
      observed_known: true,
    });
    show();
    const panel = within(section('Object Lock'));
    await user.click(panel.getByRole('button', { name: 'Turn on Object Lock…' }));
    await user.click(panel.getByRole('button', { name: 'Turn on Object Lock' }));
    expect(mocks.confirm).toHaveBeenCalledWith(
      expect.objectContaining({
        destructive: true,
        typeToConfirm: 'assets',
        description: expect.stringMatching(
          /This is permanent: Object Lock can never be turned off/
        ),
      })
    );
    await waitFor(() =>
      expect(mocks.setLock).toHaveBeenCalledWith('demo', 'bucket-one', { enabled: true })
    );
  });

  it('calls compliance mode irreversible before setting it as the default', async () => {
    const user = userEvent.setup();
    mocks.lock.mockReturnValue(
      read({
        bucket_id: 'bucket-one',
        state: 'ready',
        revision: 1,
        enabled_required: true,
        observed_known: true,
        observed_configuration: { enabled: true },
      })
    );
    mocks.setLock.mockResolvedValue({
      bucket_id: 'bucket-one',
      state: 'waiting',
      revision: 2,
      enabled_required: true,
      observed_known: true,
    });
    show();
    const panel = within(section('Object Lock'));
    expect(panel.getByText('On')).toBeInTheDocument();
    await user.click(panel.getByRole('button', { name: 'Change default retention' }));
    await user.selectOptions(
      panel.getByLabelText('Default retention for new versions'),
      'COMPLIANCE'
    );
    expect(panel.getByText(/This cannot be undone/)).toBeInTheDocument();
    await user.type(panel.getByLabelText('Keep each version for'), '30');
    await user.click(panel.getByRole('button', { name: 'Save default' }));
    expect(mocks.confirm).toHaveBeenCalledWith(
      expect.objectContaining({
        typeToConfirm: 'assets',
        description: expect.stringMatching(
          /Compliance mode cannot be undone.*not you, and not Gregale support/
        ),
      })
    );
    await waitFor(() =>
      expect(mocks.setLock).toHaveBeenCalledWith('demo', 'bucket-one', {
        enabled: true,
        default_retention: { mode: 'COMPLIANCE', days: 30 },
      })
    );
  });

  it('does nothing when the permanent confirm is dismissed', async () => {
    const user = userEvent.setup();
    mocks.confirm.mockResolvedValue(false);
    show();
    const panel = within(section('Object Lock'));
    await user.click(panel.getByRole('button', { name: 'Turn on Object Lock…' }));
    await user.click(panel.getByRole('button', { name: 'Turn on Object Lock' }));
    expect(mocks.setLock).not.toHaveBeenCalled();
  });

  it("says when the bucket's storage has no Object Lock", () => {
    mocks.lock.mockReturnValue({
      data: undefined,
      isPending: false,
      error: new ApiError({
        status: 501,
        code: 'object_storage_unsupported',
        title: 'Not Implemented',
      } as never),
      refetch: vi.fn(),
    });
    show();
    expect(
      within(section('Object Lock')).getByText(
        "Object Lock is not available for this bucket's storage."
      )
    ).toBeInTheDocument();
  });

  it('explains itself and reads nothing when the capability is off', () => {
    mocks.access.mockImplementation((id: string) => ({
      access: id === 'object-protection' ? 'off' : 'on',
      refresh: vi.fn(),
    }));
    show();
    expect(
      within(section('Object Lock')).getByText('Not enabled for this account')
    ).toBeInTheDocument();
    expect(mocks.lock).not.toHaveBeenCalled();
  });
});

describe('CORS', () => {
  it('adds a rule for a site and saves every rule', async () => {
    const user = userEvent.setup();
    mocks.setCors.mockResolvedValue({ bucket_id: 'bucket-one', revision: 1, rules: [] });
    show();
    const panel = within(section('Browser access (CORS)'));
    expect(panel.getByText('Console only')).toBeInTheDocument();
    await user.click(panel.getByRole('button', { name: 'Add rules' }));
    await user.click(panel.getByRole('button', { name: 'Add CORS rule' }));
    await user.type(
      panel.getByLabelText('Allowed origins, one per line'),
      'https://app.example.com'
    );
    await user.type(panel.getByLabelText('Response headers exposed'), 'ETag');
    await user.click(panel.getByRole('button', { name: 'Save CORS rules' }));
    await waitFor(() =>
      expect(mocks.setCors).toHaveBeenCalledWith('demo', 'bucket-one', [
        {
          allowed_origins: ['https://app.example.com'],
          allowed_methods: ['GET', 'PUT'],
          expose_headers: ['ETag'],
        },
      ])
    );
  });

  it('refuses an origin apid would refuse', async () => {
    const user = userEvent.setup();
    show();
    const panel = within(section('Browser access (CORS)'));
    await user.click(panel.getByRole('button', { name: 'Add rules' }));
    await user.click(panel.getByRole('button', { name: 'Add CORS rule' }));
    await user.type(panel.getByLabelText('Allowed origins, one per line'), 'app.example.com');
    await user.click(panel.getByRole('button', { name: 'Save CORS rules' }));
    expect(panel.getByText(/Not an origin: app.example.com/)).toBeInTheDocument();
    expect(mocks.setCors).not.toHaveBeenCalled();
  });

  it('asks before removing every rule, then deletes them', async () => {
    const user = userEvent.setup();
    mocks.cors.mockReturnValue(
      read({
        bucket_id: 'bucket-one',
        revision: 1,
        rules: [{ allowed_origins: ['https://app.example.com'], allowed_methods: ['GET'] }],
      })
    );
    mocks.clearCors.mockResolvedValue(undefined);
    show();
    const panel = within(section('Browser access (CORS)'));
    expect(panel.getByText('GET from https://app.example.com')).toBeInTheDocument();
    await user.click(panel.getByRole('button', { name: 'Edit rules' }));
    await user.click(panel.getByRole('button', { name: 'Remove CORS rule 1' }));
    await user.click(panel.getByRole('button', { name: 'Save CORS rules' }));
    expect(mocks.confirm).toHaveBeenCalledWith(expect.objectContaining({ destructive: true }));
    await waitFor(() => expect(mocks.clearCors).toHaveBeenCalledWith('demo', 'bucket-one'));
  });

  it('explains itself and reads nothing when the capability is off', () => {
    mocks.access.mockImplementation((id: string) => ({
      access: id === 'bucket-cors' ? 'off' : 'on',
      refresh: vi.fn(),
    }));
    show();
    expect(
      within(section('Browser access (CORS)')).getByText('Not enabled for this account')
    ).toBeInTheDocument();
    expect(mocks.cors).not.toHaveBeenCalled();
  });
});

describe('change notifications', () => {
  it('explains itself and reads nothing when the capability is off', () => {
    mocks.access.mockImplementation((id: string) => ({
      access: id === 'object-storage-compute' ? 'off' : 'on',
      refresh: vi.fn(),
    }));
    show();
    expect(
      within(section('Change notifications')).getByText('Not enabled for this account')
    ).toBeInTheDocument();
    expect(mocks.notifications).not.toHaveBeenCalled();
  });
});
