import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { useReduceAgentAccess, type AgentConnection } from '@/lib/api/agents';
import { errorMessage } from '@/lib/api/errors';
import { agentName } from '@/lib/agents';

export function ReduceAccessDialog({
  agent,
  access,
  onClose,
}: {
  agent: AgentConnection;
  access: NonNullable<AgentConnection['access_reduction']>;
  onClose: () => void;
}) {
  const projects = access.projects ?? [];
  const [keep, setKeep] = useState(() => new Set(projects.map((p) => p.id)));
  const [inspect, setInspect] = useState(false);
  const [error, setError] = useState<string>();
  const mutation = useReduceAgentAccess(agent.id);
  const { toast } = useToast();
  const changedProjects = keep.size !== projects.length;
  const valid = (inspect || changedProjects) && (!changedProjects || keep.size > 0);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!valid || mutation.isPending) return;
    setError(undefined);
    try {
      await mutation.mutateAsync({
        ...(inspect ? { inspect_only: true } : {}),
        ...(changedProjects ? { keep_projects: [...keep] } : {}),
      });
      toast({ kind: 'success', title: 'Agent access reduced' });
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <Modal
      open
      onClose={() => !mutation.isPending && onClose()}
      title="Reduce access"
      description={`${agentName(agent)} stays connected. Adding access again requires a new sign-in.`}
    >
      <form className="flex flex-col gap-4" onSubmit={(event) => void submit(event)}>
        {access.can_switch_to_inspect_only && (
          <label className="flex items-start gap-2">
            <input
              className="mt-1 accent-[var(--brand)]"
              type="checkbox"
              checked={inspect}
              disabled={mutation.isPending}
              onChange={(event) => setInspect(event.currentTarget.checked)}
            />
            <span className="flex flex-col gap-1">
              <span className="text-sm font-medium">Switch to Inspect only</span>
              <span className="text-xs text-muted-foreground">
                Keep read access. Remove deployment and management permissions.
              </span>
            </span>
          </label>
        )}
        {projects.length > 1 && (
          <fieldset disabled={mutation.isPending} className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">Keep access to</legend>
            {projects.map((project) => (
              <label key={project.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="accent-[var(--brand)]"
                  checked={keep.has(project.id)}
                  onChange={(event) => {
                    const checked = event.currentTarget.checked;
                    setKeep((current) => {
                      const next = new Set(current);
                      if (checked) next.add(project.id);
                      else next.delete(project.id);
                      return next;
                    });
                  }}
                />
                {project.slug}
              </label>
            ))}
            {keep.size === 0 && (
              <p className="text-xs text-muted-foreground">
                Keep at least one project, or disconnect the agent to remove all access.
              </p>
            )}
          </fieldset>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" disabled={!valid || mutation.isPending}>
            {mutation.isPending ? 'Saving…' : 'Reduce access'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
