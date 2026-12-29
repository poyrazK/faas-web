import { useState, type ComponentProps, type ReactNode } from 'react';
import type { NewAppSearch } from './new-app-source';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { FUNCTION_STARTERS } from '@/lib/function-starters';
import userEvent from '@testing-library/user-event';
import { NewAppWizard } from './new-app-wizard';
import { ApiError } from '@/lib/api/errors';
import type { ProjectPlan } from '@/lib/api/queries';

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  workspace: { org: null as string | null, label: 'Personal', ready: true },
  addWorkflow: vi.fn(),
  bindRepo: vi.fn(),
  deployFromRef: vi.fn(),
  deployFunction: vi.fn(),
  deployStarter: vi.fn(),
  templates: [] as {
    name: string;
    category: string;
    description: string;
    deploy?: { type: 'app' | 'function'; runtime?: string; handler?: string };
  }[],
  updateApp: vi.fn(),
  toast: vi.fn(),
  issueCSRF: vi.fn(),
  readPrivate: vi.fn(),
  deploymentStatus: 'building',
  appVisibility: 'public' as 'public' | 'internal',
  deploymentApp: 'app-1',
  retry: vi.fn(),
  confirm: vi.fn(),
  scan: vi.fn(),
  capabilityState: 'available',
  apps: [] as { id: string; slug: string; url?: string }[],
  account: {
    id: 'account-1',
    plan: 'hobby' as 'free' | 'hobby' | 'pro' | 'scale',
    app_count: 0,
    github_install_id: '42',
    email_verified: true,
    limits: { ram_mb: 512, deployed_apps: 10 },
  },
}));

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  // newAppPath writes the URL a GitHub connection returns to with the real one.
  defaultStringifySearch: (await importOriginal<typeof import('@tanstack/react-router')>())
    .defaultStringifySearch,
  Link: ({ children }: { children: ReactNode }) => <a>{children}</a>,
  useNavigate: () => mocks.navigate,
}));
vi.mock('@/lib/api/projects', () => ({
  useProjects: () => ({ data: [], isPending: false }),
}));
vi.mock('@/lib/use-unsaved-guard', () => ({ useUnsavedGuard: vi.fn() }));
vi.mock('./image-deploy-form', () => ({
  ImageDeployForm: ({ kind }: { kind?: string }) => (
    <div>{kind === 'worker' ? 'OCI worker setup' : 'HTTP image setup'}</div>
  ),
}));
vi.mock('./project-import', () => ({ ProjectImport: () => null }));
// jsdom has no CompressionStream; the archive is checked uncompressed.
vi.mock('@/lib/tar', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/tar')>()),
  gzip: async (bytes: Uint8Array<ArrayBuffer>) => new Blob([bytes]),
}));
vi.mock('@/lib/api/logs', () => ({
  useLogStream: () => ({ lines: [], status: 'streaming', reason: null }),
}));
vi.mock('@/components/dashboard/repo-picker', async () => {
  const { useEffect } = await import('react');
  return {
    // The real picker forwards id/name/form/ARIA to its control; so does this,
    // so label association is asserted through the wizard's own <label>. Its
    // installation lists every repository except team/hidden.
    RepoPicker: ({
      onChange,
      onAvailabilityChange,
      className: _className,
      variant: _variant,
      labelledBy: _labelledBy,
      unlistedNote: _unlistedNote,
      ...control
    }: {
      value: string;
      onChange: (value: string) => void;
      onAvailabilityChange?: (available: boolean) => void;
      className?: string;
      variant?: string;
      labelledBy?: string;
      unlistedNote?: string;
    }) => {
      useEffect(() => {
        onAvailabilityChange?.(control.value !== 'team/hidden');
      }, [control.value, onAvailabilityChange]);
      return <input {...control} onChange={(event) => onChange(event.target.value)} />;
    },
  };
});
vi.mock('@/components/ui/toast', () => ({
  useToast: () => ({ toast: mocks.toast }),
}));
vi.mock('@/components/ui/confirm', () => ({ useConfirm: () => mocks.confirm }));
vi.mock('@/lib/api/workspace-apps', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/workspace-apps')>()),
  useWorkspaceTarget: () => mocks.workspace,
}));
vi.mock('@/lib/store', () => ({
  useData: () => ({ addWorkflow: mocks.addWorkflow }),
}));
vi.mock('@/lib/auth', () => ({
  useAuth: () => ({ loading: false, account: mocks.account }),
}));
vi.mock('@/lib/api/capabilities', () => ({
  useCapability: () => ({
    accountId: mocks.account.id,
    state: mocks.capabilityState,
    refresh: vi.fn(),
  }),
}));
vi.mock('@/lib/api/bindings', () => ({ readPrivateAppCreateContext: mocks.readPrivate }));
vi.mock('@/lib/api/queries', () => ({
  useApp: () => ({
    data: {
      id: 'app-1',
      slug: 'demo-app',
      visibility: mocks.appVisibility,
      url: 'https://demo-app.example',
      runtime: 'node22',
      ram_mb: 128,
    },
    isPending: false,
    isError: false,
  }),
  useApps: () => ({ data: mocks.apps }),
  useRetryDeployment: () => ({ mutateAsync: mocks.retry, isPending: false }),
  useCancelDeployment: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeployment: (id: string) => ({
    data: {
      id,
      app_id: mocks.deploymentApp,
      image_digest: '',
      kind: 'tarball',
      created_at: '2026-09-12T00:00:00Z',
      status: mocks.deploymentStatus,
    },
    isError: false,
  }),
  useBindRepoFor: () => ({ mutateAsync: mocks.bindRepo }),
  useDeployFromRefFor: () => ({ mutateAsync: mocks.deployFromRef }),
  useDeployFunctionSourceFor: () => ({ mutateAsync: mocks.deployFunction }),
  useDeployStarterFor: () => ({ mutateAsync: mocks.deployStarter }),
  useInvokeApp: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateAppFor: () => ({ mutateAsync: mocks.updateApp }),
  useSourceRefScan: (input: unknown) => mocks.scan(input),
  // The wizard reads the starter catalog to prefill from a `?template=` name.
  useTemplates: () => ({ data: mocks.templates, isPending: false, error: null }),
}));
vi.mock('@/lib/api/client', () => ({ issueCSRF: mocks.issueCSRF }));

/** Choosing a repository prefills the name; replace it with an explicit one. */
async function nameApp(user: ReturnType<typeof userEvent.setup>, value: string) {
  const field = await screen.findByLabelText('App name');
  await user.clear(field);
  await user.type(field, value);
}

async function submitGitApp(
  onDeploymentAccepted = vi.fn(),
  props: Partial<ComponentProps<typeof NewAppWizard>> = {}
) {
  const user = userEvent.setup();
  const view = render(
    <NewAppWizard onboarding onDeploymentAccepted={onDeploymentAccepted} {...props} />
  );
  await user.type(screen.getByLabelText('Repository'), 'gregale/demo');
  await user.click(screen.getByRole('button', { name: /continue/i }));
  await nameApp(user, 'demo-app');
  await user.click(screen.getByRole('button', { name: /review/i }));
  await user.click(await screen.findByRole('button', { name: /deploy app/i }));
  return { onDeploymentAccepted, ...view };
}

beforeEach(() => {
  mocks.workspace = { org: null, label: 'Personal', ready: true };
  vi.clearAllMocks();
  mocks.account.id = 'account-1';
  mocks.account.plan = 'hobby';
  mocks.account.app_count = 0;
  mocks.account.email_verified = true;
  mocks.account.github_install_id = '42';
  mocks.account.limits = { ram_mb: 512, deployed_apps: 10 };
  mocks.deploymentStatus = 'building';
  mocks.appVisibility = 'public';
  mocks.deploymentApp = 'app-1';
  mocks.confirm.mockResolvedValue(true);
  mocks.retry.mockResolvedValue({ id: 'b'.repeat(32), app_id: 'app-1' });
  mocks.addWorkflow.mockResolvedValue({ id: 'demo-app', url: 'https://demo-app.example' });
  mocks.bindRepo.mockResolvedValue({ binding_id: 'bind-1' });
  mocks.deployFromRef.mockResolvedValue({ id: 'deployment-1' });
  mocks.updateApp.mockResolvedValue({});
  mocks.issueCSRF.mockResolvedValue('wizard-proof');
  mocks.readPrivate.mockResolvedValue(undefined);
  mocks.scan.mockReturnValue({ plan: undefined, error: null, scanning: false });
  mocks.capabilityState = 'available';
  mocks.apps = [{ id: 'app-0', slug: 'existing-app' }];
  mocks.templates = [];
});

afterEach(() => vi.restoreAllMocks());

