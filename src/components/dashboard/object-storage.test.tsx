import { useState, type ReactNode } from 'react';
import { createHash } from 'node:crypto';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import { savedDownloadId } from '@/lib/api/object-storage-persistent-download';
import { spyApi } from '@/test/api';
import { ObjectStorage, type StorageSelection } from './object-storage';

const mocks = vi.hoisted(() => ({
  buckets: vi.fn(),
  objects: vi.fn(),
  create: vi.fn(),
  sign: vi.fn(),
  observe: vi.fn(),
  toast: vi.fn(),
  capability: vi.fn(),
  access: vi.fn(),
  confirm: vi.fn(),
  upload: vi.fn(),
  versioning: vi.fn(),
  remove: vi.fn(),
  lifecycle: vi.fn(),
  versions: vi.fn(),
  multipart: vi.fn(),
  multipartUploads: vi.fn(),
  capacity: vi.fn(),
  receipts: vi.fn(),
  grants: vi.fn(),
  bindings: vi.fn(),
  account: vi.fn(),
  supportsPersistentDownloads: vi.fn(),
  listSavedDownloads: vi.fn(),
  savePersistentDownload: vi.fn(),
  discardSavedDownload: vi.fn(),
  selected: 'demo',
  appState: null as null | { slug: string; apps: { slug: string }[]; select: () => void },
}));
vi.mock('@/lib/api/capabilities', () => ({
  useCapability: mocks.capability,
  useCapabilityAccess: mocks.access,
}));
vi.mock('@/lib/auth', async (original) => ({
  ...(await original<typeof import('@/lib/auth')>()),
  useAuth: () => ({ account: mocks.account() }),
}));
vi.mock('@/lib/api/object-storage-persistent-download', async (original) => ({
  ...(await original<typeof import('@/lib/api/object-storage-persistent-download')>()),
  supportsPersistentDownloads: mocks.supportsPersistentDownloads,
  listSavedDownloads: mocks.listSavedDownloads,
  savePersistentVerifiedDownload: mocks.savePersistentDownload,
  discardSavedDownload: mocks.discardSavedDownload,
}));
vi.mock('./app-select', () => ({
  useSelectedApp: () =>
    mocks.appState ?? {
      slug: mocks.selected,
      apps: [{ slug: mocks.selected }],
      select: vi.fn(),
    },
  AppSelect: () => null,
  AppScope: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('@/components/ui/toast', () => ({ useToast: () => ({ toast: mocks.toast }) }));
vi.mock('@/components/ui/confirm', () => ({ useConfirm: () => mocks.confirm }));
vi.mock('@/lib/api/object-storage', async (original) => ({
  ...(await original<typeof import('@/lib/api/object-storage')>()),
  useObjectBuckets: mocks.buckets,
  useBucketObjects: mocks.objects,
  createObjectBucket: mocks.create,
  signStoredObject: mocks.sign,
  observeObjectWriteCondition: mocks.observe,
  uploadSignedObject: mocks.upload,
  deleteObjectBucket: mocks.remove,
  useBucketBindings: mocks.bindings,
  useBucketAccessGrants: mocks.grants,
  useBucketS3Credentials: () => ({ data: { items: [] }, isPending: false, error: null }),
  useBucketVersioning: mocks.versioning,
  useBucketLifecycle: mocks.lifecycle,
  useObjectVersions: mocks.versions,
  useBucketCors: () => ({ data: { rules: [] }, isPending: false, error: null }),
  useBucketEncryption: () => ({ data: { state: 'ready' }, isPending: false, error: null }),
  useEncryptionCapabilities: () => ({
    data: { algorithms: ['AES256'], key_ids: [], bucket_defaults: true },
    isPending: false,
    error: null,
  }),
  useBucketObjectLock: () => ({
    data: { state: 'ready', enabled_required: false, observed_known: true },
    isPending: false,
    error: null,
  }),
  useObjectLockCapabilities: () => ({
    data: { bucket_configuration: true, version_legal_hold: true, version_retention: true },
    isPending: false,
    error: null,
  }),
  useObjectTags: () => ({ data: { tags: { team: 'web' } }, isPending: false, error: null }),
  uploadMultipartObject: mocks.multipart,
  useMultipartUploads: mocks.multipartUploads,
  useObjectBucketUploadCapacity: mocks.capacity,
  useUploadRoutes: () => ({
    data: {
      items: [
        {
          id: 'route-1',
          name: 'avatar',
          bucket_id: 'bucket-one',
          key_prefix: 'avatars',
          max_bytes: 5242880,
          enabled: true,
          created_at: '2026-10-01T00:00:00Z',
          updated_at: '2026-10-01T00:00:00Z',
        },
      ],
    },
    isPending: false,
    error: null,
  }),
  useBucketNotifications: () => ({
    data: { bucket_id: 'bucket-one', revision: 0, rules: [] },
    isPending: false,
    error: null,
  }),
  useWriteReceipts: mocks.receipts,
  useWriteReceipt: () => ({ data: undefined, isPending: false, error: null }),
}));
vi.mock('@/lib/api/queries', async (original) => ({
  ...(await original<typeof import('@/lib/api/queries')>()),
  useApiKeys: () => ({ data: [], isPending: false, error: null }),
}));
const bucket = {
  id: 'bucket-one',
  name: 'assets',
  scope: 'default',
  region: 'us-east-1',
  state: 'ready',
  conditional_multipart: true,
};
const directReceipt = {
  id: '5f2b8c1e-5d4a-4e7b-9a10-6c2d8e4f1a77',
  bucket_id: bucket.id,
  key: 'notes.txt',
  bytes: 1,
  operation: 'put',
  content_type: 'text/plain',
  created_at: '2026-11-26T00:00:00Z',
};
const signedPut = { url: 'https://s3.example/put', method: 'PUT', upload_id: directReceipt.id };
const capabilities = {
  enabled: true,
  items: [bucket],
  regions: ['us-east-1'],
  default_region: 'us-east-1',
  max_upload_bytes: 104857600,
  max_buckets_per_app: 10,
};
/** The upload flow opens from the bucket's one primary action. */
async function openUpload() {
  await userEvent.click(screen.getByRole('button', { name: 'Upload files' }));
  return screen.getByRole('form', { name: 'Upload to assets' });
}
/** Every per-file action sits behind the file's ⋯ menu. */
async function fileAction(key: string, action: string) {
  await userEvent.click(screen.getByRole('button', { name: `Actions for ${key}` }));
  return within(await screen.findByRole('menu')).getByRole('menuitem', { name: action });
}
/** The preview's limits are in the page's "?". */
async function limits() {
  await userEvent.click(screen.getByRole('button', { name: 'About Object storage' }));
}
function show() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ObjectStorage />
    </QueryClientProvider>
  );
}
afterEach(() => vi.restoreAllMocks());

beforeEach(() => {
  vi.clearAllMocks();
  mocks.account.mockReturnValue({ id: 'account-one', email: 'me@example.test' });
  mocks.supportsPersistentDownloads.mockReturnValue(false);
  mocks.listSavedDownloads.mockReset().mockResolvedValue([]);
  mocks.savePersistentDownload.mockReset().mockResolvedValue({ cleanupPending: false });
  mocks.discardSavedDownload.mockReset().mockResolvedValue(undefined);
  sessionStorage.clear();
  mocks.selected = 'demo';
  mocks.appState = null;
  mocks.confirm.mockResolvedValue(true);
  mocks.sign.mockReset();
  mocks.observe.mockResolvedValue({ if_none_match: '*' });
  mocks.upload.mockResolvedValue(undefined);
  mocks.capability.mockReturnValue({ state: 'available', refresh: vi.fn() });
  mocks.access.mockReturnValue({ access: 'on', refresh: vi.fn() });
  mocks.multipart.mockResolvedValue({});
  mocks.multipartUploads.mockReturnValue({ data: { items: [] }, isPending: false, error: null });
  mocks.capacity.mockReturnValue({ isPending: false, isError: false });
  mocks.grants.mockReturnValue({ data: { items: [] }, isPending: false, error: null });
  mocks.bindings.mockReturnValue({ data: { items: [] }, isPending: false, error: null });
  mocks.receipts.mockReturnValue({
    data: {
      items: [
        {
          id: '3f2b8c1e-5d4a-4e7b-9a10-6c2d8e4f1a77',
          bucket_id: 'bucket-one',
          key: 'avatars/42.png',
          operation: 'upload',
          bytes: 18231,
          content_type: 'image/png',
          etag: '',
          status: 'pending',
          created_at: '2026-10-01T00:00:00Z',
        },
      ],
    },
    isPending: false,
    error: null,
  });
  mocks.buckets.mockReturnValue({ data: capabilities, isPending: false, error: null });
  mocks.objects.mockReturnValue({
    data: { items: [{ key: 'file.txt', size_bytes: 3 }] },
    isPending: false,
    error: null,
  });
  mocks.create.mockResolvedValue(bucket);
  mocks.versions.mockReturnValue({
    data: {
      items: [
        {
          key: 'gone.txt',
          version_id: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c03',
          is_latest: true,
          delete_marker: true,
          size_bytes: 0,
          last_modified: '2026-10-01T00:00:00Z',
        },
      ],
      common_prefixes: [],
    },
    isPending: false,
    error: null,
  });
  mocks.versioning.mockReturnValue({
    data: {
      bucket_id: 'bucket-one',
      desired_status: 'Enabled',
      observed_status: 'Enabled',
      state: 'ready',
      revision: 2,
      versions_required: true,
      updated_at: '2026-10-01T00:00:00Z',
    },
    isPending: false,
    error: null,
  });
  mocks.lifecycle.mockReturnValue({
    data: {
      bucket_id: 'bucket-one',
      revision: 1,
      rules: [
        {
          id: 'expire-tmp',
          status: 'Enabled',
          filter: { prefix: 'tmp/' },
          expiration: { days: 7 },
        },
        { id: 'abort', status: 'Enabled', abort_incomplete_multipart_days: 3 },
      ],
      updated_at: '2026-10-01T00:00:00Z',
    },
    isPending: false,
    error: null,
  });
});
it.each(['runtime-unavailable', 'registry-error', 'app-change', 'account-change'])(
  'blocks a delayed upload confirmation after %s',
  async (reason) => {
    let resolve!: (confirmed: boolean) => void;
    mocks.observe.mockResolvedValue({ if_match: '"previous"' });
    mocks.confirm.mockReturnValue(
      new Promise<boolean>((done) => {
        resolve = done;
      })
    );
    mocks.capability.mockReturnValue({ state: 'available', accountId: 'first', refresh: vi.fn() });
    const client = new QueryClient();
    const view = render(
      <QueryClientProvider client={client}>
        <ObjectStorage />
      </QueryClientProvider>
    );
    await userEvent.click(screen.getByRole('button', { name: 'assets' }));
    const form = await openUpload();
    fireEvent.change(screen.getByLabelText('File'), {
      target: { files: [new File(['x'], 'report.txt')] },
    });
    fireEvent.submit(form);
    await waitFor(() => expect(mocks.confirm).toHaveBeenCalledTimes(1));
    if (reason === 'app-change') mocks.selected = 'other';
    else
      mocks.capability.mockReturnValue({
        state: reason === 'account-change' ? 'available' : reason,
        accountId: reason === 'account-change' ? 'second' : 'first',
        refresh: vi.fn(),
      });
    view.rerender(
      <QueryClientProvider client={client}>
        <ObjectStorage />
      </QueryClientProvider>
    );
    await act(async () => resolve(true));
    expect(mocks.sign).not.toHaveBeenCalled();
    expect(mocks.upload).not.toHaveBeenCalled();
  }
);
it('does not offer creation when the operator disables storage', () => {
  mocks.buckets.mockReturnValue({
    data: { ...capabilities, enabled: false, items: [] },
    isPending: false,
  });
  show();
  expect(
    screen.getByText(
      'Object storage is unavailable on this installation. Contact support for availability.'
    )
  ).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Create bucket' })).not.toBeInTheDocument();
});
it('does not create a bucket from stale available storage metadata after registry failure', () => {
  mocks.capability.mockReturnValue({ state: 'registry-error', refresh: vi.fn() });
  show();
  expect(screen.queryByRole('button', { name: 'Create bucket' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Retry capabilities' })).toBeInTheDocument();
  expect(mocks.create).not.toHaveBeenCalled();
});
it('explains runtime availability even if the bucket inventory read fails', () => {
  mocks.capability.mockReturnValue({ state: 'runtime-unavailable', refresh: vi.fn() });
  mocks.buckets.mockReturnValue({ error: new Error('Inventory unavailable'), isPending: false });
  show();
  expect(screen.getByText(/Unavailable on this installation/)).toBeInTheDocument();
});
it('keeps cleanup available when the operator disables storage', async () => {
  const user = userEvent.setup();
  mocks.buckets.mockReturnValue({
    data: {
      ...capabilities,
      enabled: false,
      items: [bucket, { ...bucket, id: 'bucket-two', name: 'pending', state: 'provisioning' }],
    },
    isPending: false,
    error: null,
  });
  show();
  await user.click(screen.getByRole('button', { name: 'assets' }));
  expect(screen.getByRole('region', { name: 'Objects in assets' })).toBeInTheDocument();
  for (const button of screen.getAllByRole('button', { name: 'Delete bucket' }))
    expect(button).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Retry setup' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Upload files' })).toBeDisabled();
  expect(await fileAction('file.txt', 'Delete')).not.toHaveAttribute('aria-disabled');
  const menu = screen.getByRole('menu');
  expect(within(menu).getByRole('menuitem', { name: 'Download' })).toHaveAttribute(
    'aria-disabled',
    'true'
  );
  expect(within(menu).getByRole('menuitem', { name: 'Copy link' })).toHaveAttribute(
    'aria-disabled',
    'true'
  );
});
it('calls object storage generally available, without a stage or a billing caveat', async () => {
  mocks.capability.mockReturnValue({
    state: 'available',
    capability: { maturity: 'ga' },
    refresh: vi.fn(),
  });
  show();
  const heading = screen.getByRole('heading', { name: 'Object storage' });
  expect(heading.parentElement).not.toHaveTextContent(/Preview|Beta/);
  await limits();
  expect(screen.queryByText(/billing is not integrated/i)).toBeNull();
  expect(screen.queryByText(/^Preview\./)).toBeNull();
  expect(
    screen.getByText(/On paid plans, storage beyond the included amount is billed by the GiB-month/)
  ).toBeInTheDocument();
});
it('still shows the stage the catalog names', () => {
  mocks.capability.mockReturnValue({
    state: 'available',
    capability: { maturity: 'beta' },
    refresh: vi.fn(),
  });
  show();
  const heading = screen.getByRole('heading', { name: 'Object storage' });
  expect(heading.parentElement).toHaveTextContent('Beta');
});
it('describes a custom direct-upload limit without rounding it upward', async () => {
  mocks.buckets.mockReturnValue({
    data: { ...capabilities, max_upload_bytes: 1088 * 1024 ** 2 },
    isPending: false,
    error: null,
  });
  show();
  await limits();
  expect(screen.getByText(/Direct uploads up to 1088 MiB\./)).toBeInTheDocument();
});
it('creates a bucket using the selected app, scope and region', async () => {
  const user = userEvent.setup();
  show();
  await user.type(screen.getByLabelText('Bucket name'), 'uploads');
  await user.click(screen.getByRole('button', { name: 'Create bucket' }));
  await waitFor(() =>
    expect(mocks.create).toHaveBeenCalledWith('demo', 'uploads', 'default', 'us-east-1')
  );
});
it('opens a ready bucket and exposes object actions', async () => {
  const user = userEvent.setup();
  show();
  await user.click(screen.getByRole('button', { name: 'assets' }));
  expect(screen.getByRole('region', { name: 'Objects in assets' })).toBeInTheDocument();
  expect(screen.getByText('file.txt')).toBeInTheDocument();
  expect(await fileAction('file.txt', 'Download')).toBeInTheDocument();
});
it('rejects files above the single-PUT limit before requesting a signed URL', async () => {
  const user = userEvent.setup();
  mocks.access.mockImplementation((id: string) => ({
    access: id === 'multipart-uploads' ? 'off' : 'on',
    refresh: vi.fn(),
  }));
  mocks.buckets.mockReturnValue({
    data: { ...capabilities, max_upload_bytes: 5 * 1024 ** 4 },
    isPending: false,
    error: null,
  });
  show();
  await user.click(screen.getByRole('button', { name: 'assets' }));
  await limits();
  expect(screen.getByText(/Direct uploads up to 5 GiB\./)).toBeInTheDocument();
  await user.keyboard('{Escape}');
  const form = await openUpload();
  const file = new File(['x'], 'large.img');
  Object.defineProperty(file, 'size', { value: 5 * 1024 ** 3 + 1 });
  const input = screen.getByLabelText('File') as HTMLInputElement;
  fireEvent.change(input, { target: { files: [file] } });
  expect(input.files?.[0].size).toBe(5 * 1024 ** 3 + 1);
  expect(screen.getByRole('button', { name: 'Upload' })).toBeEnabled();
  fireEvent.submit(form);
  expect(mocks.toast).toHaveBeenCalledWith({
    kind: 'error',
    title: 'File exceeds the 5 GiB direct upload limit',
  });
  expect(mocks.sign).not.toHaveBeenCalled();
});
it('opens a bucket with what is in it and whether it is private, and Upload as the action', () => {
  show();
  expect(screen.getByText('It holds 1 file (3 B) and is private.')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Upload files' })).toBeEnabled();
});

it('shows each bucket ID with a copy button that carries the full ID', () => {
  const id = '3f2b8c1e-5d4a-4e7b-9a10-6c2d8e4f1a77';
  mocks.buckets.mockReturnValue({
    data: { ...capabilities, items: [{ ...bucket, id }] },
    isPending: false,
    error: null,
  });
  show();
  // The address and ID sit behind one disclosure under the bucket's sentence.
  expect(screen.queryByText('3f2b8c1e-5d4…')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /address and id/i }));
  expect(screen.getByText('3f2b8c1e-5d4…')).toHaveAttribute('title', id);
  expect(screen.getByRole('button', { name: `Copy: bucket ID ${id}` })).toBeInTheDocument();
});

