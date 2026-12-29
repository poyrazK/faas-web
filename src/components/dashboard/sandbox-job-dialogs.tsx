import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/confirm';
import { FIELD, FieldError, useFormValidation } from '@/components/ui/field';
import { FormField } from '@/components/ui/form-field';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { errorMessage } from '@/lib/api/errors';
import {
  useRunSavedSandboxJob,
  useSetSandboxJobTrigger,
  type SandboxJobTrigger,
} from '@/lib/api/sandbox-jobs';
import { useAuth } from '@/lib/auth';
import { TimezoneField } from './cron-fields';
import { RepoPicker } from './repo-picker';
import {
  draftOfTrigger,
  manualRunNote,
  otherSettings,
  repositoryName,
  sameTrigger,
  triggerErrors,
  triggerOfDraft,
  type TriggerDraft,
  type TriggerField,
} from './sandbox-job-trigger';
import { ScheduleField } from './schedule-field';

/** One key for one request: a second try of it starts nothing new. */
export function useRequestKey() {
  const last = useRef({ request: '', key: '' });
  return (request: string) => {
    if (last.current.request !== request) last.current = { request, key: crypto.randomUUID() };
    return last.current.key;
  };
}

function Alert({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="text-sm" style={{ color: 'var(--status-critical)' }}>
      {children}
    </p>
  );
}

/** A repository, and the installation that listed it. */
function useRepositoryField(set: (repository: string, installationId?: number) => void) {
  const { account } = useAuth();
  const id = account?.github_install_id ? Number(account.github_install_id) : undefined;
  // Only a picked repository comes with its default branch.
  return (repository: string, defaultBranch?: string) =>
    set(repository, defaultBranch === undefined ? undefined : id);
}