describe('NewAppWizard source picker', () => {
  it('leads with Git and lists the other ways to start, each named by its title', () => {
    render(<NewAppWizard />);
    const others = screen.getByRole('group', { name: 'Other ways to start' });
    within(others)
      .getAllByRole('button')
      .forEach((card, index) =>
        expect(card).toHaveAccessibleName(
          ['Function', 'Template', 'Empty app', 'Container image', 'Long-lived worker', 'Import'][
            index
          ]
        )
      );
    const importCard = within(others).getByRole('button', { name: 'Import' });
    expect(importCard).toHaveAccessibleDescription(
      'Upload a repository archive. Preview and create its apps together.'
    );
    expect(screen.getByRole('button', { name: 'Git repository' })).toHaveAccessibleDescription(
      'Choose a GitHub repository and branch. Gregale builds and deploys your code.'
    );
  });

  it('gathers what you chose into the review', async () => {
    const user = userEvent.setup();
    render(<NewAppWizard />);
    await user.click(screen.getByRole('button', { name: 'Git repository' }));
    await user.type(await screen.findByLabelText('Repository'), 'gregale/demo');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await screen.findByLabelText('App name');
    await user.click(screen.getByRole('button', { name: 'Review' }));
    await screen.findByRole('button', { name: 'Deploy app' });
    expect(screen.getByText('Repository').nextElementSibling).toHaveTextContent(
      'gregale/demo@main'
    );
    // Hobby's default size, the same one the API gives an app without ram_mb.
    expect(screen.getByText('Memory').nextElementSibling).toHaveTextContent('512 MB');
  });

  it('starts a Free app at the 256 MB its plan includes', async () => {
    mocks.account.plan = 'free';
    mocks.account.limits = { ram_mb: 256, deployed_apps: 1 };
    const user = userEvent.setup();
    render(<NewAppWizard />);
    await user.click(screen.getByRole('button', { name: 'Git repository' }));
    await user.type(await screen.findByLabelText('Repository'), 'gregale/demo');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await screen.findByLabelText('App name');
    await user.click(screen.getByRole('button', { name: 'Review' }));
    await screen.findByRole('button', { name: 'Deploy app' });
    expect(screen.getByText('Memory').nextElementSibling).toHaveTextContent('256 MB');
  });

  it('moves to the chosen source’s own station, and back to the sources', async () => {
    const user = userEvent.setup();
    render(<NewAppWizard />);
    await user.click(screen.getByRole('button', { name: 'Template' }));
    expect(await screen.findByText(/Choose starter code for your app/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Git repository' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Back to Sources' }));
    expect(await screen.findByRole('button', { name: 'Template' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });

  it('opens a container image inside the wizard, not on another page', async () => {
    const user = userEvent.setup();
    render(<NewAppWizard />);
    await user.click(screen.getByRole('button', { name: 'Container image' }));
    expect(await screen.findByText('HTTP image setup')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Container image' })).toBeInTheDocument();
  });

  it('goes straight to Configure for an empty app', async () => {
    const user = userEvent.setup();
    render(<NewAppWizard />);
    await user.click(screen.getByRole('button', { name: 'Empty app' }));
    expect(await screen.findByLabelText('App name')).toBeInTheDocument();
  });

  it('preselects Git when GitHub is connected', async () => {
    const user = userEvent.setup();
    render(<NewAppWizard />);
    expect(screen.getByRole('button', { name: 'Git repository' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    // Git's fields are on its own station: its card goes there.
    await user.click(screen.getByRole('button', { name: 'Git repository' }));
    expect(await screen.findByLabelText('Repository')).toBeInTheDocument();
  });

  it('leaves the choice open without a GitHub connection', () => {
    mocks.account.github_install_id = '';
    render(<NewAppWizard />);
    expect(screen.getAllByRole('button', { pressed: false })).toHaveLength(7);
    expect(screen.queryByRole('button', { pressed: true })).not.toBeInTheDocument();
  });

  it('keeps the container images and isolated runs disclosure', async () => {
    render(<NewAppWizard />);
    const toggle = screen.getByRole('button', { name: 'Container images and isolated runs' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('heading', { name: 'Isolated runs' })).toBeInTheDocument();
  });
});

function scanPlan(workloads: Partial<ProjectPlan['workloads'][number]>[]): ProjectPlan {
  return {
    project_slug: 'demo',
    scan_source: workloads.length > 1 ? 'compose' : 'single',
    tier: 'hobby',
    workloads: workloads.map((w, i) => ({
      name: `svc-${i}`,
      root_dir: '',
      command: [],
      ports: [8080],
      ...w,
    })),
    managed: [],
    crons: [],
    observed_apps: 0,
    observed_crons: 0,
    limit_apps: 10,
    limit_crons: 10,
    can_apply: true,
    plan_token: 'token',
  };
}

describe('NewAppWizard repository prefill', () => {
  it('names the app after the chosen repository, slug-safe', async () => {
    const user = userEvent.setup();
    render(<NewAppWizard onboarding />);
    await user.type(screen.getByLabelText('Repository'), 'gregale/My_Demo.API');
    await user.click(screen.getByRole('button', { name: /continue/i }));
    expect(await screen.findByLabelText('App name')).toHaveValue('my-demo-api');
  });

  it('keeps a name the user typed when the repository changes', async () => {
    const user = userEvent.setup();
    render(<NewAppWizard onboarding />);
    await user.type(screen.getByLabelText('Repository'), 'gregale/first');
    await user.click(screen.getByRole('button', { name: /continue/i }));
    await nameApp(user, 'my-own-name');
    await user.click(screen.getByRole('button', { name: 'Back to Setup' }));
    const repository = await screen.findByLabelText('Repository');
    await user.clear(repository);
    await user.type(repository, 'gregale/second');
    await user.click(screen.getByRole('button', { name: /continue/i }));
    expect(await screen.findByLabelText('App name')).toHaveValue('my-own-name');
  });

  it('flags a prefilled name the account already uses before Deploy', async () => {
    mocks.apps = [{ id: 'app-0', slug: 'webhook-router' }];
    const user = userEvent.setup();
    render(<NewAppWizard onboarding />);
    await user.type(screen.getByLabelText('Repository'), 'acme/webhook-router');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    const name = await screen.findByLabelText('App name');
    expect(name).toHaveValue('webhook-router');
    await user.click(screen.getByRole('button', { name: 'Review' }));
    expect(name).toHaveFocus();
    expect(name).toHaveAccessibleDescription(
      'You already have an app named webhook-router. Choose another name.'
    );
    expect(screen.queryByRole('button', { name: 'Deploy app' })).not.toBeInTheDocument();
  });

  it('scans the chosen repository at its ref and prefills what one service reports', async () => {
    mocks.scan.mockImplementation((input: { enabled: boolean }) => ({
      plan: input.enabled ? scanPlan([{ dockerfile: 'Dockerfile' }]) : undefined,
      error: null,
      scanning: false,
    }));
    const user = userEvent.setup();
    render(<NewAppWizard onboarding />);
    await user.type(screen.getByLabelText('Repository'), 'gregale/demo');
    expect(mocks.scan).toHaveBeenLastCalledWith({
      repo: 'gregale/demo',
      ref: 'main',
      installId: 42,
      projectSlug: 'demo',
      enabled: true,
    });
    expect(screen.getByText(/One service detected \(Single service\)/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /continue/i }));
    const type = await screen.findByRole('radio', { name: 'Web app or API' });
    expect(type).toBeChecked();
    expect(screen.getByText(/Detected from Single service/)).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Function handler' }));
    expect(type).not.toBeChecked();
    expect(screen.queryByText(/Detected from Single service/)).not.toBeInTheDocument();
  });

  it('suggests Import for a multi-service repository and carries the slug and ref over', async () => {
    mocks.scan.mockImplementation((input: { enabled: boolean }) => ({
      plan: input.enabled
        ? scanPlan([{ name: 'api' }, { name: 'worker' }, { name: 'web' }])
        : undefined,
      error: null,
      scanning: false,
    }));
    const onSearchChange = vi.fn();
    const user = userEvent.setup();
    render(<NewAppWizard search={{ source: 'git' }} onSearchChange={onSearchChange} />);
    await user.type(screen.getByLabelText('Repository'), 'gregale/shop');
    await user.clear(screen.getByLabelText('Branch, tag or commit'));
    await user.type(screen.getByLabelText('Branch, tag or commit'), 'develop');
    expect(
      screen.getByText(
        'This repository has 3 services. Import it as a project to create them together.'
      )
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Import as a project' }));
    expect(onSearchChange).toHaveBeenLastCalledWith({
      source: 'import',
      slug: 'shop',
      branch: 'develop',
    });
  });

  it('degrades quietly when the scan fails, without blocking Continue', async () => {
    mocks.scan.mockImplementation((input: { enabled: boolean }) => ({
      plan: undefined,
      error: input.enabled
        ? new ApiError({ status: 413, code: 'source_too_large', title: 'Too large' })
        : null,
      scanning: false,
    }));
    const user = userEvent.setup();
    render(<NewAppWizard onboarding />);
    await user.type(screen.getByLabelText('Repository'), 'gregale/demo');
    const note = screen.getByText(/too large to scan here/);
    expect(note).not.toHaveAttribute('role', 'alert');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /continue/i }));
    // No scan answer must not make a repository a Node function: the build
    // would look for a handler file the repository may not have.
    expect(await screen.findByRole('radio', { name: 'Web app or API' })).toBeChecked();
    expect(screen.queryByLabelText('Runtime version')).not.toBeInTheDocument();
    expect(mocks.toast).not.toHaveBeenCalled();
  });
});

describe('NewAppWizard validation', () => {
  // On Git's own page without GitHub, the way on is the connect notice; a
  // Continue there could only fail on a control that is no longer on screen.
  // Every account reads public repositories (public_source_deploys), so the
  // repository field shows without a connection; connecting is for private ones.
  it('takes a repository without a GitHub connection and offers to connect', async () => {
    mocks.account.github_install_id = '';
    const user = userEvent.setup();
    render(<NewAppWizard />);
    await user.click(screen.getByRole('button', { name: 'Git repository' }));
    expect(await screen.findByText('Deploying a private repository?')).toBeInTheDocument();
    expect(screen.getByLabelText('Repository')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continue' })).toBeInTheDocument();
  });

  it('turns a pasted github.com link into owner/name', async () => {
    mocks.account.github_install_id = '';
    const user = userEvent.setup();
    render(<NewAppWizard onboarding />);
    await user.click(screen.getByLabelText('Repository'));
    await user.paste('https://github.com/gregale-dev/node-api-worker.git');
    expect(screen.getByLabelText('Repository')).toHaveValue('gregale-dev/node-api-worker');
  });

  it('offers Continue on the template page only once a template is picked', async () => {
    const user = userEvent.setup();
    render(<NewAppWizard />);
    await user.click(screen.getByRole('button', { name: 'Template' }));
    await screen.findByText(/Choose starter code for your app/);
    expect(screen.queryByRole('button', { name: 'Continue' })).not.toBeInTheDocument();
  });

  it('shows an inline error on the repository and focuses it', async () => {
    const user = userEvent.setup();
    render(<NewAppWizard onboarding />);
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    const repository = screen.getByLabelText('Repository');
    expect(repository).toHaveFocus();
    expect(repository).toHaveAttribute('aria-invalid', 'true');
    expect(repository).toHaveAccessibleDescription('Choose a repository to deploy.');
    await user.type(repository, 'not a repo');
    expect(repository).toHaveAccessibleDescription('Use owner/name, like acme/api.');
    expect(screen.queryByLabelText('App name')).not.toBeInTheDocument();
  });

  it('focuses an invalid ref once the repository is fine', async () => {
    const user = userEvent.setup();
    render(<NewAppWizard onboarding />);
    await user.type(screen.getByLabelText('Repository'), 'gregale/demo');
    const ref = screen.getByLabelText('Branch, tag or commit');
    await user.clear(ref);
    await user.type(ref, 'bad..ref');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect(ref).toHaveFocus();
    expect(ref).toHaveAccessibleDescription(/Use a valid branch, tag, or commit SHA/);
  });

  it('labels every Git and Configure field by its visible label', async () => {
    const user = userEvent.setup();
    render(<NewAppWizard onboarding />);
    expect(screen.getByLabelText('Repository')).toHaveAttribute('name', 'repository');
    expect(screen.getByLabelText('Branch, tag or commit')).toHaveValue('main');
    await user.type(screen.getByLabelText('Repository'), 'gregale/demo');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByLabelText('App name')).toHaveValue('demo');
    expect(screen.getByRole('radio', { name: 'Web app or API' })).toBeChecked();
    await user.click(screen.getByRole('radio', { name: 'Function handler' }));
    expect(screen.getByLabelText('Runtime version')).toHaveValue('node22');
    expect(screen.getByRole('radio', { name: 'Internal only' })).toHaveAccessibleDescription(
      /No public URL/
    );
  });

  it('opens Deploy, with the choices kept, once the email is verified', async () => {
    mocks.account.email_verified = false;
    const user = userEvent.setup();
    const view = render(<NewAppWizard onboarding />);
    await user.type(screen.getByLabelText('Repository'), 'gregale/demo');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await user.click(await screen.findByRole('button', { name: 'Review' }));
    const deploy = await screen.findByRole('button', { name: 'Deploy app' });
    expect(deploy).toBeDisabled();
    expect(deploy).toHaveAccessibleDescription(/Verify your email to deploy/);

    mocks.account.email_verified = true;
    view.rerender(<NewAppWizard onboarding />);
    await user.click(screen.getByRole('button', { name: 'Deploy app' }));
    await waitFor(() =>
      expect(mocks.addWorkflow).toHaveBeenCalledWith(expect.objectContaining({ name: 'demo' }))
    );
  });

  it('says why Deploy is unavailable on review', async () => {
    mocks.capabilityState = 'unavailable';
    const user = userEvent.setup();
    render(<NewAppWizard onboarding />);
    await user.type(screen.getByLabelText('Repository'), 'gregale/demo');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await user.click(await screen.findByRole('radio', { name: 'Internal only' }));
    await user.click(screen.getByRole('button', { name: 'Review' }));
    const deploy = await screen.findByRole('button', { name: 'Deploy app' });
    expect(deploy).toBeDisabled();
    expect(deploy).toHaveAccessibleDescription(/Internal-only apps are not confirmed/);
  });
});

describe('NewAppWizard review', () => {
  async function reviewGit(user: ReturnType<typeof userEvent.setup>) {
    render(<NewAppWizard onboarding />);
    await user.type(screen.getByLabelText('Repository'), 'gregale/demo');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await nameApp(user, 'orders-api');
  }

  it('shows the public URL the app will get, under the zone its siblings use', async () => {
    mocks.apps = [
      { id: 'a', slug: 'private-thing' },
      { id: 'b', slug: 'storefront', url: 'https://storefront.gregale.app' },
    ];
    const user = userEvent.setup();
    await reviewGit(user);
    await user.click(screen.getByRole('button', { name: 'Review' }));
    await screen.findByRole('button', { name: 'Deploy app' });
    expect(screen.getByText('Public URL').nextElementSibling).toHaveTextContent(
      'https://orders-api.gregale.app'
    );
    expect(screen.queryByText('Assigned on create')).not.toBeInTheDocument();
  });

  it('falls back to the documented platform zone for a first app', async () => {
    mocks.apps = [];
    const user = userEvent.setup();
    await reviewGit(user);
    await user.click(screen.getByRole('button', { name: 'Review' }));
    await screen.findByRole('button', { name: 'Deploy app' });
    expect(screen.getByText('Public URL').nextElementSibling).toHaveTextContent(
      'https://orders-api.gregale.dev'
    );
  });

  it('says an internal app has no public URL', async () => {
    mocks.apps = [{ id: 'b', slug: 'storefront', url: 'https://storefront.gregale.app' }];
    const user = userEvent.setup();
    await reviewGit(user);
    await user.click(screen.getByRole('radio', { name: 'Internal only' }));
    await user.click(screen.getByRole('button', { name: 'Review' }));
    await screen.findByRole('button', { name: 'Deploy app' });
    expect(screen.getByText('Public URL').nextElementSibling).toHaveTextContent(
      'None (internal service only)'
    );
    expect(screen.queryByText(/gregale\.app/)).not.toBeInTheDocument();
  });
});

describe('NewAppWizard Git submission', () => {
  it('omits the function runtime when a Git source is configured as an App', async () => {
    const user = userEvent.setup();
    render(<NewAppWizard onboarding />);
    await user.type(screen.getByLabelText('Repository'), 'poyrazK/imgpipe');
    await user.click(screen.getByRole('button', { name: /continue/i }));
    await nameApp(user, 'imgpipe-gateway');
    await user.click(screen.getByRole('radio', { name: 'Function handler' }));
    await user.selectOptions(screen.getByLabelText('Language'), 'go');
    await user.click(
      within(screen.getByRole('group', { name: 'Advanced settings' })).getByText(
        'Advanced settings'
      )
    );
    await user.selectOptions(screen.getByLabelText('Runtime version'), 'go124');
    await user.click(screen.getByRole('radio', { name: 'Web app or API' }));
    expect(screen.queryByLabelText('Runtime version')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /review/i }));
    expect(screen.queryByText('go124')).not.toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: /deploy app/i }));
    await waitFor(() => expect(mocks.addWorkflow).toHaveBeenCalledOnce());
    const input = mocks.addWorkflow.mock.calls[0][0];
    expect(input).toMatchObject({ name: 'imgpipe-gateway', type: 'app' });
    expect(input).not.toHaveProperty('runtime');
    await waitFor(() => expect(mocks.deployFromRef).toHaveBeenCalledOnce());
  });

  it('retains the selected function runtime when switching back from App', async () => {
    const user = userEvent.setup();
    render(<NewAppWizard onboarding />);
    await user.type(screen.getByLabelText('Repository'), 'team/function');
    await user.click(screen.getByRole('button', { name: /continue/i }));
    await nameApp(user, 'go-function');
    await user.click(screen.getByRole('radio', { name: 'Function handler' }));
    await user.selectOptions(screen.getByLabelText('Language'), 'go');
    await user.click(
      within(screen.getByRole('group', { name: 'Advanced settings' })).getByText(
        'Advanced settings'
      )
    );
    await user.selectOptions(screen.getByLabelText('Runtime version'), 'go124');
    await user.click(screen.getByRole('radio', { name: 'Web app or API' }));
    await user.click(screen.getByRole('radio', { name: 'Function handler' }));
    expect(screen.getByLabelText('Runtime version')).toHaveValue('go124');
    await user.click(screen.getByRole('button', { name: /review/i }));
    await user.click(await screen.findByRole('button', { name: /deploy app/i }));
    await waitFor(() =>
      expect(mocks.addWorkflow).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'function', runtime: 'go124' })
      )
    );
  });

  it('keeps a restored internal deployment endpoint non-clickable after it becomes live', () => {
    mocks.appVisibility = 'internal';
    mocks.deploymentStatus = 'live';
    render(
      <NewAppWizard
        search={{
          recovery: { app: 'demo-app', repo: 'team/api', ref: 'main', deployment: 'a'.repeat(32) },
        }}
      />
    );
    expect(screen.queryByRole('link', { name: 'Open app' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Copy app endpoint' })).not.toBeInTheDocument();
  });
  it('reviews internal-only creation and rechecks private-app capability before POST', async () => {
    const user = userEvent.setup();
    render(<NewAppWizard onboarding />);
    await user.type(screen.getByLabelText('Repository'), 'gregale/demo');
    await user.click(screen.getByRole('button', { name: /continue/i }));
    await nameApp(user, 'demo-app');
    await user.click(screen.getByRole('radio', { name: 'Internal only' }));
    await user.click(screen.getByRole('button', { name: 'Review' }));
    const deploy = await screen.findByRole('button', { name: 'Deploy app' });
    expect(screen.getByText('Public URL').nextElementSibling).toHaveTextContent(
      'None (internal service only)'
    );
    expect(screen.getByText(/Internal apps get no public URL/)).toBeInTheDocument();
    await user.click(deploy);
    await waitFor(() => expect(mocks.readPrivate).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(mocks.addWorkflow).toHaveBeenCalledWith(
        expect.objectContaining({ visibility: 'internal' })
      )
    );
    expect(screen.queryByRole('link', { name: 'Open app' })).not.toBeInTheDocument();
  });
  it('does not create an internal app after account context changes during capability recheck', async () => {
    let release!: () => void;
    mocks.readPrivate.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          release = resolve;
        })
    );
    const user = userEvent.setup();
    const view = render(<NewAppWizard onboarding />);
    await user.type(screen.getByLabelText('Repository'), 'gregale/demo');
    await user.click(screen.getByRole('button', { name: /continue/i }));
    await nameApp(user, 'demo-app');
    await user.click(screen.getByRole('radio', { name: 'Internal only' }));
    await user.click(screen.getByRole('button', { name: 'Review' }));
    await user.click(await screen.findByRole('button', { name: 'Deploy app' }));
    await waitFor(() => expect(mocks.readPrivate).toHaveBeenCalledTimes(1));
    mocks.account.id = 'account-2';
    view.rerender(<NewAppWizard onboarding />);
    release();
    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(
        expect.objectContaining({ description: expect.stringMatching(/Creation choices changed/i) })
      )
    );
    expect(mocks.addWorkflow).not.toHaveBeenCalled();
  });
  it('offers container setup without a GitHub installation', async () => {
    mocks.account.github_install_id = '';
    render(<NewAppWizard />);
    const container = screen.getByRole('button', { name: 'Container image' });
    expect(container).toHaveAccessibleDescription(
      'Deploy a container image that serves a website or API.'
    );
    await userEvent.click(container);
    expect(await screen.findByText('HTTP image setup')).toBeInTheDocument();
    expect(screen.queryByText('Connect GitHub first')).not.toBeInTheDocument();
  });
  it('offers a direct worker source without HTTP setup', async () => {
    render(<NewAppWizard search={{ source: 'worker' }} />);
    expect(await screen.findByText('OCI worker setup')).toBeInTheDocument();
    expect(screen.queryByText('HTTP image setup')).not.toBeInTheDocument();
  });
  it.each(['submitting', 'unknown'] as const)(
    'restores %s without automatically resending a deployment',
    (phase) => {
      mocks.deploymentStatus = 'failed';
      render(
        <NewAppWizard
          onboarding
          search={{
            recovery: {
              app: 'demo-app',
              repo: 'team/api',
              ref: 'main',
              deployment: 'a'.repeat(32),
              phase,
            },
          }}
        />
      );
      expect(screen.getByText(/outcome is unknown/i)).toBeVisible();
      expect(
        screen.queryByRole('button', { name: 'Retry original deployment' })
      ).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Deploy a fix' })).not.toBeInTheDocument();
      expect(mocks.retry).not.toHaveBeenCalled();
      expect(mocks.deployFromRef).not.toHaveBeenCalled();
      expect(mocks.addWorkflow).not.toHaveBeenCalled();
    }
  );

  it('follows the new ID after an accepted original retry', async () => {
    mocks.deploymentStatus = 'failed';
    const onSearchChange = vi.fn();
    render(
      <NewAppWizard
        onboarding
        search={{
          recovery: { app: 'demo-app', repo: 'team/api', ref: 'main', deployment: 'a'.repeat(32) },
        }}
        onSearchChange={onSearchChange}
      />
    );
    await userEvent.click(screen.getByRole('button', { name: 'Retry original deployment' }));
    await waitFor(() =>
      expect(onSearchChange).toHaveBeenLastCalledWith(
        expect.objectContaining({
          recovery: {
            app: 'demo-app',
            repo: 'team/api',
            ref: 'main',
            deployment: 'b'.repeat(32),
            phase: undefined,
          },
        }),
        { replace: true }
      )
    );
    expect(mocks.retry).toHaveBeenCalledWith({ id: 'a'.repeat(32), from_stage: 'source_download' });
    expect(mocks.addWorkflow).not.toHaveBeenCalled();
  });

  it.each([
    { id: 'not-an-id', app_id: 'app-1' },
    { id: 'a'.repeat(32), app_id: 'app-1' },
    { id: 'b'.repeat(32), app_id: 'other-app' },
  ])('does not follow an invalid fixed-ref response %j', async (response) => {
    mocks.deploymentStatus = 'failed';
    mocks.deployFromRef.mockResolvedValueOnce(response);
    render(
      <NewAppWizard
        onboarding
        search={{
          recovery: { app: 'demo-app', repo: 'team/api', ref: 'main', deployment: 'a'.repeat(32) },
        }}
      />
    );
    await userEvent.click(screen.getByRole('button', { name: 'Deploy a fix' }));
    await userEvent.click(screen.getByRole('button', { name: 'Deploy fixed ref' }));
    expect(await screen.findByText(/outcome is unknown/i)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Deploy fixed ref' })).toBeDisabled();
    expect(mocks.deployFromRef).toHaveBeenCalledTimes(1);
  });

  it('keeps the original attempt source when a proposed fixed ref is rejected', async () => {
    mocks.deploymentStatus = 'failed';
    mocks.deployFromRef.mockRejectedValueOnce(
      new ApiError({ status: 422, code: 'source_invalid', title: 'Ref not found' })
    );
    const onSearchChange = vi.fn();
    render(
      <NewAppWizard
        onboarding
        search={{
          recovery: { app: 'demo-app', repo: 'team/api', ref: 'main', deployment: 'a'.repeat(32) },
        }}
        onSearchChange={onSearchChange}
      />
    );
    await userEvent.click(screen.getByRole('button', { name: 'Deploy a fix' }));
    await userEvent.clear(screen.getByLabelText('Branch, tag, or commit'));
    await userEvent.type(screen.getByLabelText('Branch, tag, or commit'), 'missing-fix');
    await userEvent.click(screen.getByRole('button', { name: 'Deploy fixed ref' }));
    await waitFor(() =>
      expect(onSearchChange).toHaveBeenLastCalledWith(
        expect.objectContaining({
          recovery: expect.objectContaining({
            deployment: 'a'.repeat(32),
            ref: 'main',
            phase: 'rejected',
          }),
        }),
        { replace: true }
      )
    );
  });

  it('keeps correction available when the server explicitly rejects an original retry', async () => {
    mocks.deploymentStatus = 'failed';
    mocks.retry.mockRejectedValueOnce(
      new ApiError({ status: 409, code: 'source_invalid', title: 'Source expired' })
    );
    render(
      <NewAppWizard
        onboarding
        search={{
          recovery: { app: 'demo-app', repo: 'team/api', ref: 'main', deployment: 'a'.repeat(32) },
        }}
      />
    );
    await userEvent.click(screen.getByRole('button', { name: 'Retry original deployment' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Deploy a fix' })).toBeEnabled());
    expect(screen.queryByText(/outcome is unknown/i)).not.toBeInTheDocument();
  });

  it('deploys an explicitly chosen fixed ref into the saved app, without replaying the checked SHA', async () => {
    mocks.deploymentStatus = 'failed';
    mocks.deployFromRef.mockResolvedValueOnce({ id: 'c'.repeat(32), app_id: 'app-1' });
    const onSearchChange = vi.fn();
    render(
      <NewAppWizard
        onboarding
        search={{
          recovery: {
            app: 'demo-app',
            repo: 'team/api',
            ref: 'a'.repeat(40),
            deployment: 'a'.repeat(32),
          },
        }}
        onSearchChange={onSearchChange}
      />
    );
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Deploy a fix' }));
    expect(screen.getByLabelText('Repository')).toHaveValue('team/api');
    expect(screen.getByLabelText('Branch, tag, or commit')).toHaveValue('');
    await user.type(screen.getByLabelText('Branch, tag, or commit'), 'feature/fix');
    await user.click(screen.getByRole('button', { name: 'Deploy fixed ref' }));
    await waitFor(() =>
      expect(mocks.deployFromRef).toHaveBeenCalledWith({
        slug: 'demo-app',
        repo: 'team/api',
        ref: 'feature/fix',
        format: 'tarball',
      })
    );
    expect(onSearchChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        recovery: expect.objectContaining({
          app: 'demo-app',
          deployment: 'c'.repeat(32),
          ref: 'feature/fix',
        }),
      }),
      { replace: true }
    );
    expect(mocks.addWorkflow).not.toHaveBeenCalled();
    expect(mocks.bindRepo).not.toHaveBeenCalled();
  });

  it('does not resubmit after an ambiguous fixed-ref response', async () => {
    mocks.deploymentStatus = 'failed';
    mocks.deployFromRef.mockRejectedValueOnce(new TypeError('Network connection lost'));
    render(
      <NewAppWizard
        onboarding
        search={{
          recovery: { app: 'demo-app', repo: 'team/api', ref: 'main', deployment: 'a'.repeat(32) },
        }}
      />
    );
    await userEvent.click(screen.getByRole('button', { name: 'Deploy a fix' }));
    await userEvent.click(screen.getByRole('button', { name: 'Deploy fixed ref' }));
    expect(await screen.findByText(/outcome is unknown/i)).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Retry original deployment' })
    ).not.toBeInTheDocument();
    expect(mocks.deployFromRef).toHaveBeenCalledTimes(1);
  });

  it('saves the existing app pointer even when initial source submission is rejected', async () => {
    mocks.deployFromRef.mockRejectedValueOnce(
      new ApiError({ status: 422, code: 'source_invalid', title: 'Invalid source' })
    );
    const onSearchChange = vi.fn();
    const onAppCreated = vi.fn();
    const user = userEvent.setup();
    function Journey() {
      const [search, setSearch] = useState<NewAppSearch>({ source: 'git' });
      return (
        <NewAppWizard
          onboarding
          search={search}
          onAppCreated={onAppCreated}
          onSearchChange={(next, options) => {
            onSearchChange(next, options);
            setSearch(next);
          }}
        />
      );
    }
    render(<Journey />);
    await user.type(screen.getByLabelText('Repository'), 'gregale/demo');
    await user.click(screen.getByRole('button', { name: /continue/i }));
    await nameApp(user, 'demo-app');
    await user.click(screen.getByRole('button', { name: /review/i }));
    await user.click(await screen.findByRole('button', { name: /deploy app/i }));
    await waitFor(() =>
      expect(onSearchChange).toHaveBeenLastCalledWith(
        expect.objectContaining({
          recovery: { app: 'demo-app', repo: 'gregale/demo', ref: 'main', phase: 'rejected' },
        }),
        { replace: true }
      )
    );
    expect(mocks.addWorkflow).toHaveBeenCalledTimes(1);
    expect(onAppCreated).toHaveBeenCalledTimes(1);
  });

  it('resumes the failed attempt from a recovery URL without creating another app', () => {
    mocks.deploymentStatus = 'failed';
    render(
      <NewAppWizard
        onboarding
        search={{
          recovery: { app: 'demo-app', repo: 'team/api', ref: 'main', deployment: 'a'.repeat(32) },
        }}
      />
    );
    expect(screen.getByRole('heading', { name: 'Deployment failed' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Retry original deployment' })).toBeVisible();
    expect(mocks.addWorkflow).not.toHaveBeenCalled();
  });

  it('does not offer recovery actions for an attempt belonging to another app', () => {
    mocks.deploymentStatus = 'failed';
    mocks.deploymentApp = 'different-app';
    render(
      <NewAppWizard
        onboarding
        search={{
          recovery: { app: 'demo-app', repo: 'team/api', ref: 'main', deployment: 'a'.repeat(32) },
        }}
      />
    );
    expect(screen.getByRole('alert')).toHaveTextContent(/does not belong to this app/i);
    expect(
      screen.queryByRole('button', { name: 'Retry original deployment' })
    ).not.toBeInTheDocument();
  });

  it('connects GitHub with proof and preserves the onboarding return marker', async () => {
    mocks.account.github_install_id = '';
    const onConnectGitHub = vi.fn();
    let posted: FormData | undefined;
    const submit = vi.spyOn(HTMLFormElement.prototype, 'submit').mockImplementation(function (
      this: HTMLFormElement
    ) {
      expect(onConnectGitHub).toHaveBeenCalledTimes(1);
      posted = new FormData(this);
    });
    render(<NewAppWizard onboarding onConnectGitHub={onConnectGitHub} />);

    await userEvent.click(screen.getByRole('button', { name: 'Connect GitHub' }));
    await waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
    expect(mocks.issueCSRF).toHaveBeenCalledWith('connect_github');
    expect(posted?.get('csrf_token')).toBe('wizard-proof');
    expect(posted?.get('return_to')).toBe('/dashboard/settings?section=integrations');
  });

  it('returns a GitHub connection started from New app to the Git source', async () => {
    mocks.account.github_install_id = '';
    let posted: FormData | undefined;
    const submit = vi.spyOn(HTMLFormElement.prototype, 'submit').mockImplementation(function (
      this: HTMLFormElement
    ) {
      posted = new FormData(this);
    });
    render(<NewAppWizard search={{ source: 'git' }} />);

    await userEvent.click(screen.getByRole('button', { name: 'Connect GitHub' }));
    await waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
    expect(posted?.get('return_to')).toBe('/dashboard/apps/new?source=git');
  });

  // A repository and commit carried in from a compatibility check survive the
  // round trip through GitHub, instead of returning to an empty Git page.
  it('returns from GitHub with the checked repository and commit', async () => {
    mocks.account.github_install_id = '';
    let posted: FormData | undefined;
    const submit = vi.spyOn(HTMLFormElement.prototype, 'submit').mockImplementation(function (
      this: HTMLFormElement
    ) {
      posted = new FormData(this);
    });
    const sha = 'c'.repeat(40);
    render(<NewAppWizard search={{ source: 'git', repo: 'team/api', ref: sha }} />);
    expect(screen.getByText(`team/api@${sha}`)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Connect GitHub' }));
    await waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
    expect(posted?.get('return_to')).toBe(
      `/dashboard/apps/new?source=git&repo=team%2Fapi&ref=${sha}`
    );
  });

  it('keeps resource defaults available behind a named disclosure', async () => {
    const user = userEvent.setup();
    render(<NewAppWizard onboarding />);
    await user.type(screen.getByLabelText('Repository'), 'gregale/demo');
    await user.click(screen.getByRole('button', { name: /continue/i }));
    const summary = within(
      await screen.findByRole('group', { name: 'Advanced settings' })
    ).getByText('Advanced settings');
    const details = summary.closest('details');
    expect(details).not.toHaveAttribute('open');
    // The configuration step fades in; finding its text does not mean the
    // entrance animation has made it visible yet.
    await waitFor(() => expect(screen.getByText('512 MB memory · Sleeps when idle')).toBeVisible());
    await user.click(summary);
    expect(details).toHaveAttribute('open');
    expect(screen.getByRole('switch', { name: /sleep when idle/i })).toBeVisible();
  });

  it('preserves chosen resources through review and back', async () => {
    const user = userEvent.setup();
    render(<NewAppWizard onboarding />);
    await user.type(screen.getByLabelText('Repository'), 'gregale/demo');
    await user.click(screen.getByRole('button', { name: /continue/i }));
    await nameApp(user, 'demo-app');
    await user.click(
      within(screen.getByRole('group', { name: 'Advanced settings' })).getByText(
        'Advanced settings'
      )
    );
    await user.click(screen.getByRole('button', { name: '256 MB' }));
    await user.click(screen.getByRole('switch', { name: /sleep when idle/i }));
    expect(screen.getByText('256 MB memory · Keeps one instance running')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Review' }));
    await screen.findByRole('button', { name: 'Deploy app' });
    expect(screen.getByText('256 MB')).toBeInTheDocument();
    expect(screen.getByText('Keeps one instance running')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Back to Configure' }));
    await waitFor(() =>
      expect(screen.getByText('256 MB memory · Keeps one instance running')).toBeVisible()
    );
    await user.click(
      within(screen.getByRole('group', { name: 'Advanced settings' })).getByText(
        'Advanced settings'
      )
    );
    expect(screen.getByRole('button', { name: '256 MB' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('switch', { name: /sleep when idle/i })).not.toBeChecked();
    expect(mocks.addWorkflow).not.toHaveBeenCalled();
  });

  it('keeps quota-full deployment blocked and explains why', async () => {
    mocks.account.app_count = 10;
    const user = userEvent.setup();
    render(<NewAppWizard onboarding />);
    await user.type(screen.getByLabelText('Repository'), 'gregale/demo');
    await user.click(screen.getByRole('button', { name: /continue/i }));
    await nameApp(user, 'demo-app');
    await user.click(screen.getByRole('button', { name: 'Review' }));
    expect(await screen.findByRole('button', { name: 'Deploy app' })).toBeDisabled();
    expect(screen.getByRole('alert')).toHaveTextContent('plan limit of 10 apps');
    expect(mocks.addWorkflow).not.toHaveBeenCalled();
  });

  it('does not present a made-up per-invocation cost on review', async () => {
    const user = userEvent.setup();
    render(<NewAppWizard onboarding />);
    await user.type(screen.getByLabelText('Repository'), 'gregale/demo');
    await user.click(screen.getByRole('button', { name: /continue/i }));
    await nameApp(user, 'demo-app');
    await user.click(screen.getByRole('button', { name: 'Review' }));
    await screen.findByRole('button', { name: 'Deploy app' });
    expect(screen.queryByText(/Estimated cost at 100k invocations/)).not.toBeInTheDocument();
    expect(screen.getByText(/10 apps available/)).toBeInTheDocument();
  });

  it('lets a user reach Configure without an immediate name error', async () => {
    const user = userEvent.setup();
    render(<NewAppWizard onboarding />);
    await user.type(screen.getByLabelText('Repository'), 'gregale/demo');
    await user.click(screen.getByRole('button', { name: /continue/i }));
    const name = await screen.findByLabelText('App name');
    expect(name).not.toHaveAttribute('aria-invalid');
    await user.clear(name);
    await user.click(screen.getByRole('button', { name: 'Review' }));
    expect(name).toHaveFocus();
    expect(name).toHaveAttribute('aria-invalid', 'true');
    expect(name).toHaveAccessibleDescription('Enter an app name.');
    expect(mocks.addWorkflow).not.toHaveBeenCalled();
    await user.type(name, 'demo-app');
    expect(name).not.toHaveAttribute('aria-invalid');
  });

  it('validates on blur and submits Configure with Enter without creating an app', async () => {
    const user = userEvent.setup();
    render(<NewAppWizard onboarding />);
    await user.type(screen.getByLabelText('Repository'), 'gregale/demo');
    await user.click(screen.getByRole('button', { name: /continue/i }));
    const name = await screen.findByLabelText('App name');
    await user.clear(name);
    await user.type(name, '-ab');
    expect(name).not.toHaveAttribute('aria-invalid');
    await user.tab();
    expect(name).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('Use 3–40 lowercase letters');
    await user.clear(name);
    await user.type(name, 'Demo-App{Enter}');
    expect(await screen.findByRole('button', { name: 'Deploy app' })).toBeEnabled();
    expect(screen.getByText('demo-app')).toBeInTheDocument();
    expect(mocks.addWorkflow).not.toHaveBeenCalled();
  });

  it('keeps the endpoint non-interactive until the first deployment is live', async () => {
    const { rerender, onDeploymentAccepted } = await submitGitApp();
    await screen.findByRole('heading', { name: 'Building your app' });
    expect(
      screen.queryByRole('link', { name: 'https://demo-app.example' })
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Open app' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Call it' })).not.toBeInTheDocument();
    mocks.deploymentStatus = 'live';
    rerender(<NewAppWizard onboarding onDeploymentAccepted={onDeploymentAccepted} />);
    // `publicAppUrl` normalises through `new URL`, hence the trailing slash.
    expect(screen.getByRole('link', { name: 'Open app' })).toHaveAttribute(
      'href',
      'https://demo-app.example/'
    );
    const callIt = screen.getByRole('region', { name: 'Call it' });
    expect(callIt).toHaveTextContent('curl -i https://demo-app.example');
    expect(callIt).toHaveTextContent('gregale logs demo-app --follow');
  });

  it('prevents Free accounts from requesting a resident instance', async () => {
    mocks.account.plan = 'free';
    mocks.account.limits = { ram_mb: 128, deployed_apps: 3 };
    const user = userEvent.setup();
    render(<NewAppWizard onboarding />);
    await user.type(screen.getByLabelText('Repository'), 'gregale/demo');
    await user.click(screen.getByRole('button', { name: /continue/i }));

    await user.click(
      within(await screen.findByRole('group', { name: 'Advanced settings' })).getByText(
        'Advanced settings'
      )
    );
    expect(screen.getByRole('switch', { name: /sleep when idle/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: '128 MB' })).toBeEnabled();
    for (const memory of [256, 512, 1024, 2048]) {
      expect(screen.getByRole('button', { name: `${memory} MB` })).toBeDisabled();
    }
    expect(screen.getByText(/requires a paid plan/i)).toBeInTheDocument();
  });

  it('binds the new app before submitting its first source deployment', async () => {
    await submitGitApp();

    await waitFor(() => expect(mocks.deployFromRef).toHaveBeenCalledTimes(1));
    expect(mocks.bindRepo).toHaveBeenCalledWith({
      slug: 'demo-app',
      installationId: 42,
      repo: 'gregale/demo',
      branch: 'main',
    });
    expect(mocks.bindRepo.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.deployFromRef.mock.invocationCallOrder[0]
    );
  });

  it('does not complete onboarding when deployment is rejected', async () => {
    mocks.deployFromRef.mockRejectedValueOnce(new Error('GitHub unavailable'));
    const { onDeploymentAccepted } = await submitGitApp();

    await waitFor(() => expect(mocks.deployFromRef).toHaveBeenCalledTimes(1));
    expect(onDeploymentAccepted).not.toHaveBeenCalled();
  });

  it('does not submit source when repository binding fails', async () => {
    mocks.bindRepo.mockRejectedValueOnce(new Error('binding failed'));
    const { onDeploymentAccepted } = await submitGitApp();

    await waitFor(() => expect(mocks.bindRepo).toHaveBeenCalledTimes(1));
    expect(mocks.deployFromRef).not.toHaveBeenCalled();
    expect(onDeploymentAccepted).not.toHaveBeenCalled();
  });

  it('reports a requested deployment and the API code when it is refused', async () => {
    mocks.deployFromRef.mockRejectedValueOnce(
      new ApiError({ status: 422, code: 'source_invalid', title: 'Source unavailable' })
    );
    const onDeploymentRequested = vi.fn();
    const onDeploymentFailed = vi.fn();
    await submitGitApp(undefined, { onDeploymentRequested, onDeploymentFailed });

    await waitFor(() =>
      expect(onDeploymentFailed).toHaveBeenCalledExactlyOnceWith('source_invalid')
    );
    expect(onDeploymentRequested).toHaveBeenCalledTimes(1);
  });

  it('does not call an unknown outcome a failure', async () => {
    mocks.deployFromRef.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const onDeploymentRequested = vi.fn();
    const onDeploymentFailed = vi.fn();
    await submitGitApp(undefined, { onDeploymentRequested, onDeploymentFailed });

    expect(await screen.findByText(/The outcome is unknown/)).toBeInTheDocument();
    expect(onDeploymentRequested).toHaveBeenCalledTimes(1);
    expect(onDeploymentFailed).not.toHaveBeenCalled();
  });

  it('reports a fix sent from the recovery screen, and its refusal', async () => {
    mocks.deployFromRef
      .mockRejectedValueOnce(
        new ApiError({ status: 422, code: 'source_invalid', title: 'Source unavailable' })
      )
      .mockRejectedValueOnce(
        new ApiError({ status: 403, code: 'quota_exceeded', title: 'Over quota' })
      );
    const onDeploymentRequested = vi.fn();
    const onDeploymentFailed = vi.fn();
    await submitGitApp(undefined, { onDeploymentRequested, onDeploymentFailed });
    await userEvent.click(await screen.findByRole('button', { name: 'Deploy a fix' }));
    await userEvent.click(screen.getByRole('button', { name: 'Deploy fixed ref' }));

    await waitFor(() =>
      expect(onDeploymentFailed.mock.calls).toEqual([['source_invalid'], ['quota_exceeded']])
    );
    expect(onDeploymentRequested).toHaveBeenCalledTimes(2);
  });

  it('reports the API code when the app itself cannot be created', async () => {
    mocks.addWorkflow.mockRejectedValueOnce(
      new ApiError({ status: 403, code: 'email_verification_required', title: 'Verify email' })
    );
    const onDeploymentFailed = vi.fn();
    await submitGitApp(undefined, { onDeploymentFailed });

    await waitFor(() =>
      expect(onDeploymentFailed).toHaveBeenCalledExactlyOnceWith('email_verification_required')
    );
  });

  it('completes onboarding after a successful accepted deployment', async () => {
    const { onDeploymentAccepted } = await submitGitApp();

    await waitFor(() => expect(onDeploymentAccepted).toHaveBeenCalledTimes(1));
  });

  it('completes onboarding when retry later receives a deployment id', async () => {
    mocks.deployFromRef
      .mockRejectedValueOnce(
        new ApiError({ status: 422, code: 'source_invalid', title: 'Source unavailable' })
      )
      .mockResolvedValueOnce({ id: 'b'.repeat(32), app_id: 'app-1' });
    const { onDeploymentAccepted } = await submitGitApp();

    const retry = await screen.findByRole('button', { name: 'Deploy a fix' });
    expect(onDeploymentAccepted).not.toHaveBeenCalled();
    await userEvent.setup().click(retry);
    await userEvent.click(screen.getByRole('button', { name: 'Deploy fixed ref' }));

    await waitFor(() => expect(onDeploymentAccepted).toHaveBeenCalledTimes(1));
    expect(mocks.bindRepo).toHaveBeenCalledTimes(1);
    expect(mocks.deployFromRef).toHaveBeenCalledTimes(2);
    expect(mocks.addWorkflow).toHaveBeenCalledTimes(1);
  });
});

describe('NewAppWizard function written here', () => {
  it('writes, configures and deploys a function with no repository', async () => {
    mocks.deployFunction.mockResolvedValue({ id: 'dep-1', status: 'pending' });
    const user = userEvent.setup();
    render(<NewAppWizard />);
    await user.click(screen.getByRole('button', { name: 'Function' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Write a function' })
    ).toBeInTheDocument();
    expect(screen.getByText('Step 1 of 3')).toBeInTheDocument();

    // An untouched starter follows the language.
    await user.click(screen.getByRole('radio', { name: 'Python' }));
    const editor = screen.getByRole('textbox', { name: 'handler.py' });
    expect(editor).toHaveValue(FUNCTION_STARTERS.python.code);

    // Nothing to deploy is said where it is fixed.
    await user.clear(editor);
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect(editor).toHaveFocus();
    expect(editor).toHaveAccessibleDescription(/Write the handler, or upload a file\./);
    await user.type(editor, 'async def handler(event, ctx):{enter}    return {{}}');
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    // Configure: a function by construction, on this language's versions.
    await nameApp(user, 'hello-fn');
    expect(
      screen.queryByRole('radiogroup', { name: 'How does your code run?' })
    ).not.toBeInTheDocument();
    const runtimes = [...(screen.getByLabelText('Runtime version') as HTMLSelectElement).options];
    expect(runtimes.map((o) => o.value)).toEqual(['python312', 'python313']);
    await user.click(screen.getByRole('button', { name: 'Review' }));

    expect(await screen.findByText('First deploy')).toBeInTheDocument();
    expect(screen.getByText('First deploy').nextElementSibling).toHaveTextContent(
      'handler.py, right after create'
    );
    await user.click(screen.getByRole('button', { name: 'Deploy function' }));

    await waitFor(() => expect(mocks.deployFunction).toHaveBeenCalledTimes(1));
    expect(mocks.addWorkflow).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'hello-fn', type: 'function', runtime: 'python312' })
    );
    const { slug, runtime, archive } = mocks.deployFunction.mock.calls[0][0];
    expect(slug).toBe('demo-app');
    expect(runtime).toBe('python312');
    const tar = new TextDecoder().decode(await (archive as Blob).arrayBuffer());
    expect(tar).toContain('handler.py');
    expect(tar).toContain('async def handler(event, ctx):\n    return {}');
  });
});

// ADR-20261206162856: a starter the API marks as needing no setup deploys
// when the app is created; any other starter keeps the CLI step.
describe('NewAppWizard one-click starter', () => {
  const pythonFunction = {
    name: 'function-python',
    category: 'function',
    description: 'Python function runtime',
    deploy: { type: 'function' as const, runtime: 'python312', handler: 'handler.handler' },
  };
  function Journey({
    template,
    ...props
  }: { template: string } & Partial<ComponentProps<typeof NewAppWizard>>) {
    const [search, setSearch] = useState<NewAppSearch>({ source: 'template', template });
    return <NewAppWizard {...props} search={search} onSearchChange={setSearch} />;
  }

  it('offers a starter from onboarding when one deploys on create', async () => {
    mocks.templates = [pythonFunction];
    const onSearchChange = vi.fn();
    const user = userEvent.setup();
    render(<NewAppWizard onboarding search={{ source: 'git' }} onSearchChange={onSearchChange} />);
    expect(screen.getByText('No repository yet?')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Choose a starter' }));
    expect(onSearchChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ source: 'template', step: 'setup' })
    );
  });

  it('names the starter page in onboarding and leads back to the repository', async () => {
    mocks.templates = [pythonFunction];
    const onSearchChange = vi.fn();
    const user = userEvent.setup();
    render(
      <NewAppWizard
        onboarding
        search={{ source: 'template', step: 'setup' }}
        onSearchChange={onSearchChange}
      />
    );
    expect(
      screen.getByText(
        'Pick a starter. Some deploy as soon as the app is created; the rest download through the CLI.'
      )
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Choose a repository and the branch, tag or commit to deploy.')
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Back to Repository' }));
    expect(onSearchChange).toHaveBeenLastCalledWith(expect.objectContaining({ source: 'git' }));
  });

  it('offers no starter from onboarding when every starter needs the CLI', () => {
    mocks.templates = [{ name: 'ai-chat', category: 'ai', description: 'streaming chat' }];
    render(<NewAppWizard onboarding search={{ source: 'git' }} onSearchChange={vi.fn()} />);
    expect(screen.queryByText('No repository yet?')).not.toBeInTheDocument();
  });

  it('says the starter deploys on create before Review', async () => {
    mocks.templates = [pythonFunction];
    const user = userEvent.setup();
    render(<Journey template="function-python" />);
    await user.click(await screen.findByRole('button', { name: 'Continue' }));
    expect(
      await screen.findByText(
        'Next, review your choices. Gregale will create the app and deploy the starter.'
      )
    ).toBeInTheDocument();
    expect(screen.queryByText(/CLI commands to download the starter/)).not.toBeInTheDocument();
  });

  it('deploys a starter that needs no setup right after create', async () => {
    mocks.templates = [pythonFunction];
    mocks.deployStarter.mockResolvedValue({ id: 'dep-1', status: 'pending' });
    const user = userEvent.setup();
    render(<Journey template="function-python" />);
    await user.click(await screen.findByRole('button', { name: 'Continue' }));

    expect(await screen.findByText('Your starter')).toBeInTheDocument();
    expect(
      screen.queryByRole('radiogroup', { name: 'How does your code run?' })
    ).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Runtime version')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Review' }));

    expect(await screen.findByText('First deploy')).toBeInTheDocument();
    expect(screen.getByText('First deploy').nextElementSibling).toHaveTextContent(
      'function-python starter, right after create'
    );
    await user.click(screen.getByRole('button', { name: 'Deploy function' }));

    await waitFor(() => expect(mocks.deployStarter).toHaveBeenCalledTimes(1));
    expect(mocks.addWorkflow).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'function', runtime: 'python312' })
    );
    expect(mocks.deployStarter).toHaveBeenCalledWith({
      slug: 'demo-app',
      template: 'function-python',
      deploy: pythonFunction.deploy,
    });
  });

  const taken = () =>
    new ApiError({
      status: 409,
      code: 'validation_failed',
      title: 'Slug taken',
      detail: 'app slug "function-python" is already in use',
    });
  async function deployStarter(
    user: ReturnType<typeof userEvent.setup>,
    props: Partial<ComponentProps<typeof NewAppWizard>> = {},
    typedName?: string
  ) {
    mocks.templates = [pythonFunction];
    mocks.deployStarter.mockResolvedValue({ id: 'dep-1', status: 'pending' });
    render(<Journey template="function-python" {...props} />);
    await user.click(await screen.findByRole('button', { name: 'Continue' }));
    if (typedName) await nameApp(user, typedName);
    await user.click(screen.getByRole('button', { name: 'Review' }));
    await user.click(await screen.findByRole('button', { name: 'Deploy function' }));
  }

  it('takes a free name when another account holds the starter’s name', async () => {
    mocks.addWorkflow
      .mockRejectedValueOnce(taken())
      .mockImplementationOnce(async ({ name }: { name: string }) => ({ id: name, url: null }));
    const onDeploymentFailed = vi.fn();
    await deployStarter(userEvent.setup(), { onDeploymentFailed });

    await waitFor(() => expect(mocks.deployStarter).toHaveBeenCalledTimes(1));
    const slug = mocks.addWorkflow.mock.calls[1][0].name as string;
    expect(slug).toMatch(/^function-python-[a-z2-7]{5}$/);
    expect(mocks.deployStarter).toHaveBeenCalledWith(expect.objectContaining({ slug }));
    expect(onDeploymentFailed).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        kind: 'success',
        description: `The name function-python was already taken, so your app is ${slug}.`,
      })
    );
  });

  it('asks for another name when the customer typed the taken one', async () => {
    mocks.addWorkflow.mockRejectedValueOnce(taken());
    await deployStarter(userEvent.setup(), {}, 'my-shop');

    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(
        expect.objectContaining({
          kind: 'error',
          description: expect.stringContaining('The app name my-shop is already taken.'),
        })
      )
    );
    expect(mocks.addWorkflow).toHaveBeenCalledTimes(1);
  });

  it('does not create a second app when the first create may have succeeded', async () => {
    mocks.addWorkflow
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockRejectedValueOnce(taken());
    const user = userEvent.setup();
    await deployStarter(user);
    await waitFor(() => expect(mocks.toast).toHaveBeenCalledTimes(1));
    await user.click(await screen.findByRole('button', { name: 'Deploy function' }));

    await waitFor(() => expect(mocks.toast).toHaveBeenCalledTimes(2));
    expect(mocks.addWorkflow).toHaveBeenCalledTimes(2);
    expect(mocks.deployStarter).not.toHaveBeenCalled();
  });

  it('keeps the CLI step for a function runtime the console does not know', async () => {
    mocks.templates = [
      {
        ...pythonFunction,
        name: 'function-node99',
        deploy: { type: 'function', runtime: 'node99', handler: 'handler.handler' },
      },
    ];
    const user = userEvent.setup();
    render(<Journey template="function-node99" />);
    await user.click(await screen.findByRole('button', { name: 'Continue' }));
    expect(screen.queryByText('Your starter')).not.toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Review' }));
    expect(await screen.findByText('Later, from the CLI')).toBeInTheDocument();
  });

  it('keeps the CLI step for a starter that needs setup', async () => {
    mocks.templates = [{ name: 'ai-chat', category: 'ai', description: 'streaming chat' }];
    const user = userEvent.setup();
    const onDeploymentRequested = vi.fn();
    render(<Journey template="ai-chat" onDeploymentRequested={onDeploymentRequested} />);
    await user.click(await screen.findByRole('button', { name: 'Continue' }));
    expect(screen.queryByText('Your starter')).not.toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Review' }));
    expect(await screen.findByText('Later, from the CLI')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Create app' }));
    await waitFor(() => expect(mocks.addWorkflow).toHaveBeenCalledTimes(1));
    expect(mocks.deployStarter).not.toHaveBeenCalled();
    expect(onDeploymentRequested).not.toHaveBeenCalled();
  });
});