it('says who can reach the open bucket above its files, code access and settings', async () => {
  const user = userEvent.setup();
  show();
  await user.click(screen.getByRole('button', { name: 'assets' }));
  expect(screen.getByText('Nothing can reach these files yet.')).toBeInTheDocument();
  expect(screen.getByRole('tab', { name: 'Files' })).toHaveAttribute('aria-selected', 'true');
  await user.click(screen.getByRole('tab', { name: 'Use from code' }));
  expect(screen.getByRole('form', { name: 'Connect demo to assets' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'From outside Gregale' })).toBeInTheDocument();
});

it('reports the selection so the page can keep it in the URL', async () => {
  const user = userEvent.setup();
  const onSelectionChange = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ObjectStorage selection={{}} onSelectionChange={onSelectionChange} />
    </QueryClientProvider>
  );
  await user.click(screen.getByRole('button', { name: 'assets' }));
  expect(onSelectionChange.mock.lastCall).toEqual([
    { app: 'demo', bucket: 'bucket-one' },
    undefined,
  ]);
});

type Change = (next: StorageSelection, options?: { replace?: boolean }) => void;
function Routed({ onChange, start }: { onChange: Change; start: StorageSelection }) {
  const [selection, setSelection] = useState(start);
  return (
    <QueryClientProvider client={new QueryClient()}>
      <ObjectStorage
        selection={selection}
        onSelectionChange={(next, options) => {
          onChange(next, options);
          setSelection(next);
        }}
      />
    </QueryClientProvider>
  );
}
const replaced = (change: ReturnType<typeof vi.fn>) =>
  change.mock.calls.map(([, options]) => Boolean(options?.replace));

