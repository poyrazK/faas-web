import { CopyIconButton } from '@/components/ui/copy-button';

/** A code block with a copy control, sized for the platform table. */
export function CronCode({ code, label }: { code: string; label: string }) {
  return (
    <div className="flex items-start gap-2 rounded-lg bg-muted px-3 py-2">
      <pre className="min-w-0 flex-1 overflow-x-auto whitespace-pre font-mono text-[13px] leading-relaxed">
        <code>{code}</code>
      </pre>
      <CopyIconButton text={code} label={label} />
    </div>
  );
}
