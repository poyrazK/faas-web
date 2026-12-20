import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FieldError, fieldErrorProps, useFormValidation, Select } from '@/components/ui/field';
import { useAuth } from '@/lib/auth';
import { api, unwrap } from '@/lib/api/client';
import { ApiError, errorMessage } from '@/lib/api/errors';
import { keys, retryPolicy, useApp } from '@/lib/api/queries';
import { createImageApp, deployImage } from '@/lib/api/image-deployments';
import { invalidateProjectApps, orgAppsKey, useWorkspaceTarget } from '@/lib/api/workspace-apps';
import { useCapability } from '@/lib/api/capabilities';
import { readPrivateAppCreateContext } from '@/lib/api/bindings';
import { readWorkerCreateContext } from '@/lib/api/worker-create';
import {
  healthPathError,
  imageReferenceError,
  imageRequest,
  portOverrideError,
} from '@/lib/oci-image';
import { workerCreateRequest, workerLifecycleErrors } from '@/lib/worker-image';
import { planDefaultMemoryMb } from '@/lib/plan';
import {
  clearImageOperation,
  creationReplayAllowed,
  newImageOperation,
  readImageOperation,
  saveImageOperation,
  type ImageOperation,
  type ImageWorkloadKind,
} from '@/lib/image-operation';
import { useUnsavedGuard } from '@/lib/use-unsaved-guard';
import { appNameError } from './new-app-validation';
import { CapabilityNotice } from './capability-notice';
import { DeploymentProgress } from './deployment-progress';
import {
  AdvancedSettings,
  appAccessOptions,
  publicAccessSummary,
  SettingChoices,
  SettingRow,
  SettingsSection,
} from './new-app-settings';
import { WorkerReleaseProgress } from './worker-release-progress';
import { NewAppReviewGrid } from './new-app-rail';
import type { components } from '@/lib/api/schema';

// A new request's settled admission/validation refusal did not accept a release.
// Conflict and transport/server failures remain ambiguous; never clear those implicitly.
type ImageField =
  | 'app-name'
  | 'image'
  | 'memory'
  | 'port'
  | 'health'
  | 'deadline'
  | 'retries'
  | 'registry-username'
  | 'registry-password';

function definitivelyRejected(error: unknown) {
  return (
    error instanceof ApiError && [400, 401, 402, 403, 404, 413, 422, 429].includes(error.status)
  );
}

interface ImageProjectProps {
  project?: { id: string; slug: string };
  projectField?: ReactNode;
  projectUnavailable?: boolean;
}