describe('NewAppWizard repository from a compatibility check', () => {
  it('deploys the checked commit without binding auto-deploys to a SHA', async () => {
    const user = userEvent.setup();
    function Journey() {
      const [search, setSearch] = useState<NewAppSearch>({
        source: 'git',
        repo: 'team/checked-api',
        ref: 'a'.repeat(40),
      });
      return <NewAppWizard onboarding search={search} onSearchChange={setSearch} />;
    }
    render(<Journey />);
    expect(screen.getByLabelText('Repository')).toHaveValue('team/checked-api');
    expect(screen.getByLabelText('Branch, tag or commit')).toHaveValue('a'.repeat(40));
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await nameApp(user, 'checked-api');
    await user.click(screen.getByRole('button', { name: 'Review' }));
    await user.click(await screen.findByRole('button', { name: 'Deploy app' }));
    await waitFor(() =>
      expect(mocks.deployFromRef).toHaveBeenCalledWith({
        slug: 'demo-app',
        repo: 'team/checked-api',
        ref: 'a'.repeat(40),
        format: 'tarball',
      })
    );
    expect(mocks.bindRepo).toHaveBeenCalledWith(
      expect.objectContaining({ repo: 'team/checked-api', branch: '' })
    );
  });

  it('stops on a repository the installation cannot see, and says why', async () => {
    const user = userEvent.setup();
    render(<NewAppWizard onboarding search={{ source: 'git', repo: 'team/hidden' }} />);
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    const repository = screen.getByLabelText('Repository');
    expect(repository).toHaveFocus();
    expect(repository).toHaveAccessibleDescription(/installation cannot see this repository/);
    expect(screen.queryByLabelText('App name')).not.toBeInTheDocument();
  });
});

