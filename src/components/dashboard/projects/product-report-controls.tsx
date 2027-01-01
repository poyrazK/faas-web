import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { errorMessage } from '@/lib/api/errors';
import {
  useSaveInsight,
  type ProductReportDefinition,
  type SavedInsight,
  type Scope,
} from '@/lib/api/product-analytics';

export const eventNamePattern = '[a-z][a-z0-9_.\\-]{0,63}';
export const flagKeyPattern = '[a-z][a-z0-9_\\-]{0,63}';
export const flagPrefix = 'flag:';
export const reportPanel =
  'surface flex min-w-0 flex-col gap-4 rounded-2xl border border-border p-5';
export const reportField = 'flex min-w-0 flex-col gap-1.5 text-sm font-medium';

export function SaveProductReport({
  scope,
  definition,
  placeholder,
  onSave,
}: {
  scope: Scope;
  definition: ProductReportDefinition | null;
  placeholder: string;
  onSave: (report: SavedInsight) => void;
}) {
  const [name, setName] = useState('');
  const save = useSaveInsight(scope);
  if (!definition) return null;

  return (
    <form
      className="flex flex-wrap items-end gap-3 border-t border-border pt-4"
      onSubmit={(event) => {
        event.preventDefault();
        const title = name.trim();
        if (!title || save.isPending) return;
        const prefix = definition.kind + '-';
        const slug = title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
          .slice(0, Math.min(56, 64 - prefix.length));
        save.mutate({ ...definition, key: prefix + slug, name: title }, { onSuccess: onSave });
      }}
    >
      <label className={reportField}>
        Report name
        <Input
          required
          maxLength={80}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder={placeholder}
        />
      </label>
      <Button type="submit" size="sm" variant="outline" disabled={!name.trim() || save.isPending}>
        {save.isPending ? 'Saving…' : 'Save report'}
      </Button>
      {save.isError && (
        <p className="w-full text-sm text-status-critical" role="alert">
          {errorMessage(save.error)}
        </p>
      )}
    </form>
  );
}