it('makes a Back step for every folder opened, and one per typed prefix', async () => {
  const user = userEvent.setup();
  mocks.objects.mockReturnValue({
    data: { items: [{ key: 'images/logo.svg', size_bytes: 2048 }] },
    isPending: false,
    error: null,
  });
  const change = vi.fn();
  render(<Routed onChange={change} start={{ bucket: 'bucket-one' }} />);
  await user.click(screen.getByRole('button', { name: 'Open folder images/' }));
  expect(change.mock.lastCall?.[0]).toEqual({
    app: 'demo',
    bucket: 'bucket-one',
    tab: 'objects',
    prefix: 'images/',
  });
  expect(replaced(change)).toEqual([false]);

  change.mockClear();
  await user.click(screen.getByRole('button', { name: 'Go to a key prefix' }));
  const field = screen.getByLabelText('Key prefix');
  await user.clear(field);
  await user.type(field, 'tmp/');
  // The first keystroke steps away from the folder; the rest refine that step.
  expect(replaced(change)).toEqual([false, true, true, true, true]);
  expect(change).toHaveBeenLastCalledWith(
    { app: 'demo', bucket: 'bucket-one', tab: 'objects', prefix: 'tmp/' },
    { replace: true }
  );

  change.mockClear();
  await user.tab();
  await user.click(field);
  await user.type(field, 'x');
  expect(replaced(change)).toEqual([false]);
});

it('swaps the URL of a deleted bucket rather than leaving it one Back away', async () => {
  const user = userEvent.setup();
  mocks.remove.mockResolvedValue(undefined);
  const change = vi.fn();
  render(<Routed onChange={change} start={{ bucket: 'bucket-one', tab: 'settings' }} />);
  await user.click(screen.getByRole('button', { name: 'Delete bucket' }));
  await waitFor(() => expect(change).toHaveBeenLastCalledWith({ app: 'demo' }, { replace: true }));
});

it('opens folders found on the loaded page and shows readable sizes', async () => {
  const user = userEvent.setup();
  mocks.objects.mockReturnValue({
    data: {
      items: [
        { key: 'images/logo.svg', size_bytes: 2048, last_modified: '2026-10-01T00:00:00Z' },
        { key: 'robots.txt', size_bytes: 68, last_modified: '2026-10-01T00:00:00Z' },
      ],
    },
    isPending: false,
    error: null,
  });
  show();
  await user.click(screen.getByRole('button', { name: 'assets' }));
  expect(screen.getByText('68 B')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Open folder images/' }));
  expect(mocks.objects).toHaveBeenLastCalledWith('demo', 'bucket-one', 'images/', '');
});

it('copies a share link that works for 15 minutes', async () => {
  const user = userEvent.setup();
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  mocks.sign.mockResolvedValue({
    url: 'https://s3.example/assets/file.txt?sig',
    method: 'GET',
  });
  show();
  await user.click(screen.getByRole('button', { name: 'assets' }));
  await user.click(await fileAction('file.txt', 'Copy link'));
  await waitFor(() =>
    expect(mocks.sign).toHaveBeenCalledWith('demo', 'bucket-one', {
      method: 'GET',
      expires_in: 900,
      key: 'file.txt',
    })
  );
  await waitFor(() =>
    expect(writeText).toHaveBeenCalledWith('https://s3.example/assets/file.txt?sig')
  );
  expect(mocks.toast).toHaveBeenCalledWith(
    expect.objectContaining({
      title: 'Link copied',
      description: expect.stringMatching(/15 minutes/),
    })
  );
});

it('reads versioning and lifecycle rules in plain words', async () => {
  const user = userEvent.setup();
  show();
  await user.click(screen.getByRole('button', { name: 'assets' }));
  await user.click(screen.getByRole('tab', { name: 'Settings' }));
  expect(screen.getByText('Versioning is on')).toBeInTheDocument();
  expect(
    screen.getByText('Delete objects under tmp/ 7 days after they are written')
  ).toBeInTheDocument();
  expect(screen.getByText('Abort unfinished multipart uploads after 3 days')).toBeInTheDocument();
});

it('invites the first bucket with its address taking shape as you type', async () => {
  const user = userEvent.setup();
  mocks.buckets.mockReturnValue({
    data: { ...capabilities, items: [] },
    isPending: false,
    error: null,
  });
  show();
  expect(screen.getByText('s3://your-bucket')).toBeInTheDocument();
  await user.type(screen.getByLabelText('Bucket name'), 'media');
  expect(screen.getByText('s3://media')).toBeInTheDocument();
});

it('lists a nested object inside its folder, named relative to it', async () => {
  const user = userEvent.setup();
  mocks.objects.mockImplementation((_slug: string, _bucket: string, prefix: string) => ({
    data: {
      items: [
        { key: 'images/logo.svg', size_bytes: 2048, last_modified: '2026-10-01T00:00:00Z' },
      ].filter((o) => o.key.startsWith(prefix)),
    },
    isPending: false,
    error: null,
  }));
  show();
  await user.click(screen.getByRole('button', { name: 'assets' }));
  expect(screen.queryByText('logo.svg')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Open folder images/' }));
  expect(screen.getByText('logo.svg')).toHaveAttribute('title', 'images/logo.svg');
  expect(screen.getByRole('button', { name: 'Actions for images/logo.svg' })).toBeInTheDocument();
});

it('keeps deleting a bucket in its Settings, away from everyday tabs', async () => {
  const user = userEvent.setup();
  mocks.remove.mockResolvedValue(undefined);
  show();
  await user.click(screen.getByRole('button', { name: 'assets' }));
  expect(screen.queryByRole('button', { name: 'Delete bucket' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('tab', { name: 'Settings' }));
  await user.click(screen.getByRole('button', { name: 'Delete bucket' }));
  await waitFor(() => expect(mocks.remove).toHaveBeenCalledWith('demo', 'bucket-one'));
});

it('takes a dropped file and names it under the open folder', () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ObjectStorage
        selection={{ bucket: 'bucket-one', prefix: 'images/' }}
        onSelectionChange={vi.fn()}
      />
    </QueryClientProvider>
  );
  const file = new File(['png'], 'photo.png', { type: 'image/png' });
  fireEvent.drop(screen.getByText(/Drop a file here/), { dataTransfer: { files: [file] } });
  // Dropping on the page opens the upload flow with the file already chosen.
  expect(screen.getByRole('form', { name: 'Upload to assets' })).toBeInTheDocument();
  expect(screen.getByLabelText('Object key')).toHaveValue('images/photo.png');
  expect(screen.getByRole('button', { name: 'Upload' })).toBeEnabled();
});

it('opens the first ready bucket when none is chosen yet', () => {
  show();
  expect(screen.getByRole('heading', { name: 'assets' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'assets' })).toHaveAttribute('aria-current', 'true');
});

it('follows a linked app once the app list has loaded', () => {
  const select = vi.fn();
  const apps = [{ slug: 'demo' }];
  mocks.appState = { slug: 'demo', apps, select };
  const view = render(
    <QueryClientProvider client={new QueryClient()}>
      <ObjectStorage selection={{ app: 'shop' }} onSelectionChange={vi.fn()} />
    </QueryClientProvider>
  );
  expect(select).not.toHaveBeenCalled();
  mocks.appState = { slug: 'demo', apps: [...apps, { slug: 'shop' }], select };
  view.rerender(
    <QueryClientProvider client={new QueryClient()}>
      <ObjectStorage selection={{ app: 'shop' }} onSelectionChange={vi.fn()} />
    </QueryClientProvider>
  );
  expect(select).toHaveBeenCalledWith('shop');
});

it('shows every version, deleted objects included, from the Objects tab', async () => {
  const user = userEvent.setup();
  show();
  expect(screen.queryByText('gone.txt')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'All versions' }));
  expect(screen.getByRole('button', { name: 'Undelete gone.txt' })).toBeInTheDocument();
  expect(mocks.versions).toHaveBeenLastCalledWith('demo', 'bucket-one', '', null);
});