// ADR-20261126164847: a repository no installation lists is read publicly,
// and only once a scan without an installation has proved apid allows it.
describe('NewAppWizard public repositories', () => {
  type ScanInput = { repo: string; installId: number | null };
  const refused = (code: string, detail?: string) => ({
    plan: undefined,
    error: new ApiError({ status: 403, code, title: 'Refused', detail }),
    scanning: false,
  });
  function scansPublicly(
    readable: (repo: string) => boolean,
    refusal = refused('github_repo_not_accessible')
  ) {
    mocks.scan.mockImplementation(({ repo, installId }: ScanInput) =>
      installId !== null
        ? { plan: undefined, error: null, scanning: false }
        : readable(repo)
          ? { plan: scanPlan([{}]), error: null, scanning: false }
          : refusal
    );
  }
  function Journey({ repo }: { repo: string }) {
    const [search, setSearch] = useState<NewAppSearch>({ source: 'git', repo });
    return <NewAppWizard search={search} onSearchChange={setSearch} />;
  }
  async function deploy(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await nameApp(user, 'demo-app');
    await user.click(screen.getByRole('button', { name: 'Review' }));
    await user.click(await screen.findByRole('button', { name: 'Deploy app' }));
  }

  it('deploys a public repository without a GitHub connection and binds nothing', async () => {
    mocks.account.github_install_id = '';
    scansPublicly(() => true);
    const user = userEvent.setup();
    render(<Journey repo="gregale-dev/node-api-worker" />);
    expect(await screen.findByText('Public repository')).toBeInTheDocument();
    expect(screen.queryByText('Connect GitHub first')).not.toBeInTheDocument();
    expect(mocks.scan).toHaveBeenCalledWith(
      expect.objectContaining({
        repo: 'gregale-dev/node-api-worker',
        installId: null,
        enabled: true,
      })
    );
    await deploy(user);
    await waitFor(() =>
      expect(mocks.deployFromRef).toHaveBeenCalledWith({
        slug: 'demo-app',
        repo: 'gregale-dev/node-api-worker',
        ref: 'main',
        format: 'tarball',
      })
    );
    expect(mocks.bindRepo).not.toHaveBeenCalled();
  });

  it('says what a public read needs when apid cannot read the repository', async () => {
    mocks.account.github_install_id = '';
    scansPublicly(() => false, refused('github_install_not_found'));
    const user = userEvent.setup();
    render(<Journey repo="gregale-dev/private-api" />);
    expect(await screen.findByText('Deploying a private repository?')).toBeInTheDocument();
    expect(screen.queryByText('Public repository')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByLabelText('Repository')).toHaveAccessibleDescription(
      /Without a GitHub connection Gregale reads only public repositories/
    );
    expect(screen.queryByLabelText('App name')).not.toBeInTheDocument();
  });

  it('deploys a public repository the installation does not list, without binding it', async () => {
    scansPublicly((repo) => repo === 'team/hidden');
    const user = userEvent.setup();
    render(<Journey repo="team/hidden" />);
    expect(await screen.findByText('Public repository')).toBeInTheDocument();
    expect(mocks.scan).toHaveBeenLastCalledWith(
      expect.objectContaining({ repo: 'team/hidden', installId: null })
    );
    await deploy(user);
    await waitFor(() =>
      expect(mocks.deployFromRef).toHaveBeenCalledWith(
        expect.objectContaining({ slug: 'demo-app', repo: 'team/hidden' })
      )
    );
    expect(mocks.bindRepo).not.toHaveBeenCalled();
  });

  it('keeps the installation answer when another installation read the repository', async () => {
    mocks.scan.mockReturnValue({
      plan: { ...scanPlan([{}]), repo_full_name: 'team/hidden' },
      error: null,
      scanning: false,
    });
    const user = userEvent.setup();
    render(<Journey repo="team/hidden" />);
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByLabelText('Repository')).toHaveAccessibleDescription(
      /installation cannot see this repository/
    );
    expect(screen.queryByText('Public repository')).not.toBeInTheDocument();
  });

  it('keeps the form after one public read and says why another fails', async () => {
    mocks.account.github_install_id = '';
    scansPublicly((repo) => repo === 'acme/public');
    const user = userEvent.setup();
    render(<Journey repo="acme/public" />);
    await screen.findByText('Public repository');
    const repository = screen.getByLabelText('Repository');
    await user.clear(repository);
    await user.type(repository, 'acme/private');
    expect(screen.queryByText('Connect GitHub first')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect(repository).toHaveAccessibleDescription(/reads only public repositories/);
    expect(screen.queryByLabelText('App name')).not.toBeInTheDocument();
  });

  it('passes on the hourly public-read limit as apid words it', async () => {
    mocks.account.github_install_id = '';
    const detail = 'This account read 30 public repositories in the last hour; retry in 3600 s.';
    scansPublicly(
      (repo) => repo === 'acme/public',
      refused('public_source_fetch_rate_limited', detail)
    );
    const user = userEvent.setup();
    render(<Journey repo="acme/public" />);
    await screen.findByText('Public repository');
    const repository = screen.getByLabelText('Repository');
    await user.clear(repository);
    await user.type(repository, 'acme/other');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect(repository).toHaveAccessibleDescription(detail);
  });
});

