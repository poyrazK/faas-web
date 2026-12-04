import { useState } from 'react';
import { useRouter } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { CopyMorph, useCopy } from '@/components/ui/copy-button';
import { Input } from '@/components/ui/input';
import type {
  PinnedProjectReleaseReview,
  ProjectActivationScope,
} from '@/lib/api/project-release-activations';
import { cliProjectReleaseReviewCommand } from '@/lib/cli-commands';

export function ProjectReleaseReviewCopyActions({
  scope,
  review,
}: {
  scope: ProjectActivationScope;
  review: PinnedProjectReleaseReview;
}) {
  const router = useRouter();
  function reviewLink() {
    const { href } = router.buildLocation({
      to: '/dashboard/projects/$projectSlug',
      params: { projectSlug: scope.slug },
      search: {
        tab: 'releases',
        env: scope.environment === 'production' ? undefined : scope.environment,
        projectReviewActivation: review.activation,
        projectReviewThrough: review.through,
        projectReviewKind: review.kind,
        projectReviewWorkspace: review.org ? `org:${review.org}` : 'personal',
      },
    });
    return new URL(href, window.location.origin).href;
  }
  return (
    <div className="flex flex-wrap items-start gap-2">
      <ReviewCopyButton label="review link" value={reviewLink} />
      <ReviewCopyButton
        label="CLI command"
        value={() => cliProjectReleaseReviewCommand(scope.slug, scope.environment, review)}
      />
    </div>
  );
}

function ReviewCopyButton({
  label,
  value,
}: {
  label: 'review link' | 'CLI command';
  value: () => string;
}) {
  const { copy, copied } = useCopy();
  const [manual, setManual] = useState<string>();
  return (
    <div className="flex w-fit min-w-0 flex-col gap-1">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={async () => {
          const text = value();
          setManual((await copy(text)) ? undefined : text);
        }}
      >
        <CopyMorph copied={copied} />
        <span aria-live="polite">{copied ? 'Copied' : `Copy ${label}`}</span>
      </Button>
      {manual ? (
        <label className="flex min-w-0 flex-col gap-1 text-xs">
          {label === 'review link' ? 'Review link' : label}
          <Input readOnly value={manual} onFocus={(event) => event.target.select()} />
        </label>
      ) : null}
    </div>
  );
}