it('offers no version view, and reads no versioning, when the capability is off', () => {
  mocks.access.mockImplementation((id: string) => ({
    access: id === 'object-versioning' ? 'off' : 'on',
    refresh: vi.fn(),
  }));
  show();
  expect(screen.queryByRole('button', { name: 'All versions' })).not.toBeInTheDocument();
  expect(mocks.versioning).not.toHaveBeenCalledWith('demo', 'bucket-one');
});

it('says a delete is undoable when versioning keeps the versions', async () => {
  const user = userEvent.setup();
  mocks.confirm.mockResolvedValue(false);
  show();
  await user.click(await fileAction('file.txt', 'Delete'));
  expect(mocks.confirm).toHaveBeenCalledWith(
    expect.objectContaining({ description: expect.stringMatching(/a delete marker hides it/) })
  );
});

it("opens an object's tags under its row", async () => {
  const user = userEvent.setup();
  show();
  await user.click(await fileAction('file.txt', 'Tags'));
  const tags = screen.getByRole('group', { name: 'Tags on file.txt' });
  expect(within(tags).getByText('team=web')).toBeInTheDocument();
});

it('manages every bucket setting here, with nothing left for a CLI panel', async () => {
  const user = userEvent.setup();
  show();
  await user.click(screen.getByRole('tab', { name: 'Settings' }));
  for (const heading of [
    'Versions',
    'Cleanup rules',
    'Encryption',
    'Object Lock',
    'Browser access (CORS)',
    'Change notifications',
  ])
    expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'More in the CLI' })).not.toBeInTheDocument();
});

it('uploads a file above the single-upload limit in parts', async () => {
  mocks.buckets.mockReturnValue({
    data: {
      ...capabilities,
      max_upload_bytes: 5 * 1024 ** 4,
      max_single_put_bytes: 64 * 1024 ** 2,
    },
    isPending: false,
    error: null,
  });
  let finish!: () => void;
  mocks.multipart.mockImplementationOnce((_slug, _bucket, _file, _key, options) => {
    options.onProgress({ confirmedBytes: 64 * 1024 ** 2, totalBytes: 200 * 1024 ** 2 });
    return new Promise((resolve) => {
      finish = () => resolve({});
    });
  });
  show();
  await limits();
  expect(
    screen.getByText(/Single uploads up to 64 MiB; larger files upload in parts, up to 5120 GiB\./)
  ).toBeInTheDocument();
  await userEvent.keyboard('{Escape}');
  const form = await openUpload();
  const file = new File(['x'], 'video.mp4', { type: 'video/mp4' });
  Object.defineProperty(file, 'size', { value: 200 * 1024 ** 2 });
  fireEvent.change(screen.getByLabelText('File'), { target: { files: [file] } });
  // A file input cannot be filled by userEvent past `required`; submit the form itself.
  fireEvent.submit(form);
  await waitFor(() =>
    expect(mocks.multipart).toHaveBeenCalledWith(
      'demo',
      'bucket-one',
      file,
      'video.mp4',
      expect.objectContaining({ protection: undefined, authorizeWrite: expect.any(Function) })
    )
  );
  expect(await screen.findByRole('button', { name: '64 MiB of 200 MiB confirmed' })).toBeDisabled();
  expect(mocks.sign).not.toHaveBeenCalled();
  await act(async () => finish());
});

const controlledSession = { id: 'multipart-session', key: 'video.mp4', state: 'active' };
const multipartStatusPath = '/v1/apps/{slug}/buckets/{bucket}/multipart-uploads/{upload}';

async function startControlledUpload() {
  mocks.buckets.mockReturnValue({
    data: { ...capabilities, max_single_put_bytes: 1 },
    isPending: false,
    error: null,
  });
  show();
  const form = await openUpload();
  const file = new File(['video'], controlledSession.key, { type: 'video/mp4' });
  fireEvent.change(screen.getByLabelText('File'), { target: { files: [file] } });
  fireEvent.submit(form);
  return file;
}

it('offers Resume with the same selection after the active parts have settled', async () => {
  let finish!: () => void;
  let signal!: AbortSignal;
  mocks.multipart.mockImplementationOnce((_slug, _bucket, _file, _key, options) => {
    signal = options.signal;
    options.onActivity(controlledSession, 'uploading');
    return new Promise((resolve) => {
      finish = () => {
        options.onProgress({ confirmedBytes: 4, totalBytes: 5 });
        resolve(null);
      };
    });
  });
  const file = await startControlledUpload();
  await userEvent.click(await screen.findByRole('button', { name: 'Pause' }));
  expect(signal.aborted).toBe(true);
  expect(screen.getByRole('button', { name: 'Pausing…' })).toBeDisabled();
  await act(async () => finish());
  expect(await screen.findByText(/Upload paused\. 4 B confirmed\./)).toBeInTheDocument();
  expect(mocks.toast).not.toHaveBeenCalledWith(
    expect.objectContaining({ title: 'Object uploaded' })
  );
  await userEvent.click(screen.getByRole('button', { name: 'Resume' }));
  await waitFor(() => expect(mocks.multipart).toHaveBeenCalledTimes(2));
  expect(mocks.multipart.mock.calls[1].slice(2, 4)).toEqual([file, controlledSession.key]);
});