it('keeps essential choices visible and preserves a language version through review', async () => {
  const user = userEvent.setup();
  render(<NewAppWizard onboarding />);
  await user.type(screen.getByLabelText('Repository'), 'gregale/demo');
  await user.click(screen.getByRole('button', { name: 'Continue' }));
  await waitFor(() =>
    expect(screen.getByRole('radio', { name: 'Function handler' })).toBeVisible()
  );
  expect(screen.getByRole('radio', { name: 'Web app or API' })).toBeVisible();
  await user.click(screen.getByRole('radio', { name: 'Function handler' }));
  expect(screen.getByRole('radio', { name: 'Public URL' })).toBeVisible();
  expect(screen.getByRole('radio', { name: 'Internal only' })).toBeVisible();
  expect(screen.getByLabelText('Runtime version')).not.toBeVisible();
  await user.selectOptions(screen.getByLabelText('Language'), 'python');
  const advanced = screen.getByRole('group', { name: 'Advanced settings' });
  await user.click(within(advanced).getByText('Advanced settings'));
  const version = screen.getByRole('combobox', { name: 'Runtime version' });
  expect(
    within(version)
      .getAllByRole('option')
      .map((option) => (option as HTMLOptionElement).value)
  ).toEqual(['python312', 'python313']);
  await user.selectOptions(version, 'python313');
  await user.click(within(advanced).getByText('Advanced settings'));
  expect(version).not.toBeVisible();
  expect(advanced).toHaveTextContent('Python 3.13');
  await user.click(screen.getByRole('button', { name: 'Review' }));
  expect(await screen.findByText('Python 3.13')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Back to Configure' }));
  expect(screen.getByLabelText('Language')).toHaveValue('python');
  expect(screen.getByLabelText('Runtime version')).toHaveValue('python313');
});

describe('first-signup quickstart', () => {
  function sample(progress = vi.fn()) {
    mocks.account.plan = 'free';
    mocks.account.github_install_id = '';
    mocks.account.limits = { ram_mb: 128, deployed_apps: 3 };
    return {
      progress,
      ...render(
        <NewAppWizard
          onboarding
          quickstart
          suggestedName="hello-sample"
          search={{ source: 'function', step: 'configure' }}
          onProgress={progress}
        />
      ),
    };
  }
  it('deploys the read-only sample from one form without GitHub or a paid invocation', async () => {
    mocks.deployFunction.mockResolvedValue({ id: 'a'.repeat(32), app_id: 'app-1' });
    const { progress } = sample();
    expect(screen.getByLabelText('App name')).toHaveValue('hello-sample');
    expect(screen.queryByRole('textbox', { name: /code|handler/i })).not.toBeInTheDocument();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Deploy sample' }));
    await waitFor(() =>
      expect(progress).toHaveBeenLastCalledWith(
        expect.objectContaining({
          phase: 'accepted',
          app: 'demo-app',
          deployment: 'a'.repeat(32),
          kind: 'sample',
        })
      )
    );
    expect(progress.mock.calls.map(([draft]) => draft.phase)).toEqual([
      'creating',
      'submitting',
      'accepted',
    ]);
    expect(mocks.addWorkflow).toHaveBeenCalledOnce();
    expect(mocks.addWorkflow).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'function',
        runtime: FUNCTION_STARTERS.node.runtime,
        visibility: 'public',
        memoryMb: 128,
      })
    );
    expect(mocks.deployFunction).toHaveBeenCalledOnce();
    expect(mocks.bindRepo).not.toHaveBeenCalled();
    expect(mocks.deployFromRef).not.toHaveBeenCalled();
    expect(screen.queryByText('Your app is live')).not.toBeInTheDocument();
  });
  it('locks same-tick repeated submissions and saves the app before submitting its source', async () => {
    let created!: (value: { id: string }) => void;
    mocks.addWorkflow.mockImplementation(
      () =>
        new Promise((resolve) => {
          created = resolve;
        })
    );
    mocks.deployFunction.mockResolvedValue({ id: 'a'.repeat(32) });
    const { progress } = sample();
    const deploy = screen.getByRole('button', { name: 'Deploy sample' });
    act(() => {
      fireEvent.click(deploy);
      fireEvent.click(deploy);
    });
    expect(mocks.addWorkflow).toHaveBeenCalledOnce();
    expect(mocks.deployFunction).not.toHaveBeenCalled();
    await act(async () => {
      created({ id: 'demo-app' });
    });
    await waitFor(() => expect(mocks.deployFunction).toHaveBeenCalledOnce());
    expect(progress.mock.calls[1][0]).toMatchObject({ phase: 'submitting', app: 'demo-app' });
  });
  it('does not continue source submission after its account-bound owner unmounts', async () => {
    let created!: (value: { id: string }) => void;
    mocks.addWorkflow.mockImplementation(
      () =>
        new Promise((resolve) => {
          created = resolve;
        })
    );
    const view = sample();
    fireEvent.click(screen.getByRole('button', { name: 'Deploy sample' }));
    view.unmount();
    await act(async () => {
      created({ id: 'demo-app' });
    });
    expect(mocks.deployFunction).not.toHaveBeenCalled();
    expect(view.progress).toHaveBeenCalledOnce();
  });
  it.each([
    [new TypeError('response lost'), 'unknown'],
    [new ApiError({ status: 422, code: 'runtime_invalid', title: 'Invalid runtime' }), 'rejected'],
  ])(
    'retains the saved app and distinguishes a lost response from a refusal',
    async (error, phase) => {
      mocks.deployFunction.mockRejectedValue(error);
      const { progress } = sample();
      fireEvent.click(screen.getByRole('button', { name: 'Deploy sample' }));
      await waitFor(() =>
        expect(progress).toHaveBeenLastCalledWith(
          expect.objectContaining({ phase, app: 'demo-app', kind: 'sample' })
        )
      );
      expect(mocks.addWorkflow).toHaveBeenCalledOnce();
      expect(mocks.deployFunction).toHaveBeenCalledOnce();
    }
  );
  it('saves a lost creation outcome for inspection without attempting a deployment', async () => {
    mocks.addWorkflow.mockRejectedValue(new TypeError('response lost'));
    const { progress } = sample();
    fireEvent.click(screen.getByRole('button', { name: 'Deploy sample' }));
    await waitFor(() =>
      expect(progress).toHaveBeenLastCalledWith(
        expect.objectContaining({ phase: 'unknown', name: 'hello-sample' })
      )
    );
    expect(progress.mock.calls.at(-1)![0].app).toBeUndefined();
    expect(mocks.deployFunction).not.toHaveBeenCalled();
  });
  it('treats a malformed deployment receipt as unknown and retains the app pointer', async () => {
    mocks.deployFunction.mockResolvedValue({ id: 'not-a-deployment' });
    const { progress } = sample();
    fireEvent.click(screen.getByRole('button', { name: 'Deploy sample' }));
    await waitFor(() =>
      expect(progress).toHaveBeenLastCalledWith(
        expect.objectContaining({ phase: 'unknown', app: 'demo-app' })
      )
    );
    expect(progress.mock.calls.at(-1)![0].deployment).toBeUndefined();
  });
});

