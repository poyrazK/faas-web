import { Button } from '@/components/ui/button';

export function ProjectTimelinePagination({
  label,
  onNewer,
  onOlder,
}: {
  label: string;
  onNewer?: () => void;
  onOlder?: () => void;
}) {
  if (!onNewer && !onOlder) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {onNewer && (
        <Button type="button" variant="outline" size="sm" onClick={onNewer}>
          Newer {label}
        </Button>
      )}
      {onOlder && (
        <Button type="button" variant="outline" size="sm" onClick={onOlder}>
          Older {label}
        </Button>
      )}
    </div>
  );
}