it('waits for active parts before aborting and tracks storage cleanup after a lost reply', async () => {
  let finish!: () => void;
  let signal!: AbortSignal;
  mocks.multipart.mockImplementationOnce((_slug, _bucket, _file, _key, options) => {
    signal = options.signal;
    options.onActivity(controlledSession, 'uploading');
    return new Promise((resolve) => {
      finish = () => resolve(null);
    });
  });
  const abort = spyApi('DELETE').mockRejectedValueOnce(new TypeError('Lost the abort response'));
  const status = spyApi('GET')
    .mockResolvedValueOnce({
      data: { ...controlledSession, state: 'aborting' },
      response: new Response(),
    })
    .mockResolvedValue({
      data: { ...controlledSession, state: 'aborted' },
      response: new Response(),
    });
  await startControlledUpload();
  await userEvent.click(await screen.findByRole('button', { name: 'Cancel upload' }));
  expect(signal.aborted).toBe(true);
  expect(screen.getByText('Waiting for active parts to settle…')).toBeInTheDocument();
  expect(abort).not.toHaveBeenCalled();
  await act(async () => finish());
  await waitFor(() => expect(status).toHaveBeenCalledOnce());
  expect(screen.queryByText('Upload canceled.')).not.toBeInTheDocument();
  expect(abort).toHaveBeenCalledExactlyOnceWith(multipartStatusPath, {
    params: { path: { slug: 'demo', bucket: bucket.id, upload: controlledSession.id } },
  });
  expect(await screen.findByText('Upload canceled.', {}, { timeout: 4_000 })).toBeInTheDocument();
  expect(abort).toHaveBeenCalledOnce();
});

it('checks the exact upload when completion has started and reports if it already committed', async () => {
  let finish!: () => void;
  mocks.multipart.mockImplementationOnce((_slug, _bucket, _file, _key, options) => {
    options.onActivity(controlledSession, 'completing');
    return new Promise((resolve) => {
      finish = () => resolve({ ...controlledSession, state: 'completed', etag: '"stored"' });
    });
  });
  const status = spyApi('GET').mockResolvedValue({
    data: { ...controlledSession, state: 'completed', etag: '"stored"' },
    response: new Response(),
  });
  const abort = spyApi('DELETE');
  await startControlledUpload();
  expect(await screen.findByRole('button', { name: 'Finishing upload…' })).toBeDisabled();
  await userEvent.click(screen.getByRole('button', { name: 'Cancel upload' }));
  expect(await screen.findByText('Upload already completed.')).toBeInTheDocument();
  expect(status).toHaveBeenCalledWith(multipartStatusPath, {
    params: { path: { slug: 'demo', bucket: bucket.id, upload: controlledSession.id } },
  });
  expect(abort).not.toHaveBeenCalled();
  await act(async () => finish());
  expect(screen.getByRole('button', { name: 'Dismiss' })).toBeEnabled();
});

it('shows tracked writes, pending first, from the Objects tab', async () => {
  const user = userEvent.setup();
  show();
  await user.click(screen.getByRole('button', { name: 'Writes' }));
  const list = screen.getByRole('list', { name: 'Pending receipts' });
  expect(within(list).getByText('avatars/42.png')).toBeInTheDocument();
  expect(within(list).getByText('Pending')).toBeInTheDocument();
  expect(mocks.receipts).toHaveBeenLastCalledWith('demo', 'bucket-one', 'pending', '');
});

it('offers no writes view when object protection is off', () => {
  mocks.access.mockImplementation((id: string) => ({
    access: id === 'object-protection' ? 'off' : 'on',
    refresh: vi.fn(),
  }));
  show();
  expect(screen.queryByRole('button', { name: 'Writes' })).not.toBeInTheDocument();
  expect(mocks.receipts).not.toHaveBeenCalled();
});

it("lists the bucket's upload routes with the code access", async () => {
  const user = userEvent.setup();
  show();
  await user.click(screen.getByRole('tab', { name: 'Use from code' }));
  const routes = screen.getByRole('list', { name: 'Upload routes for assets' });
  expect(within(routes).getByText('POST /uploads/avatar')).toBeInTheDocument();
});

it('explains upload routes, and reads none, when signed URLs are off', async () => {
  const user = userEvent.setup();
  mocks.access.mockImplementation((id: string) => ({
    access: id === 'signed-urls' ? 'off' : 'on',
    refresh: vi.fn(),
  }));
  show();
  await user.click(screen.getByRole('tab', { name: 'Use from code' }));
  const panel = screen
    .getByRole('heading', { name: 'Uploads from your users' })
    .closest('section')!;
  expect(within(panel).getByText('Not enabled for this account')).toBeInTheDocument();
  expect(screen.queryByRole('list', { name: 'Upload routes for assets' })).toBeNull();
});

it('lists unfinished uploads in parts only where multipart is released', async () => {
  mocks.buckets.mockReturnValue({
    data: {
      ...capabilities,
      max_upload_bytes: 5 * 1024 ** 4,
      max_single_put_bytes: 64 * 1024 ** 2,
    },
    isPending: false,
    error: null,
  });
  const view = show();
  expect(screen.getByText('Unfinished uploads (0)')).toBeInTheDocument();
  view.unmount();
  mocks.access.mockImplementation((id: string) => ({
    access: id === 'multipart-uploads' ? 'off' : 'on',
    refresh: vi.fn(),
  }));
  show();
  expect(screen.queryByText(/Unfinished uploads/)).toBeNull();
  await limits();
  expect(screen.getByText(/Direct uploads up to 64 MiB\./)).toBeInTheDocument();
});

it('opens the upload flow from the one primary action, not the page', async () => {
  show();
  expect(screen.queryByLabelText('Object key')).not.toBeInTheDocument();
  const form = await openUpload();
  expect(within(form).getByLabelText('File')).toBeInTheDocument();
  expect(within(form).getByLabelText('Object key')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('File'), {
    target: { files: [new File(['x'], 'notes.txt', { type: 'text/plain' })] },
  });
  expect(screen.getByLabelText('Object key')).toHaveValue('notes.txt');
  mocks.sign.mockResolvedValue(signedPut);
  mocks.upload.mockResolvedValue(undefined);
  fireEvent.submit(form);
  await waitFor(() =>
    expect(mocks.sign).toHaveBeenCalledWith(
      'demo',
      'bucket-one',
      expect.objectContaining({
        method: 'PUT',
        key: 'notes.txt',
        size_bytes: 1,
        if_none_match: '*',
      })
    )
  );
  await waitFor(() => expect(mocks.upload).toHaveBeenCalled());
  expect(mocks.toast).toHaveBeenCalledWith({ kind: 'success', title: 'Object uploaded' });
});

it('asks before replacing a file and signs only for the ETag in the confirmation', async () => {
  mocks.observe.mockResolvedValue({ if_match: '"current-etag"' });
  mocks.confirm.mockResolvedValueOnce(false);
  show();
  const form = await openUpload();
  fireEvent.change(screen.getByLabelText('File'), {
    target: { files: [new File(['x'], 'file.txt')] },
  });
  fireEvent.submit(form);
  await waitFor(() =>
    expect(mocks.confirm).toHaveBeenCalledWith({
      title: 'Replace file.txt?',
      description: 'Replace the current object with ETag "current-etag".',
      confirmLabel: 'Replace',
    })
  );
  expect(mocks.sign).not.toHaveBeenCalled();
  await waitFor(() => expect(screen.getByRole('button', { name: /^Upload$/ })).toBeEnabled());
  mocks.sign.mockResolvedValue(signedPut);
  fireEvent.submit(form);
  await waitFor(() =>
    expect(mocks.sign).toHaveBeenCalledWith(
      'demo',
      'bucket-one',
      expect.objectContaining({ method: 'PUT', if_match: '"current-etag"' })
    )
  );
});

it('shows the tighter quota and opens the existing unfinished-upload controls inside the upload sheet', async () => {
  mocks.capacity.mockReturnValue({
    data: {
      fresh: true,
      billing_scope: 'organization',
      bucket_available_bytes: 16 * 1024 ** 2,
      shared_available_bytes: 8 * 1024 ** 2,
      unfinished_uploads: 1,
    },
  });
  mocks.multipartUploads.mockReturnValue({
    data: {
      items: [
        {
          id: 'unfinished',
          key: 'unfinished.mp4',
          state: 'active',
          size_bytes: 8 * 1024 ** 2,
          part_count: 2,
          expires_at: '2026-11-27T00:00:00Z',
        },
      ],
    },
  });
  show();
  expect(mocks.capacity).toHaveBeenLastCalledWith('demo', bucket.id, false);
  await openUpload();
  expect(mocks.capacity).toHaveBeenLastCalledWith('demo', bucket.id, true);
  const capacity = within(screen.getByRole('region', { name: 'Upload capacity' }));
  expect(capacity.getByText('8 MiB available after reservations')).toBeInTheDocument();
  expect(capacity.getByText('Organization limit')).toBeInTheDocument();
  const unfinished = capacity.getByText('Unfinished uploads (1)');
  await userEvent.click(unfinished);
  expect(unfinished.closest('details')).toHaveAttribute('open');
  expect(capacity.getByText('unfinished.mp4')).toBeInTheDocument();
  expect(
    capacity.getByRole('button', { name: 'Abort upload of unfinished.mp4' })
  ).toBeInTheDocument();
  expect(mocks.sign).not.toHaveBeenCalled();
});

