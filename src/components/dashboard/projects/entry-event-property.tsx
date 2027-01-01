import { useId } from 'react';
import { Input } from '@/components/ui/input';
import { useEventTrend, type Scope } from '@/lib/api/product-analytics';
import { reportField } from './product-report-controls';

const propertyKeyPattern = '[a-z][a-z0-9_]{0,63}';
const propertyKey = new RegExp(`^${propertyKeyPattern}$`);

export function validEntryEventProperty(value: string) {
  return value === '' || propertyKey.test(value);
}

export function EntryEventPropertyField({
  scope,
  step,
  label,
  value,
  onChange,
  suggestFromEvent = true,
}: {
  scope: Scope;
  step?: { event: string; where?: Record<string, string> };
  label: string;
  value: string;
  onChange: (value: string) => void;
  suggestFromEvent?: boolean;
}) {
  const list = useId();
  const catalog = useEventTrend(scope, suggestFromEvent ? (step?.event ?? '') : '', 'day', 7);
  const keys = [
    ...new Set([...(catalog.data?.series.property_keys ?? []), ...Object.keys(step?.where ?? {})]),
  ].sort();

  return (
    <label className={reportField}>
      {label}
      <Input
        list={list}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        pattern={propertyKeyPattern}
        maxLength={64}
        placeholder="device"
      />
      <datalist id={list}>
        {keys.map((key) => (
          <option key={key} value={key} />
        ))}
      </datalist>
    </label>
  );
}
