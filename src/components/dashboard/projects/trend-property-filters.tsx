import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { EventFilters } from '@/lib/api/product-analytics';
import { reportField } from './product-report-controls';

export const maxEventFilters = 10;
const propertyKeyPattern = '[a-z][a-z0-9_]{0,63}';
const maxPropertyValueBytes = 256;

export function TrendFilterList({
  filters,
  onRemove,
}: {
  filters: EventFilters;
  onRemove?: (key: string) => void;
}) {
  return (
    <ul aria-label="Applied property filters" className="flex min-w-0 flex-wrap gap-1.5">
      {Object.entries(filters).map(([key, value]) => (
        <li
          key={key}
          className="flex min-w-0 max-w-full items-center gap-1 rounded-md border border-border px-2 py-1 text-xs"
        >
          <code className="break-all whitespace-pre-wrap">
            {key} = {value === '' ? '""' : value}
          </code>
          {onRemove && (
            <button
              type="button"
              aria-label={`Remove ${key} filter`}
              onClick={() => onRemove(key)}
              className="rounded px-1 text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand"
            >
              ×
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

export function TrendPropertyFilters({
  filters,
  properties,
  onChange,
}: {
  filters: EventFilters;
  properties: string[];
  onChange: (filters: EventFilters) => void;
}) {
  const listId = useId();
  const [key, setKey] = useState('');
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const count = Object.keys(filters).length;

  return (
    <fieldset className="grid min-w-0 gap-2 rounded-lg border border-border px-3 pb-3">
      <legend className="px-1 text-sm font-medium">Event property filters</legend>
      {count > 0 && (
        <TrendFilterList
          filters={filters}
          onRemove={(key) => {
            const remaining = { ...filters };
            delete remaining[key];
            onChange(remaining);
            setError('');
          }}
        />
      )}
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (count >= maxEventFilters && !Object.hasOwn(filters, key)) {
            setError(`Use up to ${maxEventFilters} filters.`);
            return;
          }
          if (new TextEncoder().encode(value).length > maxPropertyValueBytes) {
            setError(`Use a value of at most ${maxPropertyValueBytes} bytes.`);
            return;
          }
          onChange({ ...filters, [key]: value });
          setKey('');
          setValue('');
          setError('');
        }}
      >
        <label className={`${reportField} flex-1 basis-36`}>
          Property key
          <Input
            value={key}
            onChange={(event) => setKey(event.target.value)}
            pattern={propertyKeyPattern}
            required
            maxLength={64}
            list={listId}
            placeholder="format"
            title="Use lowercase letters, digits, and underscores, starting with a letter."
          />
        </label>
        <datalist id={listId}>
          {properties.map((property) => (
            <option key={property} value={property} />
          ))}
        </datalist>
        <label className={`${reportField} flex-1 basis-36`}>
          Exact value
          <Input
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder="csv"
          />
        </label>
        <Button size="sm" variant="outline" type="submit" disabled={!key}>
          Apply filter
        </Button>
      </form>
      {error ? (
        <p role="alert" className="text-xs text-status-critical">
          {error}
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">
          {count >= maxEventFilters
            ? 'Remove a filter to break down results by another property.'
            : 'Events must match every filter. An empty value matches an empty string.'}
        </p>
      )}
    </fieldset>
  );
}