it('opens the bucket capacity breakdown on demand and takes the user to unfinished uploads', async () => {
  const user = userEvent.setup();
  const refresh = vi.fn();
  const mib = 1024 ** 2;
  const observedAt = '2026-11-27T00:00:00.000Z';
  mocks.buckets.mockReturnValue({
    data: { ...capabilities, max_single_put_bytes: 64 * mib },
    isPending: false,
    error: null,
  });
  mocks.capacity.mockReturnValue({
    data: {
      fresh: true,
      billing_scope: 'organization',
      inventory_bytes: 32 * mib,
      inventory_observed_at: observedAt,
      version_inventory: {
        current_bytes: 20 * mib,
        retained_version_bytes: 12 * mib - 9,
        delete_marker_bytes: 9,
      },
      bucket_capacity_bytes: 48 * mib,
      multipart_reserved_bytes: 4 * mib,
      fixed_multipart_upload_bytes: 12 * mib,
      bucket_available_bytes: 16 * mib,
      shared_available_bytes: 8 * mib,
      unfinished_uploads: 2,
    },
    refetch: refresh,
  });
  mocks.multipartUploads.mockReturnValue({
    data: {
      items: [
        { id: 'upload-one', key: 'parts.mp4', state: 'active', size_bytes: 4 * mib, part_count: 1 },
        {
          id: 'upload-two',
          key: 'fixed.mp4',
          state: 'active',
          size_bytes: 12 * mib,
          part_count: 1,
        },
      ],
    },
  });
  show();
  expect(mocks.capacity).toHaveBeenCalledTimes(1);
  expect(mocks.capacity).toHaveBeenLastCalledWith('demo', bucket.id, false);
  await user.click(screen.getByRole('button', { name: 'Capacity breakdown' }));
  expect(mocks.capacity).toHaveBeenLastCalledWith('demo', bucket.id, true);
  const panel = within(screen.getByRole('region', { name: 'Capacity breakdown' }));
  expect(panel.getByText('Organization limit')).toBeInTheDocument();
  for (const [label, bytes] of [
    ['Stored in last inventory', '32 MiB'],
    ['Current files', '20 MiB'],
    ['Retained versions', '12 MiB'],
    ['Delete marker overhead', '9 B'],
    ['Counted toward bucket limit', '48 MiB'],
    ['Reserved for multipart parts', '4 MiB'],
    ['Declared size of unfinished fixed-size uploads', '12 MiB'],
    ['Bucket capacity left', '16 MiB'],
    ['Shared organization capacity left', '8 MiB'],
  ]) {
    expect(panel.getByText(label).nextElementSibling).toHaveTextContent(bytes);
  }
  expect(panel.getByText('Counted', { selector: 'dd' }).querySelector('time')).toHaveAttribute(
    'dateTime',
    observedAt
  );
  await user.click(panel.getByRole('button', { name: 'Refresh capacity' }));
  expect(refresh).toHaveBeenCalledOnce();
  const uploads = screen.getByText('Unfinished uploads (2)');
  await user.click(panel.getByRole('button', { name: 'Manage unfinished uploads' }));
  expect(uploads.closest('details')).toHaveAttribute('open');
  expect(uploads).toHaveFocus();
  expect(screen.getByRole('button', { name: 'Abort upload of parts.mp4' })).toBeInTheDocument();

  await user.click(panel.getByRole('button', { name: 'Review all versions' }));
  const versions = screen.getByRole('button', { name: 'All versions' });
  expect(versions).toHaveAttribute('aria-pressed', 'true');
  expect(versions).toHaveFocus();
  await user.click(screen.getByRole('button', { name: 'Current files' }));
  await user.click(screen.getByRole('button', { name: 'Capacity breakdown' }));
  await user.click(screen.getByRole('button', { name: 'Open cleanup rules' }));
  expect(screen.getByRole('heading', { name: 'Cleanup rules' })).toHaveFocus();
});

it('shows stale accounting without showing old capacity figures or disabling upload', async () => {
  mocks.capacity.mockReturnValue({
    data: {
      fresh: false,
      billing_scope: 'account',
      bucket_available_bytes: 0,
      shared_available_bytes: 0,
      inventory_bytes: 0,
      inventory_observed_at: '2026-11-27T00:00:00Z',
      bucket_capacity_bytes: 1024,
      multipart_reserved_bytes: 0,
      unfinished_uploads: 0,
    },
  });
  show();
  await userEvent.click(screen.getByRole('button', { name: 'Capacity breakdown' }));
  const breakdown = within(screen.getByRole('region', { name: 'Capacity breakdown' }));
  expect(breakdown.getByText('Version breakdown unavailable')).toBeInTheDocument();
  expect(breakdown.getByText('Stored in last inventory').nextElementSibling).toHaveTextContent(
    '0 B'
  );
  expect(breakdown.getByText('Bucket capacity left').nextElementSibling).toHaveTextContent(
    'Unavailable'
  );
  expect(breakdown.getByText('Counted toward bucket limit').nextElementSibling).toHaveTextContent(
    'Unavailable'
  );
  await userEvent.click(screen.getByRole('button', { name: 'Capacity breakdown' }));
  const form = await openUpload();
  const capacity = within(screen.getByRole('region', { name: 'Upload capacity' }));
  expect(capacity.getByText(/Storage accounting is stale/)).toBeInTheDocument();
  expect(capacity.queryByText(/available after reservations/)).toBeNull();
  fireEvent.change(within(form).getByLabelText('File'), {
    target: { files: [new File(['x'], 'file.txt')] },
  });
  expect(screen.getByRole('button', { name: /^Upload$/ })).toBeEnabled();
});

it('gives the actual bucket quota reason when signing rejects an upload after the preview', async () => {
  mocks.capacity.mockReturnValue({
    data: {
      fresh: true,
      billing_scope: 'account',
      bucket_available_bytes: 2 * 1024 ** 2,
      shared_available_bytes: 16 * 1024 ** 2,
      unfinished_uploads: 0,
    },
  });
  mocks.sign.mockRejectedValueOnce(
    new ApiError({
      type: 'about:blank',
      title: 'Conflict',
      status: 409,
      code: 'object_storage_capacity_reserved',
      limit_kind: 'bucket_bytes',
      limit: 10 * 1024 ** 2,
      observed: 11 * 1024 ** 2,
    })
  );
  show();
  const form = await openUpload();
  expect(screen.getByText('Bucket limit')).toBeInTheDocument();
  fireEvent.change(within(form).getByLabelText('File'), {
    target: { files: [new File(['x'], 'file.txt')] },
  });
  fireEvent.submit(form);
  await waitFor(() =>
    expect(mocks.toast).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'error',
        description: 'Bucket storage limit is 10 MiB. This upload would bring usage to 11 MiB.',
      })
    )
  );
  expect(mocks.upload).not.toHaveBeenCalled();
});