/** Starts a saved job on a branch, a tag or a commit. */
export function RunSandboxJobDialog({
  name,
  draft,
  trigger,
  onClose,
}: {
  name: string;
  /** The revision to run when the job has only a draft. */
  draft?: number;
  trigger: SandboxJobTrigger | null;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const run = useRunSavedSandboxJob();
  const key = useRequestKey();
  const validation = useFormValidation<'repository'>();
  const [source, setSource] = useState({
    repository: trigger?.repository ?? '',
    installationId: trigger?.installation_id,
  });
  const [ref, setRef] = useState('');
  const setRepository = useRepositoryField((repository, installationId) =>
    setSource({ repository, installationId })
  );
  const note = manualRunNote(trigger);
  const error = repositoryName(source.repository) ? undefined : 'Enter a repository as owner/name.';

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (run.isPending || !validation.validate({ repository: error }, event.currentTarget)) return;
    const request = {
      name,
      repository: source.repository.trim(),
      ...(source.installationId && { installation_id: source.installationId }),
      ...(ref.trim() && { ref: ref.trim() }),
      ...(draft && { revision: draft }),
    };
    try {
      const job = await run.mutateAsync({ key: key(JSON.stringify(request)), run: request });
      onClose();
      void navigate({ to: '/dashboard/sandbox-jobs/$jobId', params: { jobId: job.id } });
    } catch {
      // Shown in the dialog.
    }
  };
  return (
    <Modal open onClose={() => !run.isPending && onClose()} title={`Run ${name}`}>
      <form noValidate className="flex flex-col gap-4" onSubmit={(event) => void submit(event)}>
        <FormField
          id="sandbox-job-repository"
          label="Repository"
          error={error}
          showError={validation.submitAttempted}
        >
          {(props) => (
            <RepoPicker
              {...props}
              name="repository"
              value={source.repository}
              onChange={setRepository}
            />
          )}
        </FormField>
        <FormField
          id="sandbox-job-ref"
          label="Branch, tag or commit"
          hint="Leave it empty for the repository's default branch."
        >
          {(props) => (
            <input
              {...props}
              value={ref}
              onChange={(event) => setRef(event.target.value)}
              spellCheck={false}
              className={`${FIELD} w-full font-mono`}
            />
          )}
        </FormField>
        {note && <p className="text-sm text-muted-foreground">{note}</p>}
        {run.error && <Alert>{errorMessage(run.error)}</Alert>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" disabled={run.isPending} onClick={onClose}>
            Close
          </Button>
          <Button type="submit" busy={run.isPending}>
            Run job
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function Choice({
  label,
  checked,
  onChange,
  children,
  name,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  children?: ReactNode;
  name?: string;
}) {
  return (
    <div className="flex flex-col gap-3">
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name={name}
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
        />
        {label}
      </label>
      {checked && children && <div className="flex flex-col gap-4 pl-6">{children}</div>}
    </div>
  );
}

/** Sets what starts a saved job: pull requests, pushes and a schedule. */
export function SandboxJobTriggerDialog({
  name,
  trigger: current,
  onClose,
}: {
  name: string;
  trigger: SandboxJobTrigger | null;
  onClose: () => void;
}) {
  // The page reads the trigger again while the dialog is open. Saving starts
  // from what the person saw.
  const [trigger] = useState(current);
  const save = useSetSandboxJobTrigger(name, (stored) => sameTrigger(stored, trigger));
  const confirm = useConfirm();
  const { toast } = useToast();
  const validation = useFormValidation<TriggerField>();
  const [draft, setDraft] = useState(() => draftOfTrigger(trigger));
  const set = (change: Partial<TriggerDraft>) => setDraft((prev) => ({ ...prev, ...change }));
  const setRepository = useRepositoryField((repository, installationId) =>
    set({ repository, installationId })
  );
  const errors = triggerErrors(draft);
  const shown = validation.submitAttempted;
  const next = triggerOfDraft(trigger, draft);
  const kept = otherSettings(next);

  const store = async (value: SandboxJobTrigger | null, title: string) => {
    try {
      await save.mutateAsync(value);
      toast({ kind: 'success', title });
      onClose();
    } catch {
      // Shown in the dialog.
    }
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (save.isPending || !validation.validate(errors, event.currentTarget)) return;
    void store(next, `Saved what starts ${name}`);
  };
  const remove = async () => {
    const ok = await confirm({
      title: `Stop starting ${name} from GitHub?`,
      description:
        'Pull requests, pushes and the schedule no longer start it. The saved job stays, and you can still run it by hand.',
      confirmLabel: 'Stop',
      destructive: true,
    });
    if (ok) await store(null, `GitHub no longer starts ${name}`);
  };
  const field = (id: string, label: string, control: ReactNode, error?: string) => (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {control}
      {shown && error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </div>
  );
  const branch = (
    id: string,
    inputName: string,
    value: string,
    onChange: (value: string) => void,
    error?: string,
    placeholder?: string
  ) => (
    <input
      id={id}
      name={inputName}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      spellCheck={false}
      aria-invalid={shown && error ? true : undefined}
      aria-describedby={shown && error ? `${id}-error` : undefined}
      className={`${FIELD} w-full font-mono`}
    />
  );
  return (
    <Modal
      open
      onClose={() => !save.isPending && onClose()}
      title={`What starts ${name}`}
      width="max-w-lg"
    >
      <form noValidate className="flex flex-col gap-5" onSubmit={submit}>
        <fieldset disabled={save.isPending} className="flex flex-col gap-5">
          <FormField
            id="sandbox-trigger-repository"
            label="Repository"
            error={errors.repository}
            showError={shown}
          >
            {(props) => (
              <RepoPicker
                {...props}
                name="repository"
                value={draft.repository}
                onChange={setRepository}
              />
            )}
          </FormField>
          <Choice
            name="events"
            label="Pull requests"
            checked={draft.pullRequests}
            onChange={(pullRequests) => set({ pullRequests })}
          >
            {field(
              'sandbox-trigger-base',
              'Only into these branches',
              branch(
                'sandbox-trigger-base',
                'base_branches',
                draft.baseBranches,
                (baseBranches) => set({ baseBranches }),
                undefined,
                'Any branch'
              )
            )}
          </Choice>
          <Choice label="Pushes" checked={draft.pushes} onChange={(pushes) => set({ pushes })}>
            {field(
              'sandbox-trigger-push',
              'Branches',
              branch(
                'sandbox-trigger-push',
                'push_branches',
                draft.pushBranches,
                (pushBranches) => set({ pushBranches }),
                errors.push_branches,
                'main, release'
              ),
              errors.push_branches
            )}
          </Choice>
          <Choice
            label="A schedule"
            checked={draft.scheduled}
            onChange={(scheduled) => set({ scheduled })}
          >
            <ScheduleField
              value={draft.cron}
              onChange={(cron) => set({ cron })}
              error={shown ? errors.schedule : undefined}
              timezone={draft.timezone}
            />
            <TimezoneField value={draft.timezone} onChange={(timezone) => set({ timezone })} />
            {field(
              'sandbox-trigger-branch',
              'Branch to test',
              branch(
                'sandbox-trigger-branch',
                'branch',
                draft.scheduleBranch,
                (scheduleBranch) => set({ scheduleBranch }),
                errors.branch
              ),
              errors.branch
            )}
          </Choice>
          {shown && errors.events && <Alert>{errors.events}</Alert>}
          {kept.length > 0 && (
            <p className="text-[13px] text-muted-foreground">
              Kept as it is: {kept.join(', ')}. Change it with{' '}
              <code>gregale sandbox job trigger set</code>.
            </p>
          )}
        </fieldset>
        {save.error && <Alert>{errorMessage(save.error)}</Alert>}
        <div className="flex flex-wrap justify-end gap-2">
          {trigger && (
            <Button
              type="button"
              variant="ghost"
              className="mr-auto"
              disabled={save.isPending}
              onClick={() => void remove()}
            >
              Remove
            </Button>
          )}
          <Button type="button" variant="ghost" disabled={save.isPending} onClick={onClose}>
            Close
          </Button>
          <Button type="submit" busy={save.isPending}>
            Save
          </Button>
        </div>
      </form>
    </Modal>
  );
}
