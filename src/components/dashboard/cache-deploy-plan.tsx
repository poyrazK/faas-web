import { useId, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { FIELD, Select } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { useCacheDeployPlan, type CacheDeployPlan } from '@/lib/api/cache-refresh';
import { errorMessage } from '@/lib/api/errors';
import type { components } from '@/lib/api/schema';
import { canRefreshOnPublish } from './cache-refresh-dialog';
import { ReleaseChannelPicker } from './release-channel-picker';

type Rule = components['schemas']['EdgeRuleResponse'];

export function CacheDeployPlanDialog({
  slug,
  accountId,
  rules,
  onClose,
}: {
  slug: string;
  accountId: string;
  rules: Rule[];
  onClose: () => void;
}) {
  const { plan, save } = useCacheDeployPlan(slug, accountId);
  const form = useId();
  const available = rules.filter(canRefreshOnPublish);
  return (
    <Modal
      open
      title="Refresh after production deploy"
      onClose={onClose}
      footer={
        <>
          {plan.data?.enabled && (
            <Button
              variant="outline"
              disabled={save.isPending}
              onClick={() => save.mutate({ enabled: false }, { onSuccess: onClose })}
            >
              Turn off
            </Button>
          )}
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button
            type="submit"
            form={form}
            disabled={!plan.data || save.isPending || !available.length}
          >
            {save.isPending ? 'Saving…' : 'Save plan'}
          </Button>
        </>
      }
    >
      {plan.isPending && <p role="status">Reading the saved plan…</p>}
      {plan.isError && <p role="alert">{errorMessage(plan.error)}</p>}
      {save.isError && <p role="alert">{errorMessage(save.error)}</p>}
      {plan.data && (
        <CacheDeployPlanForm
          form={form}
          plan={plan.data}
          rules={available}
          onSubmit={(body) => save.mutate(body, { onSuccess: onClose })}
        />
      )}
    </Modal>
  );
}

function CacheDeployPlanForm({
  form,
  plan,
  rules,
  onSubmit,
}: {
  form: string;
  plan: CacheDeployPlan;
  rules: Rule[];
  onSubmit: (plan: CacheDeployPlan) => void;
}) {
  const hostId = useId();
  const [host, setHost] = useState(plan.host ?? '');
  const [selected, setSelected] = useState(plan.rule_ids ?? []);
  const [allowWake, setAllowWake] = useState(plan.allow_wake ?? false);
  const [refillAfterWake, setRefillAfterWake] = useState(plan.refill_after_wake ?? false);
  const [retainPrevious, setRetainPrevious] = useState(plan.retain_previous ?? false);
  const [canaryPolicy, setCanaryPolicy] = useState<
    CacheDeployPlan['canary_preparation_policy'] | ''
  >(plan.canary_preparation_policy ?? '');
  const canaryPolicyId = useId();
  const [channels, setChannels] = useState(plan.notification_channel_ids ?? []);
  const [validation, setValidation] = useState('');
  const selectedRules = selected.flatMap((id) => rules.filter((rule) => rule.id === id));
  const paths = new Set(selectedRules.map((rule) => rule.match_path));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (paths.size < 1 || paths.size > 5 || paths.size !== selectedRules.length) {
      setValidation('Select one to five rules for distinct GET paths.');
      return;
    }
    onSubmit({
      enabled: true,
      host: host.trim() || undefined,
      rule_ids: selectedRules.map((rule) => rule.id),
      allow_wake: allowWake,
      retain_previous: retainPrevious,
      refill_after_wake: refillAfterWake,
      ...(canaryPolicy ? { canary_preparation_policy: canaryPolicy } : {}),
      notification_channel_ids: channels.length ? channels : undefined,
    });
  }

  return (
    <form id={form} onSubmit={submit} className="space-y-4 text-sm">
      <p className="text-muted-foreground">
        Gregale refreshes these responses once the new deployment receives all production traffic.
      </p>
      <div>
        <label htmlFor={hostId} className="block font-medium">
          Production hostname
        </label>
        <input
          id={hostId}
          className={FIELD}
          placeholder="App’s Gregale hostname"
          value={host}
          maxLength={253}
          onChange={(event) => setHost(event.target.value)}
        />
      </div>
      <fieldset className="space-y-2">
        <legend className="font-medium">GET routes</legend>
        {selectedRules.length < selected.length && (
          <p className="text-muted-foreground">
            Some saved rules have changed. Review this selection before saving.
          </p>
        )}
        {rules.length === 0 && (
          <p className="text-muted-foreground">
            Add an exact public GET cache rule to set up a plan.
          </p>
        )}
        {rules.map((rule) => (
          <label key={rule.id} className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={selected.includes(rule.id)}
              onChange={(event) => {
                const checked = event.target.checked;
                setValidation('');
                setSelected((previous) =>
                  checked ? [...previous, rule.id] : previous.filter((id) => id !== rule.id)
                );
              }}
            />
            <code>{rule.match_path}</code>
            <span className="text-xs text-muted-foreground">{rule.match_host}</span>
          </label>
        ))}
        {validation && <p role="alert">{validation}</p>}
      </fieldset>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={allowWake}
          onChange={(event) => setAllowWake(event.target.checked)}
        />
        Allow a wake when no promoted instance is running
      </label>
      <label className="flex items-start gap-2">
        <input
          type="checkbox"
          className="mt-1"
          checked={refillAfterWake}
          onChange={(event) => setRefillAfterWake(event.target.checked)}
        />
        <span>
          Refresh hot routes after a wake
          <span className="block text-xs text-muted-foreground">
            Refill missing or nearly expired responses while a production instance is already awake.
          </span>
        </span>
      </label>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={retainPrevious}
          onChange={(event) => setRetainPrevious(event.target.checked)}
        />
        Keep an eligible previous snapshot for undo
      </label>
      <div className="space-y-1">
        <label htmlFor={canaryPolicyId} className="block font-medium">
          Final canary step
        </label>
        <Select
          id={canaryPolicyId}
          value={canaryPolicy}
          onChange={(event) => {
            const value = event.target.value;
            setCanaryPolicy(value === 'hold' || value === 'regular_refresh' ? value : '');
          }}
        >
          <option value="">Refresh after reaching 100%</option>
          <option value="hold">Prepare before 100% and hold the split if preparation fails</option>
          <option value="regular_refresh">
            Prepare before 100% and continue if preparation fails
          </option>
        </Select>
        <p className="text-xs text-muted-foreground">
          Gregale can prepare the saved GET routes once the final rollout checks pass.
        </p>
      </div>
      <ReleaseChannelPicker
        idPrefix={form}
        legend="Notify on cache refresh failures or canary holds"
        value={channels}
        onChange={setChannels}
        valueBy="id"
      />
    </form>
  );
}