it.each([false, true])(
  'recovers the signed PUT after a lost response and reload with checksum enabled=%s',
  async (verified) => {
    const checksum = createHash('sha256').update('x').digest('base64');
    const capability = { ...bucket, signed_put_checksum_sha256: verified };
    mocks.buckets.mockReturnValue({
      data: { ...capabilities, items: [capability] },
      isPending: false,
      error: null,
    });
    const response = (status: 'pending' | 'completed') => ({
      data: {
        ...directReceipt,
        status,
        etag: status === 'completed' ? '"stored"' : '',
        ...(verified && status === 'completed' ? { checksum_sha256: checksum } : {}),
      },
      response: new Response(),
    });
    const get = spyApi('GET').mockResolvedValue(response('pending'));
    mocks.sign.mockResolvedValue(
      verified ? { ...signedPut, headers: { 'x-amz-checksum-sha256': checksum } } : signedPut
    );
    mocks.upload.mockImplementationOnce(async () => {
      const journal = Object.values(sessionStorage).join('');
      expect(journal).toContain(directReceipt.id);
      expect(journal).not.toContain(signedPut.url);
      if (verified) expect(journal).toContain(checksum);
      throw new TypeError('Connection lost after the provider committed');
    });
    const view = show();
    const form = await openUpload();
    fireEvent.change(screen.getByLabelText('File'), {
      target: { files: [new File(['x'], directReceipt.key, { type: directReceipt.content_type })] },
    });
    fireEvent.submit(form);
    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(
        expect.objectContaining({ kind: 'info', title: 'Upload awaiting confirmation' })
      )
    );
    if (verified)
      expect(mocks.sign).toHaveBeenCalledWith(
        'demo',
        bucket.id,
        expect.objectContaining({ checksum_sha256: checksum })
      );
    expect(get).toHaveBeenCalledWith('/v1/apps/{slug}/buckets/{bucket}/write-receipts/{receipt}', {
      params: { path: { slug: 'demo', bucket: bucket.id, receipt: directReceipt.id } },
    });

    // Another submit to the same key checks the same receipt and leaves the upload alone.
    fireEvent.submit(form);
    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Storage is still confirming the upload' })
      )
    );
    expect(mocks.sign).toHaveBeenCalledOnce();
    expect(mocks.upload).toHaveBeenCalledOnce();

    view.unmount();
    get.mockResolvedValue(response('completed'));
    show();
    await openUpload();
    expect(screen.getByLabelText('File')).toHaveValue('');
    await userEvent.click(
      screen.getByRole('button', { name: `Check upload status for ${directReceipt.key}` })
    );
    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(
        expect.objectContaining({ kind: 'success', title: 'Previous upload confirmed' })
      )
    );
    expect(screen.queryByRole('list', { name: 'Uploads awaiting confirmation' })).toBeNull();
    expect(sessionStorage.length).toBe(0);
    expect(mocks.sign).toHaveBeenCalledOnce();
    expect(mocks.upload).toHaveBeenCalledOnce();
  }
);

it('requires confirmation before restarting a direct upload with a missing receipt', async () => {
  const get = spyApi('GET').mockResolvedValue({
    response: new Response(null, { status: 404 }),
    error: { code: 'object_storage_not_found', status: 404, title: 'Not Found' },
  });
  const file = new File(['x'], directReceipt.key, { type: directReceipt.content_type });
  mocks.sign.mockResolvedValue(signedPut);
  mocks.upload.mockRejectedValueOnce(new Error('Lost PUT response'));
  show();
  const form = await openUpload();
  fireEvent.change(screen.getByLabelText('File'), { target: { files: [file] } });
  fireEvent.submit(form);
  await waitFor(() => expect(mocks.toast).toHaveBeenCalled());
  expect(get).toHaveBeenCalledOnce();

  mocks.confirm.mockResolvedValueOnce(false);
  fireEvent.submit(form);
  await waitFor(() =>
    expect(mocks.confirm).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Start a new upload?' })
    )
  );
  expect(mocks.sign).toHaveBeenCalledOnce();
  expect(sessionStorage.length).toBe(1);

  await waitFor(() => expect(screen.getByRole('button', { name: /^Upload$/ })).toBeEnabled());
  mocks.sign.mockResolvedValue({ ...signedPut, upload_id: '6f2b8c1e-5d4a-4e7b-9a10-6c2d8e4f1a77' });
  fireEvent.submit(form);
  await waitFor(() =>
    expect(mocks.toast).toHaveBeenCalledWith({ kind: 'success', title: 'Object uploaded' })
  );
  expect(mocks.sign).toHaveBeenCalledTimes(2);
  expect(mocks.upload).toHaveBeenCalledTimes(2);
  expect(mocks.observe).toHaveBeenCalledTimes(2);
  expect(sessionStorage.length).toBe(0);
});

it('keeps the upload unopened when the signed PUT has no receipt ID', async () => {
  mocks.sign.mockResolvedValue({ ...signedPut, upload_id: undefined });
  show();
  const form = await openUpload();
  fireEvent.change(screen.getByLabelText('File'), {
    target: { files: [new File(['x'], directReceipt.key)] },
  });
  fireEvent.submit(form);
  await waitFor(() =>
    expect(mocks.toast).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({
          message: 'Storage did not return a receipt for this upload.',
        }),
      })
    )
  );
  expect(mocks.upload).not.toHaveBeenCalled();
  expect(sessionStorage.length).toBe(0);
});

it('says who can reach the bucket from its grants, keys and binding', () => {
  mocks.bindings.mockReturnValue({
    data: {
      items: [
        {
          id: 'bind-1',
          prefix: 'GREGALE_S3_ASSETS',
          credential: { id: 'cred-1', label: 'app', permission: 'read', status: 'active' },
        },
      ],
    },
    isPending: false,
    error: null,
  });
  mocks.grants.mockReturnValue({
    data: {
      items: [
        { key_id: 'k1', key_label: 'CI deploy', key_status: 'active', permission: 'read' },
        {
          key_id: 'k2',
          key_label: 'nightly-backup',
          key_status: 'active',
          permission: 'read_write',
        },
        { key_id: 'k3', key_label: 'old', key_status: 'revoked', permission: 'read_write' },
      ],
    },
    isPending: false,
    error: null,
  });
  show();
  expect(
    screen.getByText((_, node) =>
      node?.tagName === 'P'
        ? node.textContent ===
          'Your app and two keys can read these files. One key can also change them.'
        : false
    )
  ).toBeInTheDocument();
  const chips = screen.getByRole('list', { name: 'What can reach assets' });
  expect(within(chips).getByText("demo's code")).toBeInTheDocument();
  expect(within(chips).getByText('nightly-backup')).toBeInTheDocument();
  expect(within(chips).getByText('· reads and writes')).toBeInTheDocument();
  expect(within(chips).queryByText('old')).not.toBeInTheDocument();
});

