import { useState, type FormEvent } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { ApiError } from '@/lib/api/errors';
import {
  isPublishableKey,
  isSupabaseRef,
  readSupabasePreview,
  saveSupabasePreview,
} from '@/lib/api/supabase-preview';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export function SupabasePreviewBinding({ slug, id, pr }: { slug: string; id: string; pr: number }) {
  const config = useQuery({
    queryKey: ['supabase-preview-binding', id, slug],
    queryFn: () => readSupabasePreview(slug),
    retry: false,
    staleTime: 0,
  });
  const [ref, setRef] = useState('');
  const [key, setKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState('');
  const [error, setError] = useState('');
  const [review, setReview] = useState(false);
  const observed = config.data;
  if (!observed?.supported) return null;
  const same = ref.trim() === observed.productionRef;
  const canSave =
    Boolean(observed.productionRef) &&
    !same &&
    isSupabaseRef(ref.trim()) &&
    isPublishableKey(key.trim()) &&
    !saving;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!observed || !canSave || !review) return;
    const stagingRef = ref.trim();
    setSaving(true);
    setError('');
    setSaved('');
    try {
      const receipt = await saveSupabasePreview({
        previewSlug: slug,
        previewId: id,
        pr,
        revision: observed.revision,
        productionRef: observed.productionRef,
        stagingRef,
        publishableKey: key.trim(),
      });
      if (
        receipt.app_id !== id ||
        receipt.scope !== 'default' ||
        !receipt.updated_keys.includes('SUPABASE_PREVIEW_TARGET')
      ) {
        throw new Error(
          'The server returned a different target. Check the preview before retrying.'
        );
      }
      setSaved(stagingRef);
      setKey('');
      setReview(false);
      await config.refetch();
    } catch (failure) {
      setError(
        failure instanceof ApiError
          ? failure.problem.detail || failure.message
          : failure instanceof Error
            ? failure.message
            : 'Could not save the preview binding.'
      );
      await config.refetch();
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="border-t border-border pt-4" aria-label="Supabase staging connection">
      <h4 className="font-medium">Connect a Supabase staging project</h4>
      <p className="mt-1 text-muted-foreground">
        Bind a disposable project or branch to PR #{pr} only. This does not copy data, create a
        Supabase project, or deploy code.
      </p>
      {!observed.productionRef ? (
        <p role="status" className="mt-2 text-muted-foreground">
          Gregale could not confirm production. This flow needs a readable canonical
          <code> SUPABASE_URL </code> on the parent app before it can save a staging binding.
        </p>
      ) : (
        <form className="mt-3 flex flex-col gap-3" onSubmit={(event) => void onSubmit(event)}>
          <p className="text-muted-foreground">
            Production project: <code className="text-foreground">{observed.productionRef}</code>
          </p>
          <label className="flex flex-col gap-1">
            Staging project ref
            <Input
              autoComplete="off"
              spellCheck={false}
              value={ref}
              onChange={(event) => {
                setRef(event.target.value);
                setReview(false);
              }}
              disabled={saving}
            />
          </label>
          {same && <p role="alert">Production project blocked. Use a different staging project.</p>}
          <label className="flex flex-col gap-1">
            Staging publishable key
            <Input
              autoComplete="off"
              spellCheck={false}
              value={key}
              onChange={(event) => {
                setKey(event.target.value);
                setReview(false);
              }}
              disabled={saving}
            />
          </label>
          <p className="text-muted-foreground">
            Use the staging project’s <code>sb_publishable_</code> key, never a service-role key or
            database password. Your preview code must read <code>SUPABASE_PREVIEW_TARGET</code>.
          </p>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={review}
              onChange={(event) => setReview(event.target.checked)}
              disabled={!canSave}
            />
            This is a disposable project or branch, without customer data.
          </label>
          <Button type="submit" className="w-fit" disabled={!canSave || !review}>
            {saving ? 'Saving…' : 'Bind to this preview'}
          </Button>
          {error && <p role="alert">{error}</p>}
          {saved && (
            <p role="status">
              Saved {saved} for {slug}. Rebuild the preview before verifying.
            </p>
          )}
        </form>
      )}
      <Link
        to="/articles/$slug"
        params={{ slug: 'fastapi-pr-preview-supabase-branch' }}
        hash="bind-a-staging-project-to-one-preview"
        className="mt-3 inline-block text-brand underline underline-offset-4"
      >
        Set up and verify the preview fixture
      </Link>
    </section>
  );
}