it('restores the saved editable Git name in quickstart', () => {
  render(
    <NewAppWizard
      onboarding
      quickstart
      suggestedName="my-custom-api"
      search={{ source: 'git', repo: 'acme/api', ref: 'main', step: 'configure' }}
    />
  );
  expect(screen.getByLabelText('App name')).toHaveValue('my-custom-api');
});
it('blocks deployment until the onboarding workspace lookup has succeeded', () => {
  render(
    <NewAppWizard
      onboarding
      quickstart
      deploymentDisabled
      suggestedName="hello-sample"
      search={{ source: 'function', step: 'configure' }}
    />
  );
  expect(screen.getByRole('button', { name: 'Deploy sample' })).toBeDisabled();
});

it('hands an onboarding monorepo to the existing project importer with the selected slug/ref', async () => {
  mocks.scan.mockReturnValue({
    plan: scanPlan([{ name: 'api' }, { name: 'worker' }]),
    error: null,
    scanning: false,
  });
  render(
    <NewAppWizard
      onboarding
      quickstart
      search={{ source: 'git', repo: 'acme/shop', ref: 'develop', step: 'setup' }}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: 'Import as a project' }));
  expect(mocks.navigate).toHaveBeenCalledWith({
    to: '/dashboard/apps/new',
    search: { source: 'import', slug: 'shop', branch: 'develop' },
  });
  expect(mocks.addWorkflow).not.toHaveBeenCalled();
});