export function ImageDeployForm({
  slug,
  kind = 'http',
  ...projectProps
}: {
  slug?: string;
  kind?: ImageWorkloadKind;
} & ImageProjectProps) {
  const { account } = useAuth();
  if (!account) return <p role="status">Verifying your account…</p>;
  return (
    <ImageJourney
      key={`${account.id}:${slug ?? 'new'}:${kind}`}
      accountId={account.id}
      plan={account.plan}
      maxMemory={account.limits.ram_mb}
      slug={slug ?? ''}
      kind={kind}
      {...projectProps}
    />
  );
}
export function ImageDeploymentPanel({ slug }: { slug: string }) {
  const { account } = useAuth();
  const app = useApp(slug, { enabled: Boolean(account) }, account?.id);
  const [open, setOpen] = useState(false);
  if (!account || app.isPending) return <p role="status">Verifying app image mode…</p>;
  if (app.isError) return <p role="alert">App image mode unavailable. Retry the app page.</p>;
  if (app.data?.type !== 'app') return null;
  const kind = app.data.manifest?.execution_mode === 'worker' ? 'worker' : 'http';
  return (
    <div className="flex flex-col gap-3">
      <Button variant="outline" aria-expanded={open} onClick={() => setOpen(!open)}>
        Deploy image
      </Button>
      {open && <ImageDeployForm slug={slug} kind={kind} />}
    </div>
  );
}
function ImageJourney({
  accountId,
  plan,
  maxMemory,
  slug,
  kind,
  project,
  projectField,
  projectUnavailable,
}: {
  accountId: string;
  plan: components['schemas']['CapabilitiesResponse']['plan'];
  maxMemory: number;
  slug: string;
  kind: ImageWorkloadKind;
} & ImageProjectProps) {
  const [recovery] = useState(() => {
    try {
      return { operation: readImageOperation(accountId, slug, kind), error: null };
    } catch (error) {
      return { operation: null, error: errorMessage(error) };
    }
  });
  const [operation, setOperation] = useState<ImageOperation | null>(recovery.operation);
  const [editingApp, setEditingApp] = useState<ImageOperation | null>(null);
  const [observedTerminal, setObservedTerminal] = useState<string>();
  const fixedApp = editingApp?.createRequest.slug || slug;
  const [name, setName] = useState(slug);
  const [image, setImage] = useState('');
  const [port, setPort] = useState('');
  const [health, setHealth] = useState('');
  // A new image app starts at the plan's default size (Free 256 MB), as the
  // API does when ram_mb is omitted.
  const [memory, setMemory] = useState(() => planDefaultMemoryMb(maxMemory));
  const [restartPolicy, setRestartPolicy] = useState<
    'always' | 'on-failure' | 'unless-stopped' | 'no'
  >('always');
  const [startupDeadline, setStartupDeadline] = useState(0);
  const [maxRetries, setMaxRetries] = useState(0);
  const [visibility, setVisibility] = useState<'public' | 'internal'>('public');
  const [allowAuto, setAllowAuto] = useState(false);
  const [privateRegistry, setPrivateRegistry] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(recovery.error);
  // Field-level preflight answers beside the field and focuses it; what is
  // left (capability checks, worker shape) still reports in the alert above.
  const fieldsId = useId();
  const fieldsForm = useRef<HTMLFormElement>(null);
  const advanced = useRef<HTMLDetailsElement>(null);
  const reviewPanel = useRef<HTMLDivElement>(null);
  const wasReviewing = useRef(false);
  useEffect(() => {
    if (reviewing) reviewPanel.current?.focus();
    else if (wasReviewing.current) {
      const imageField = fieldsForm.current?.elements.namedItem('image');
      if (imageField instanceof HTMLElement) imageField.focus();
    }
    wasReviewing.current = reviewing;
  }, [reviewing]);
  const fieldValidation = useFormValidation<ImageField>();
  const [conflicted, setConflicted] = useState(false);
  const [inspected, setInspected] = useState(false);
  const [confirmAttempt, setConfirmAttempt] = useState(false);
  const [history, setHistory] = useState<components['schemas']['DeploymentResponse'][]>([]);
  const availability = useCapability('container-deployments');
  const workerAvailability = useCapability('worker-pools');
  const privateAvailability = useCapability('private-apps');
  const existingWorker = useApp(
    slug,
    { enabled: kind === 'worker' && Boolean(slug) && !editingApp },
    accountId
  );
  const cache = useQueryClient();
  const workspace = useWorkspaceTarget();
  // Only a new app is created anywhere; a recovered operation keeps its own.
  const creatingIn = editingApp ? editingApp.org : slug ? undefined : workspace.org || undefined;
  const active = useRef(true);
  const lock = useRef(false);
  const currentAvailability = useRef({
    image: availability.state,
    worker: workerAvailability.state,
    private: privateAvailability.state,
  });
  useEffect(() => {
    currentAvailability.current = {
      image: availability.state,
      worker: workerAvailability.state,
      private: privateAvailability.state,
    };
  }, [availability.state, workerAvailability.state, privateAvailability.state]);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  const existingManifest =
    kind === 'worker' && slug && !editingApp ? existingWorker.data?.manifest : undefined;
  const reviewedRestartPolicy =
    existingManifest?.execution_mode === 'worker'
      ? (existingManifest.restart_policy ?? 'always')
      : restartPolicy;
  const reviewedStartupDeadline =
    existingManifest?.execution_mode === 'worker'
      ? (existingManifest.startup_deadline_s ?? 0)
      : startupDeadline;
  const reviewedMaxRetries =
    existingManifest?.execution_mode === 'worker'
      ? (existingManifest.max_retries ?? 0)
      : maxRetries;
  const registrySlug = operation?.appId ? operation.createRequest.slug : fixedApp;
  const registry = useQuery({
    queryKey: ['account', accountId, 'image-registry', registrySlug],
    queryFn: ({ signal }) =>
      unwrap(
        api.GET('/v1/apps/{slug}/registry-credentials', {
          params: { path: { slug: registrySlug } },
          signal,
        })
      ),
    enabled: Boolean(registrySlug),
    retry: retryPolicy,
  });
  useUnsavedGuard(
    Boolean(operation && operation.stage !== 'accepted') || Boolean(image || password)
  );
  const permitted =
    availability.state === 'available' &&
    (kind !== 'worker' ||
      (plan !== 'free' &&
        workerAvailability.state === 'available' &&
        privateAvailability.state === 'available')) &&
    !busy &&
    !recovery.error;
  const privateCreateAllowed =
    visibility !== 'internal' ||
    Boolean(fixedApp) ||
    (privateAvailability.accountId === accountId && privateAvailability.state === 'available');
  const frozen = Boolean(operation);
  const unknown = operation?.stage === 'deploy-unknown' || operation?.stage === 'deploy-submitting';
  const credentialsNeeded = operation?.stage === 'credentials';
  function persist(next: ImageOperation) {
    if (!active.current)
      throw new Error('Account or app selection changed. Resume from its saved recovery record.');
    saveImageOperation(next);
    setOperation(next);
    return next;
  }
  function ensureCanWrite() {
    if (
      !active.current ||
      currentAvailability.current.image !== 'available' ||
      (kind === 'worker' &&
        (currentAvailability.current.worker !== 'available' ||
          currentAvailability.current.private !== 'available'))
    )
      throw new Error('Availability or account changed. Resume after verifying access.');
  }
  async function verifyApp(current: ImageOperation) {
    const app = await unwrap(
      api.GET('/v1/apps/{slug}', { params: { path: { slug: current.createRequest.slug } } })
    );
    if (app.id !== current.appId || app.type !== 'app')
      throw new Error('The app identity or type has changed. Inspect the app before resuming.');
    if (current.createRequest.project_id && app.project_id !== current.createRequest.project_id)
      throw new Error('The app is no longer in the selected project. Inspect it before deploying.');
    if (kind === 'worker' && app.manifest?.execution_mode !== 'worker')
      throw new Error(
        'Worker execution mode is not confirmed on this app. Inspect it before deploying.'
      );
    if (
      kind === 'worker' &&
      (app.manifest?.restart_policy !== current.createRequest.restart_policy ||
        (app.manifest?.startup_deadline_s ?? 0) !==
          (current.createRequest.startup_deadline_s ?? 0) ||
        (app.manifest?.max_retries ?? 0) !== (current.createRequest.max_retries ?? 0))
    )
      throw new Error(
        'Worker lifecycle settings changed since review. Review the current worker settings before deploying.'
      );
    if (current.createRequest.visibility === 'internal' && app.visibility !== 'internal')
      throw new Error('Internal visibility is not confirmed. Inspect the app before deploying.');
    ensureCanWrite();
    if (app.visibility === 'internal' || app.visibility === 'public') {
      const endpoint = app.visibility === 'internal' ? undefined : app.url;
      if (current.createRequest.visibility !== app.visibility || current.endpoint !== endpoint)
        return persist({
          ...current,
          createRequest: { ...current.createRequest, visibility: app.visibility },
          endpoint,
        });
    }
    return current;
  }
  async function submitDeployment(current: ImageOperation) {
    ensureCanWrite();
    if (kind === 'worker') {
      await readWorkerCreateContext(accountId, plan);
      ensureCanWrite();
    }
    current = await verifyApp(current);
    current = persist({ ...current, stage: 'deploy-submitting' });
    try {
      const deployment = await deployImage(
        current.createRequest.slug,
        current.deployRequest,
        current.deployKey
      );
      if (!deployment?.id) throw new Error('No accepted deployment identity was returned.');
      persist({ ...current, stage: 'accepted', deploymentId: deployment.id });
      void cache.invalidateQueries({ queryKey: keys.apps });
      void cache.invalidateQueries({ queryKey: keys.deployments });
      void cache.invalidateQueries({ queryKey: keys.appDeployments(current.createRequest.slug) });
    } catch (error) {
      if (active.current)
        persist({
          ...current,
          stage: definitivelyRejected(error) ? 'deploy-rejected' : 'deploy-unknown',
        });
      throw error;
    }
  }
  async function saveCredentialAndDeploy(current: ImageOperation) {
    if (!username || !password)
      throw new Error(
        'Re-enter the registry username and password. Credentials are never saved in recovery records.'
      );
    const registryHost = current.deployRequest.image!.split('/')[0];
    ensureCanWrite();
    if (kind === 'worker') {
      await readWorkerCreateContext(accountId, plan);
      ensureCanWrite();
    }
    current = await verifyApp(current);
    await unwrap(
      api.PUT('/v1/apps/{slug}/registry-credentials', {
        params: { path: { slug: current.createRequest.slug } },
        body: { registry: `https://${registryHost}`, username, password },
      })
    );
    if (!active.current) return;
    setPassword('');
    setUsername('');
    current = persist({ ...current, stage: 'app-created', needsCredentials: false });
    void registry.refetch();
    await submitDeployment(current);
  }
  async function run(task: () => Promise<void>) {
    if (!permitted || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await task();
    } catch (error) {
      if (active.current) {
        setError(errorMessage(error));
        if (error instanceof ApiError && error.status === 409 && !operation?.appId)
          setConflicted(true);
      }
    } finally {
      lock.current = false;
      if (active.current) setBusy(false);
    }
  }
  async function createOrRecover(current: ImageOperation, freshRequest = false) {
    ensureCanWrite();
    if (!creationReplayAllowed(current) || conflicted)
      throw new Error(
        'The creation outcome is unresolved. Inspect the app; do not create a renamed replacement.'
      );
    if (kind === 'worker' || current.createRequest.visibility === 'internal') {
      if (kind === 'worker') await readWorkerCreateContext(accountId, plan);
      else await readPrivateAppCreateContext(accountId, plan);
      ensureCanWrite();
    }
    let app;
    try {
      app = await createImageApp(current.createRequest, current.createKey, current.org ?? null);
    } catch (error) {
      // An old ambiguous creation may already have created its app. A later
      // refusal after account changes is not proof about that earlier attempt.
      if (
        freshRequest &&
        active.current &&
        (definitivelyRejected(error) || (error instanceof ApiError && error.status === 409))
      )
        persist({ ...current, stage: 'create-rejected' });
      throw error;
    }
    if (!app?.id || app.slug !== current.createRequest.slug)
      throw new Error(
        'App creation returned an unexpected identity. Inspect your apps before resuming.'
      );
    if (current.createRequest.visibility === 'internal' && app.visibility !== 'internal') {
      persist({ ...current, appId: app.id, endpoint: undefined, stage: 'app-created' });
      throw new Error('Internal visibility was not confirmed. Inspect the app before deploying.');
    }
    current = persist({
      ...current,
      appId: app.id,
      endpoint: current.createRequest.visibility === 'internal' ? undefined : app.url,
      stage: current.needsCredentials ? 'credentials' : 'app-created',
    });
    void cache.invalidateQueries({ queryKey: keys.apps });
    if (current.org) void cache.invalidateQueries({ queryKey: orgAppsKey(current.org) });
    if (current.createRequest.project_id) invalidateProjectApps(cache);
    if (current.needsCredentials) await saveCredentialAndDeploy(current);
    else await submitDeployment(current);
  }
  async function start() {
    if (!fixedApp && projectUnavailable)
      throw new Error('Go back and choose an available project before creating the app.');
    const request = imageRequest(
      image,
      kind === 'worker' ? '' : port,
      kind === 'worker' ? '' : health,
      allowAuto
    );
    if (!fixedApp && appNameError(name)) throw new Error(appNameError(name)!);
    if (memory > maxMemory) throw new Error('Memory exceeds this plan’s per-app limit.');
    const createRequest =
      kind === 'worker' && !editingApp && !slug
        ? workerCreateRequest({
            slug: name,
            memory,
            maxMemory,
            plan,
            restartPolicy,
            startupDeadline,
            maxRetries,
          })
        : kind === 'worker' && !editingApp && slug
          ? {
              slug,
              type: 'app' as const,
              ram_mb: existingWorker.data?.ram_mb,
              visibility: 'internal' as const,
              execution_mode: 'worker' as const,
              restart_policy: reviewedRestartPolicy,
              startup_deadline_s: reviewedStartupDeadline,
              max_retries: reviewedMaxRetries,
            }
          : undefined;
    const current = persist({
      ...newImageOperation(
        accountId,
        editingApp?.createRequest ?? {
          ...(createRequest ?? {
            slug: fixedApp || name,
            type: 'app',
            ram_mb: memory,
            idle_timeout_s: 0,
            visibility,
          }),
          ...(!fixedApp && project ? { project_id: project.id } : {}),
        },
        request,
        editingApp?.existingSlug ?? slug,
        kind
      ),
      // Fixed at review: a replay of this creation must reach the same workspace.
      ...(creatingIn ? { org: creatingIn } : {}),
      needsCredentials: privateRegistry,
      ...(editingApp
        ? {
            appId: editingApp.appId,
            endpoint: editingApp.endpoint,
            stage: privateRegistry ? ('credentials' as const) : ('app-created' as const),
          }
        : {}),
    });
    if (editingApp) {
      if (current.needsCredentials) await saveCredentialAndDeploy(current);
      else await submitDeployment(current);
    } else if (slug) await resumeExisting(current);
    else await createOrRecover(current, true);
  }
  function editRequest(current: ImageOperation) {
    if (!active.current || busy) return;
    try {
      clearImageOperation(current);
      setEditingApp(current.appId ? current : null);
      setOperation(null);
      setObservedTerminal(undefined);
      setConflicted(false);
      setReviewing(false);
      setName(current.createRequest.slug);
      setImage(current.deployRequest.image ?? '');
      setPort(
        current.deployRequest.overrides?.port ? String(current.deployRequest.overrides.port) : ''
      );
      setHealth(current.deployRequest.overrides?.healthcheck?.path ?? '');
      setMemory(current.createRequest.ram_mb ?? planDefaultMemoryMb(maxMemory));
      setAllowAuto(current.deployRequest.full_rootfs_allow_auto === true);
      setRestartPolicy(current.createRequest.restart_policy ?? 'always');
      setStartupDeadline(current.createRequest.startup_deadline_s ?? 0);
      setMaxRetries(current.createRequest.max_retries ?? 0);
      setPrivateRegistry(false);
      setUsername('');
      setPassword('');
      setError(null);
    } catch (error) {
      setError(errorMessage(error));
    }
  }
  async function resumeExisting(current: ImageOperation) {
    ensureCanWrite();
    const app = await unwrap(api.GET('/v1/apps/{slug}', { params: { path: { slug } } }));
    if (!app?.id || app.slug !== slug || app.type !== 'app')
      throw new Error('Deploy image requires a container app. No app was changed.');
    if (
      kind === 'worker' &&
      (app.manifest?.execution_mode !== 'worker' || app.visibility !== 'internal')
    )
      throw new Error('Worker mode and internal visibility must be confirmed before deploying.');
    if (kind === 'http' && app.manifest?.execution_mode === 'worker')
      throw new Error('This app is a worker. Return to its app page and review a worker image.');
    current = persist({
      ...current,
      appId: app.id,
      endpoint: app.visibility === 'internal' ? undefined : app.url,
      createRequest: { ...current.createRequest, visibility: app.visibility ?? 'public' },
      stage: privateRegistry ? 'credentials' : 'app-created',
    });
    if (current.needsCredentials)
      await saveCredentialAndDeploy(persist({ ...current, stage: 'credentials' }));
    else await submitDeployment(current);
  }
  async function reviewCurrentWorker(current: ImageOperation) {
    if (!current.appId || busy || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      const app = await unwrap(
        api.GET('/v1/apps/{slug}', { params: { path: { slug: current.createRequest.slug } } })
      );
      if (
        app.id !== current.appId ||
        app.type !== 'app' ||
        app.manifest?.execution_mode !== 'worker' ||
        app.visibility !== 'internal'
      )
        throw new Error('Worker identity, mode, or visibility changed. Inspect the app.');
      if (!active.current) return;
      editRequest({
        ...current,
        createRequest: {
          ...current.createRequest,
          restart_policy: app.manifest.restart_policy ?? 'always',
          startup_deadline_s: app.manifest.startup_deadline_s ?? 0,
          max_retries: app.manifest.max_retries ?? 0,
        },
      });
    } catch (error) {
      if (active.current) setError(errorMessage(error));
    } finally {
      lock.current = false;
      if (active.current) setBusy(false);
    }
  }
  async function inspect() {
    if (!operation?.appId || busy || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      const app = await unwrap(
        api.GET('/v1/apps/{slug}', { params: { path: { slug: operation.createRequest.slug } } })
      );
      if (app.id !== operation.appId)
        throw new Error('The app identity has changed. Do not resume this operation.');
      const result = await unwrap(
        api.GET('/v1/apps/{slug}/deployments', {
          params: { path: { slug: operation.createRequest.slug }, query: { limit: 20 } },
        })
      );
      if (!active.current) return;
      setHistory(result.items.filter((item) => item.app_id === operation.appId));
      setInspected(true);
    } catch (error) {
      if (active.current) setError(errorMessage(error));
    } finally {
      lock.current = false;
      if (active.current) setBusy(false);
    }
  }
  const title = kind === 'worker' ? 'Worker image' : slug ? 'Deploy image' : 'Container image';
  const fieldErrors: Partial<Record<ImageField, string>> = {
    'app-name': fixedApp ? undefined : appNameError(name),
    image: imageReferenceError(image),
    memory:
      fixedApp || (Number.isInteger(memory) && memory >= 128 && memory <= maxMemory)
        ? undefined
        : 'Select memory within your plan limit.',
    port: kind === 'http' ? portOverrideError(port) : undefined,
    health: kind === 'http' ? healthPathError(health) : undefined,
    ...(kind === 'worker' && !fixedApp
      ? workerLifecycleErrors(plan, startupDeadline, maxRetries)
      : {}),
    'registry-username': privateRegistry && !username ? 'Enter the registry username.' : undefined,
    'registry-password': privateRegistry && !password ? 'Enter the registry password.' : undefined,
  };
  const shownError = (field: ImageField) =>
    fieldValidation.submitAttempted ? fieldErrors[field] : undefined;
  const fieldProps = (field: ImageField) => ({
    id: `${fieldsId}-${field}`,
    name: field,
    form: `${fieldsId}-fields`,
    ...fieldErrorProps(shownError(field), `${fieldsId}-${field}-error`),
  });
  const fieldError = (field: ImageField) => {
    const message = shownError(field);
    return message ? <FieldError id={`${fieldsId}-${field}-error`}>{message}</FieldError> : null;
  };

  return (
    <section aria-label={title} className="flex flex-col gap-8">
      {/* In New app the page header names this step; on an app page the form
          names itself. What the image must be sits with the image field. */}
      <h2 className={slug ? 'text-lg font-medium' : 'sr-only'}>{title}</h2>
      {/* A capability that is simply available needs no line; one that is
          missing, not on the plan, or unconfirmed says so and how to act. */}
      {availability.state !== 'available' && (
        <CapabilityNotice
          capability={availability.capability}
          state={availability.state}
          onRetry={availability.refresh}
        />
      )}
      {kind === 'worker' && workerAvailability.state !== 'available' && (
        <CapabilityNotice
          capability={workerAvailability.capability}
          state={workerAvailability.state}
          onRetry={workerAvailability.refresh}
        />
      )}
      {((kind === 'worker' && !fixedApp) || (!fixedApp && visibility === 'internal')) &&
        privateAvailability.state !== 'available' && (
          <CapabilityNotice
            capability={privateAvailability.capability}
            state={privateAvailability.state}
            onRetry={privateAvailability.refresh}
          />
        )}
      {error && (
        <p role="alert" className="text-sm text-[color:var(--status-critical)]">
          {error}
        </p>
      )}
      {operation ? (
        <div className="flex flex-col gap-4 surface rounded-[1.25rem] bg-card p-4">
          <p className="break-all text-sm">
            App: <strong>{operation.createRequest.slug}</strong> · Image:{' '}
            <code>{operation.deployRequest.image}</code>
          </p>
          {kind === 'worker' && (
            <p className="text-xs text-muted-foreground">
              Worker mode · {operation.createRequest.restart_policy} restart · startup deadline{' '}
              {operation.createRequest.startup_deadline_s || 'plan default'} · restart cap{' '}
              {operation.createRequest.max_retries || 'plan default'}.
            </p>
          )}

          {(operation.stage === 'create-rejected' || operation.stage === 'deploy-rejected') && (
            <>
              <p role="status">
                This attempt was rejected before acceptance.{' '}
                {operation.appId
                  ? 'Your existing app is kept.'
                  : 'No app was accepted for this attempt.'}{' '}
                Edit and review a new request.
              </p>
              <Button disabled={busy} onClick={() => editRequest(operation)}>
                Edit rejected request
              </Button>
            </>
          )}
          {operation.stage === 'create-pending' && (
            <>
              {(!creationReplayAllowed(operation) || conflicted) && (
                <p role="status">
                  The creation receipt window has expired or the slug conflicts. The outcome is
                  unresolved; inspect your apps before proceeding.
                </p>
              )}
              {slug ? (
                <Button
                  disabled={!permitted}
                  onClick={() => void run(() => resumeExisting(operation))}
                >
                  Resume existing app deployment
                </Button>
              ) : (
                <Button
                  disabled={!permitted || !creationReplayAllowed(operation) || conflicted}
                  onClick={() => void run(() => createOrRecover(operation))}
                >
                  Recover app creation
                </Button>
              )}
            </>
          )}
          {credentialsNeeded && (
            <>
              <p className="text-sm">
                Your app is saved. Re-enter credentials to finish this deployment.
              </p>
              <label className="flex flex-col gap-1.5 text-sm">
                Registry username
                <Input
                  {...fieldProps('registry-username')}
                  autoComplete="off"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </label>
              {fieldError('registry-username')}
              <label className="flex flex-col gap-1.5 text-sm">
                Registry password
                <Input
                  {...fieldProps('registry-password')}
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
              {fieldError('registry-password')}
              <Button
                disabled={!permitted || !username || !password || plan === 'free'}
                onClick={() => void run(() => saveCredentialAndDeploy(operation))}
              >
                Save credentials and deploy
              </Button>
            </>
          )}
          {kind === 'worker' &&
            operation.appId &&
            (operation.stage === 'app-created' || operation.stage === 'credentials') && (
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => void reviewCurrentWorker(operation)}
              >
                Review current worker settings
              </Button>
            )}
          {operation.stage === 'app-created' && (
            <Button
              disabled={!permitted}
              onClick={() => void run(() => submitDeployment(operation))}
            >
              Submit image deployment
            </Button>
          )}
          {unknown && (
            <>
              <p role="status">
                The deployment outcome is unconfirmed. Inspect recent releases before starting
                another attempt; an earlier request may still be running.
              </p>
              <Button variant="outline" disabled={busy} onClick={() => void inspect()}>
                Inspect recent releases
              </Button>
              {inspected && (
                <>
                  <p className="text-xs text-muted-foreground">
                    Recent releases are candidates, not a confirmed match to this request.
                  </p>
                  <ul className="flex flex-col gap-2">
                    {history.map((item) => (
                      <li key={item.id} className="break-all text-sm">
                        <a
                          className="text-brand underline"
                          href={`/dashboard/releases/${encodeURIComponent(item.id)}`}
                        >
                          {item.id}
                        </a>{' '}
                        · <span>{item.status}</span> · {item.image_digest}
                      </li>
                    ))}
                  </ul>
                  <label className="flex gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={confirmAttempt}
                      onChange={(e) => setConfirmAttempt(e.target.checked)}
                    />
                    I inspected the releases. Start a separate attempt, which may duplicate an
                    unconfirmed request.
                  </label>
                  <Button
                    disabled={!permitted || !confirmAttempt}
                    onClick={() => {
                      const next = persist({
                        ...operation,
                        stage: 'app-created',
                        deployKey: crypto.randomUUID(),
                        attemptAt: Date.now(),
                        deploymentId: undefined,
                      });
                      setInspected(false);
                      setConfirmAttempt(false);
                      void run(() => submitDeployment(next));
                    }}
                  >
                    Start new image attempt
                  </Button>
                </>
              )}
            </>
          )}
          {operation.stage === 'accepted' &&
            (kind === 'worker' ? (
              <WorkerReleaseProgress
                slug={operation.createRequest.slug}
                appId={operation.appId!}
                deploymentId={operation.deploymentId!}
                onLive={() => clearImageOperation(operation)}
                onTerminal={() => setObservedTerminal(operation.deploymentId)}
              />
            ) : (
              <DeploymentProgress
                appCreated
                appName={operation.createRequest.slug}
                appSlug={operation.createRequest.slug}
                deploymentId={operation.deploymentId ?? null}
                source={{ kind: 'image', reference: operation.deployRequest.image! }}
                endpoint={
                  operation.createRequest.visibility === 'internal' ? null : operation.endpoint
                }
                onLive={(deployment) => {
                  if (
                    deployment.id === operation.deploymentId &&
                    deployment.app_id === operation.appId
                  )
                    clearImageOperation(operation);
                }}
                onTerminal={(deployment) => {
                  if (
                    deployment.id === operation.deploymentId &&
                    deployment.app_id === operation.appId
                  )
                    setObservedTerminal(deployment.id);
                }}
              />
            ))}
          {operation.stage === 'accepted' && observedTerminal === operation.deploymentId && (
            <>
              <p className="text-xs text-muted-foreground">
                Your app is kept; another image needs a new review.
              </p>
              <Button disabled={busy} onClick={() => editRequest(operation)}>
                Choose another image
              </Button>
            </>
          )}
          <a
            className="w-fit text-sm text-brand underline"
            href={`/dashboard/apps/${encodeURIComponent(operation.createRequest.slug)}?tab=Deployments`}
          >
            Inspect app and releases
          </a>
        </div>
      ) : (
        <>
          {editingApp && (
            <p className="text-sm">
              Continuing with saved app <strong>{fixedApp}</strong>. No new app will be created.
            </p>
          )}
          {/* The fields join this form by id: validation needs a form to
              focus through, and wrapping them would reflow the section. */}
          <form ref={fieldsForm} id={`${fieldsId}-fields`} hidden />

          <div hidden={reviewing} className={reviewing ? 'hidden' : 'flex flex-col gap-6'}>
            {!fixedApp && (
              <SettingsSection id={`${fieldsId}-app-section`} title="App">
                <SettingRow label="App name" htmlFor={`${fieldsId}-app-name`}>
                  <Input
                    {...fieldProps('app-name')}
                    disabled={reviewing || frozen}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={40}
                  />
                  {fieldError('app-name')}
                </SettingRow>
                {!frozen && projectField}
                {kind === 'http' && (
                  <SettingRow
                    label="Who can reach this app?"
                    labelId={`${fieldsId}-visibility-label`}
                  >
                    <SettingChoices
                      labelId={`${fieldsId}-visibility-label`}
                      value={visibility}
                      disabled={reviewing || frozen}
                      onChange={setVisibility}
                      options={appAccessOptions(plan)}
                    />
                  </SettingRow>
                )}
              </SettingsSection>
            )}

            <SettingsSection id={`${fieldsId}-image-section`} title="Image">
              <SettingRow
                label="Image address"
                htmlFor={`${fieldsId}-image`}
                hint={
                  kind === 'worker' ? (
                    <>
                      A Linux/amd64 image with no HTTP listener. It is billed for its lifetime, and
                      a restart can replay in-flight work.
                    </>
                  ) : (
                    <>
                      A Linux/amd64 image that listens on <code>0.0.0.0:$PORT</code>. Its disk is
                      ephemeral.
                    </>
                  )
                }
              >
                <Input
                  {...fieldProps('image')}
                  disabled={reviewing}
                  value={image}
                  onChange={(e) => setImage(e.target.value)}
                  placeholder="ghcr.io/team/api@sha256:…"
                  autoComplete="off"
                  className="font-mono"
                />
                {fieldError('image')}
              </SettingRow>
              <SettingRow
                label="Is the image private?"
                hint={
                  plan === 'free' && kind === 'http'
                    ? 'Free supports public images. Private registry credentials require Hobby or above.'
                    : fixedApp
                      ? registry.isError
                        ? 'Registry metadata unavailable; no saved credential is assumed.'
                        : registry.isPending
                          ? 'Loading this app’s registry metadata…'
                          : `This app’s saved registries: ${registry.data?.credentials.map((item) => item.registry).join(', ') || 'none'}.`
                      : 'For a private image. Sealed by the server, never stored in this browser.'
                }
              >
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={privateRegistry}
                    disabled={reviewing || plan === 'free'}
                    onChange={(e) => setPrivateRegistry(e.target.checked)}
                  />
                  Use a private image
                </label>
                {privateRegistry && (
                  <div className="mt-2 grid gap-3 sm:grid-cols-2">
                    <label className="flex flex-col gap-1.5 text-[13px] text-muted-foreground">
                      Registry username
                      <Input
                        {...fieldProps('registry-username')}
                        autoComplete="off"
                        disabled={reviewing}
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                      />
                      {fieldError('registry-username')}
                    </label>
                    <label className="flex flex-col gap-1.5 text-[13px] text-muted-foreground">
                      Registry password
                      <Input
                        {...fieldProps('registry-password')}
                        type="password"
                        autoComplete="new-password"
                        disabled={reviewing}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                      {fieldError('registry-password')}
                    </label>
                  </div>
                )}
              </SettingRow>
            </SettingsSection>

            <AdvancedSettings
              detailsRef={advanced}
              summary={
                <>
                  {!fixedApp && `${memory} MB memory · `}
                  {kind === 'http'
                    ? port
                      ? `Port ${port}`
                      : 'Uses the image’s port'
                    : {
                        always: 'Restarts whenever it stops',
                        'on-failure': 'Restarts after a failure',
                        'unless-stopped': 'Restarts unless you stop it',
                        no: 'Does not restart',
                      }[reviewedRestartPolicy]}
                </>
              }
            >
              {!fixedApp && (
                <>
                  <SettingRow
                    label="Memory (MB)"
                    htmlFor={`${fieldsId}-memory`}
                    hint={`Up to ${maxMemory} MB on your plan.`}
                  >
                    <Input
                      {...fieldProps('memory')}
                      type="number"
                      min={128}
                      max={maxMemory}
                      step={128}
                      disabled={reviewing}
                      value={memory}
                      onChange={(e) => setMemory(Number(e.target.value))}
                    />
                    {fieldError('memory')}
                  </SettingRow>{' '}
                </>
              )}
              {kind === 'worker' && !fixedApp && (
                <>
                  <SettingRow label="Restart policy" htmlFor={`${fieldsId}-restart`}>
                    <Select
                      id={`${fieldsId}-restart`}
                      className="h-9 rounded-md border border-border bg-background px-2 text-sm"
                      value={restartPolicy}
                      disabled={reviewing}
                      onChange={(event) =>
                        setRestartPolicy(event.target.value as typeof restartPolicy)
                      }
                    >
                      <option value="always">Restart whenever it stops</option>
                      <option value="on-failure">Restart only after a failure</option>
                      <option value="unless-stopped">Restart unless I stop it</option>
                      <option value="no">Do not restart</option>
                    </Select>
                  </SettingRow>
                  <SettingRow
                    label="Startup deadline (seconds)"
                    htmlFor={`${fieldsId}-deadline`}
                    hint="Use 0 for the plan default. Startup must complete within 30 seconds on paid plans."
                  >
                    <Input
                      {...fieldProps('deadline')}
                      type="number"
                      min={0}
                      value={startupDeadline}
                      disabled={reviewing}
                      onChange={(event) => setStartupDeadline(Number(event.target.value))}
                    />
                    {fieldError('deadline')}
                  </SettingRow>
                  <SettingRow
                    label="Max restart retries"
                    htmlFor={`${fieldsId}-retries`}
                    hint="Zero uses the plan default: Hobby 5, Pro 10, Scale 20."
                  >
                    <Input
                      {...fieldProps('retries')}
                      type="number"
                      min={0}
                      value={maxRetries}
                      disabled={reviewing}
                      onChange={(event) => setMaxRetries(Number(event.target.value))}
                    />
                    {fieldError('retries')}
                  </SettingRow>
                </>
              )}

              {kind === 'http' && (
                <>
                  <SettingRow
                    label="Port override"
                    htmlFor={`${fieldsId}-port`}
                    hint="Omit it to use the image's default."
                  >
                    <Input
                      {...fieldProps('port')}
                      disabled={reviewing}
                      value={port}
                      onChange={(e) => setPort(e.target.value)}
                      inputMode="numeric"
                    />
                    {fieldError('port')}
                  </SettingRow>
                  <SettingRow
                    label="Health path override"
                    htmlFor={`${fieldsId}-health`}
                    hint="Readiness configuration, not proof that the app is healthy."
                  >
                    <Input
                      {...fieldProps('health')}
                      disabled={reviewing}
                      value={health}
                      onChange={(e) => setHealth(e.target.value)}
                    />
                    {fieldError('health')}
                  </SettingRow>
                </>
              )}
              <SettingRow
                label="Image fallback"
                hint={
                  plan === 'free'
                    ? 'Free self-contained images need this explicit full-rootfs fallback opt-in. It does not make every image compatible.'
                    : undefined
                }
              >
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    disabled={reviewing}
                    checked={allowAuto}
                    onChange={(e) => setAllowAuto(e.target.checked)}
                  />
                  Allow self-contained image fallback
                </label>
              </SettingRow>
            </AdvancedSettings>
          </div>

          {reviewing ? (
            <div
              ref={reviewPanel}
              role="region"
              aria-label="Review deployment"
              tabIndex={-1}
              className="flex flex-col gap-4 surface rounded-[1.25rem] bg-card p-4 focus-visible:outline-2 focus-visible:outline-brand"
            >
              <p className="text-sm leading-relaxed">
                {fixedApp
                  ? 'Deploy this image to your existing app.'
                  : 'Create the app, then deploy this image.'}
              </p>
              <NewAppReviewGrid
                rows={[
                  { key: 'name', label: 'App name', value: fixedApp || name, mono: true },
                  { key: 'image', label: 'Container image', value: image.trim(), mono: true },
                  ...(!fixedApp
                    ? [
                        { key: 'workspace', label: 'Workspace', value: workspace.label },
                        ...(project
                          ? [{ key: 'project', label: 'Project', value: project.slug }]
                          : []),
                        { key: 'memory', label: 'Memory', value: `${memory} MB` },
                      ]
                    : []),
                  ...(kind === 'worker'
                    ? [
                        {
                          key: 'access',
                          label: 'Access',
                          value: 'Internal only. No public endpoint.',
                        },
                        {
                          key: 'restart',
                          label: 'Restart behavior',
                          value: {
                            always: 'Restart whenever it stops',
                            'on-failure': 'Restart only after a failure',
                            'unless-stopped': 'Restart unless I stop it',
                            no: 'Do not restart',
                          }[reviewedRestartPolicy],
                        },
                        {
                          key: 'deadline',
                          label: 'Startup deadline',
                          value: reviewedStartupDeadline
                            ? `${reviewedStartupDeadline} seconds`
                            : 'Plan default',
                        },
                        {
                          key: 'retries',
                          label: 'Restart retry limit',
                          value: reviewedMaxRetries ? `${reviewedMaxRetries}` : 'Plan default',
                        },
                      ]
                    : [
                        ...(!fixedApp
                          ? [
                              {
                                key: 'access',
                                label: 'Access',
                                value:
                                  visibility === 'internal'
                                    ? 'Internal only. No public endpoint.'
                                    : publicAccessSummary(plan),
                              },
                            ]
                          : []),
                        { key: 'port', label: 'Port', value: port || 'From the image' },
                        {
                          key: 'health',
                          label: 'Health check path',
                          value: health || 'From the image',
                        },
                      ]),
                  {
                    key: 'fallback',
                    label: 'Image compatibility',
                    value: allowAuto ? 'Self-contained fallback allowed' : 'Image defaults',
                  },
                  {
                    key: 'credentials',
                    label: 'Image access',
                    value: privateRegistry
                      ? 'Save the supplied registry credentials before deploying.'
                      : fixedApp
                        ? 'Use a public image or this app’s saved matching credentials.'
                        : 'Public image. No registry credentials will be saved.',
                  },
                ]}
              />
              <div className="flex flex-wrap justify-end gap-3">
                <Button variant="outline" disabled={busy} onClick={() => setReviewing(false)}>
                  Edit configuration
                </Button>
                <Button
                  variant="cta"
                  disabled={
                    !permitted ||
                    !privateCreateAllowed ||
                    (kind === 'worker' && Boolean(slug) && !editingApp && !existingWorker.data)
                  }
                  onClick={() => void run(start)}
                >
                  {fixedApp
                    ? 'Deploy reviewed image'
                    : kind === 'worker'
                      ? 'Create worker and deploy image'
                      : 'Create app and deploy image'}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex justify-end">
              <Button
                variant="cta"
                disabled={
                  !permitted ||
                  (kind === 'worker' && Boolean(slug) && !editingApp && !existingWorker.data)
                }
                onClick={() => {
                  // An advanced field may be the culprit; open its disclosure
                  // so focus can land on it.
                  if (
                    (fieldErrors.memory ||
                      fieldErrors.port ||
                      fieldErrors.health ||
                      fieldErrors.deadline ||
                      fieldErrors.retries) &&
                    advanced.current
                  )
                    advanced.current.open = true;
                  if (
                    fieldsForm.current &&
                    !fieldValidation.validate(fieldErrors, fieldsForm.current)
                  ) {
                    setError(null);
                    return;
                  }
                  try {
                    imageRequest(
                      image,
                      kind === 'worker' ? '' : port,
                      kind === 'worker' ? '' : health,
                      allowAuto
                    );
                    if (!fixedApp && appNameError(name)) throw new Error(appNameError(name)!);
                    if (privateRegistry && (!username || !password))
                      throw new Error('Enter registry credentials before review.');
                    if (!Number.isInteger(memory) || memory < 128 || memory > maxMemory)
                      throw new Error('Select memory within your plan limit.');
                    if (!privateCreateAllowed)
                      throw new Error('Private app availability must be confirmed before review.');
                    if (kind === 'worker' && !fixedApp)
                      workerCreateRequest({
                        slug: name,
                        memory,
                        maxMemory,
                        plan,
                        restartPolicy,
                        startupDeadline,
                        maxRetries,
                      });
                    setError(null);
                    setReviewing(true);
                  } catch (error) {
                    setError(errorMessage(error));
                  }
                }}
              >
                {kind === 'worker' ? 'Review worker deployment' : 'Review image deployment'}
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