it('keeps the access map one click away and sends Manage access to the code tab', async () => {
  const user = userEvent.setup();
  const change = vi.fn();
  mocks.grants.mockReturnValue({
    data: {
      items: [{ key_id: 'k1', key_label: 'CI deploy', key_status: 'active', permission: 'read' }],
    },
    isPending: false,
    error: null,
  });
  render(<Routed onChange={change} start={{ bucket: 'bucket-one' }} />);
  expect(screen.queryByRole('figure', { name: 'Who can reach assets' })).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Show map' }));
  expect(screen.getByRole('figure', { name: 'Who can reach assets' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Hide map' })).toHaveAttribute('aria-expanded', 'true');
  await user.click(screen.getByRole('button', { name: 'Manage access' }));
  expect(change).toHaveBeenLastCalledWith(
    { app: 'demo', bucket: 'bucket-one', tab: 'code' },
    undefined
  );
});

it('reads grants and app connections only where the account has them', async () => {
  const user = userEvent.setup();
  const off = new Set(['bucket-access-grants', 'object-storage-compute']);
  mocks.access.mockImplementation((id: string) => ({
    access: off.has(id) ? 'off' : 'on',
    refresh: vi.fn(),
  }));
  // apid answers a hidden capability's routes 404.
  const notFound = (_slug: string, bucket: string) =>
    bucket
      ? { data: undefined, isPending: false, error: new Error('not found') }
      : { data: undefined, isPending: true, error: null };
  mocks.grants.mockImplementation(notFound);
  mocks.bindings.mockImplementation(notFound);
  const change = vi.fn();
  render(<Routed onChange={change} start={{ bucket: 'bucket-one' }} />);
  expect(await screen.findByRole('button', { name: 'Upload files' })).toBeInTheDocument();
  expect(screen.queryByText(/Could not read everything/)).toBeNull();
  expect(screen.queryByText(/Checking who can reach/i)).toBeNull();
  for (const hook of [mocks.grants, mocks.bindings])
    expect(hook.mock.calls.every(([, bucket]) => !bucket)).toBe(true);
  await user.click(screen.getByRole('tab', { name: 'Use from code' }));
  expect(screen.getByText('API-key grants')).toBeInTheDocument();
  expect(screen.queryByText(/couldn.t read|could not read/i)).toBeNull();
});

it('verifies the selected file and immutable version through their download actions', async () => {
  const user = userEvent.setup();
  const key = 'file.txt';
  const etag = '"current"';
  const versionId = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c03';
  mocks.buckets.mockReturnValue({
    data: {
      ...capabilities,
      items: [
        {
          ...bucket,
          verified_download_sha256: true,
          verified_multipart_download_sha256: true,
        },
      ],
    },
    isPending: false,
    error: null,
  });
  mocks.objects.mockReturnValue({
    data: { items: [{ key, etag, size_bytes: 3 }] },
    isPending: false,
    error: null,
  });
  mocks.versions.mockReturnValue({
    data: { items: [{ key, version_id: versionId, size_bytes: 3, is_latest: true }] },
    isPending: false,
    error: null,
  });
  const checksums = ['a', 'bc'].map((part) => createHash('sha256').update(part).digest());
  const composite = createHash('sha256').update(Buffer.concat(checksums)).digest('base64') + '-2';
  const headers = { 'X-Amz-Checksum-Mode': 'ENABLED' };
  mocks.sign
    .mockResolvedValueOnce({
      method: 'GET',
      url: 'https://storage.example/current',
      headers: { ...headers, 'If-Match': etag },
    })
    .mockResolvedValueOnce({
      method: 'GET',
      url: 'https://storage.example/version',
      headers,
      multipart_checksum: {
        checksum_sha256: composite,
        parts: checksums.map((part, i) => ({
          part_number: i + 1,
          size_bytes: i + 1,
          checksum_sha256: part.toString('base64'),
        })),
      },
    });
  const checksum = createHash('sha256').update('abc').digest('base64');
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      new Response('abc', { headers: { ETag: etag, 'X-Amz-Checksum-Sha256': checksum } })
    )
    .mockResolvedValueOnce(
      new Response('abc', {
        headers: {
          'X-Amz-Version-Id': versionId,
          'X-Amz-Checksum-Type': 'COMPOSITE',
          'X-Amz-Checksum-Sha256': composite,
        },
      })
    );
  const close = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal(
    'showSaveFilePicker',
    vi.fn().mockResolvedValue({
      createWritable: vi
        .fn()
        .mockResolvedValue({ write: vi.fn().mockResolvedValue(undefined), close }),
    })
  );
  vi.stubGlobal('fetch', fetch);
  try {
    show();
    await user.click(await fileAction(key, 'Verify download'));
    await waitFor(() => expect(close).toHaveBeenCalledTimes(1));
    expect(mocks.sign).toHaveBeenNthCalledWith(1, 'demo', bucket.id, {
      key,
      method: 'GET',
      expires_in: 300,
      checksum_mode: 'ENABLED',
      verify_multipart: true,
      if_match: etag,
    });

    await user.click(screen.getByRole('button', { name: 'All versions' }));
    await user.click(
      screen.getByRole('button', { name: `Verify download of version ${versionId} of ${key}` })
    );
    await waitFor(() => expect(close).toHaveBeenCalledTimes(2));
    expect(mocks.sign).toHaveBeenNthCalledWith(2, 'demo', bucket.id, {
      key,
      method: 'GET',
      expires_in: 300,
      checksum_mode: 'ENABLED',
      verify_multipart: true,
      version_id: versionId,
    });
    expect(mocks.toast).toHaveBeenCalledTimes(2);
    expect(mocks.toast).toHaveBeenLastCalledWith({
      kind: 'success',
      title: 'Download verified',
      description: key,
    });
  } finally {
    vi.unstubAllGlobals();
  }
});

it('starts, resumes, and discards opt-in progress for the original revision from Files', async () => {
  const user = userEvent.setup();
  const source = { key: 'report.txt', bytes: 3, etag: '"original"' };
  const scope = ['account-one', 'me@example.test', 'demo', bucket.id];
  mocks.supportsPersistentDownloads.mockReturnValue(true);
  mocks.buckets.mockReturnValue({
    data: {
      ...capabilities,
      items: [
        {
          ...bucket,
          verified_download_sha256: true,
          resumable_verified_downloads: true,
        },
      ],
    },
    isPending: false,
    error: null,
  });
  mocks.objects.mockReturnValue({
    data: { items: [{ key: source.key, etag: source.etag, size_bytes: source.bytes }] },
    isPending: false,
    error: null,
  });
  mocks.savePersistentDownload.mockImplementationOnce(async () => {
    mocks.listSavedDownloads.mockResolvedValue([{ id: savedDownloadId(source), source }]);
    throw new Error('Connection interrupted');
  });
  const page = show();
  expect(screen.queryByRole('region', { name: 'Saved downloads' })).toBeNull();
  await user.click(await fileAction(source.key, 'Keep progress on this device'));
  expect(mocks.savePersistentDownload).toHaveBeenLastCalledWith(
    scope,
    source,
    expect.any(Function),
    'start'
  );
  await screen.findByRole('region', { name: 'Saved downloads' });
  page.unmount();

  // The replacement has a different ETag. The saved entry still uses the original one.
  mocks.objects.mockReturnValue({
    data: { items: [{ key: source.key, etag: '"replacement"', size_bytes: source.bytes }] },
    isPending: false,
    error: null,
  });
  show();
  const saved = await screen.findByRole('region', { name: 'Saved downloads' });
  expect(within(saved).getByText('ETag "original"')).toBeInTheDocument();
  mocks.savePersistentDownload.mockRejectedValueOnce(new Error('Object changed'));
  await user.click(
    within(saved).getByRole('button', { name: `Resume saved download of ${source.key}` })
  );
  expect(mocks.savePersistentDownload).toHaveBeenLastCalledWith(
    scope,
    source,
    expect.any(Function),
    'resume'
  );
  mocks.discardSavedDownload.mockImplementationOnce(async () => {
    mocks.listSavedDownloads.mockResolvedValue([]);
  });
  await user.click(
    within(saved).getByRole('button', { name: `Discard saved download of ${source.key}` })
  );
  expect(mocks.discardSavedDownload).toHaveBeenCalledWith(scope, source);
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Saved downloads' })).toBeNull());
});

it('keeps download progress for an exact historical version', async () => {
  const user = userEvent.setup();
  const source = { key: 'archived.txt', bytes: 3, versionId: 'historical-version-id' };
  mocks.supportsPersistentDownloads.mockReturnValue(true);
  mocks.buckets.mockReturnValue({
    data: {
      ...capabilities,
      items: [
        {
          ...bucket,
          verified_download_sha256: true,
          resumable_verified_downloads: true,
        },
      ],
    },
    isPending: false,
    error: null,
  });
  mocks.versions.mockReturnValue({
    data: { items: [{ key: source.key, version_id: source.versionId, size_bytes: source.bytes }] },
    isPending: false,
    error: null,
  });
  show();
  await user.click(screen.getByRole('button', { name: 'All versions' }));
  await user.click(
    screen.getByRole('button', {
      name: `Keep progress on this device for version ${source.versionId} of ${source.key}`,
    })
  );
  expect(mocks.savePersistentDownload).toHaveBeenCalledWith(
    ['account-one', 'me@example.test', 'demo', bucket.id],
    source,
    expect.any(Function),
    'start'
  );
});

it('opens a file menu from the keyboard', async () => {
  const user = userEvent.setup();
  mocks.confirm.mockResolvedValue(false);
  show();
  screen.getByRole('button', { name: 'Actions for file.txt' }).focus();
  await user.keyboard('{Enter}');
  const menu = await screen.findByRole('menu');
  expect(
    within(menu)
      .getAllByRole('menuitem')
      .map((item) => item.textContent)
  ).toEqual(['Copy link', 'Tags', 'Download', 'Delete']);
});

it('finds a file among the ones this page shows', async () => {
  const user = userEvent.setup();
  mocks.objects.mockReturnValue({
    data: {
      items: [
        { key: 'robots.txt', size_bytes: 68 },
        { key: 'manifest.json', size_bytes: 734 },
      ],
    },
    isPending: false,
    error: null,
  });
  show();
  await user.type(screen.getByRole('textbox', { name: 'Find a file' }), 'robot');
  expect(screen.getByText('robots.txt')).toBeInTheDocument();
  expect(screen.queryByText('manifest.json')).not.toBeInTheDocument();
  await user.clear(screen.getByRole('textbox', { name: 'Find a file' }));
  await user.type(screen.getByRole('textbox', { name: 'Find a file' }), 'zzz');
  expect(screen.getByText('Nothing on this page matches “zzz”.')).toBeInTheDocument();
});
