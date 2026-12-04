import { api, unwrap } from './client';

export const SUPABASE_PREVIEW_TARGET = 'SUPABASE_PREVIEW_TARGET';
export const isSupabaseRef = (value: string) => /^[a-z0-9]{20}$/.test(value);
export const isPublishableKey = (value: string) =>
  /^sb_publishable_[A-Za-z0-9_-]{20,200}$/.test(value);

export async function readSupabasePreview(slug: string) {
  const result = await api.GET('/v1/apps/{slug}/config/revisions', {
    params: { path: { slug }, query: { limit: 1 } },
    cache: 'no-store',
  });
  const history = await unwrap(Promise.resolve(result));
  const ref = result.response.headers.get('X-Gregale-Supabase-Production-Ref') ?? '';
  return {
    supported: result.response.headers.get('X-Gregale-Supabase-Preview-Binding') === 'v1',
    productionRef: isSupabaseRef(ref) ? ref : '',
    revision: history.revisions[0]?.revision ?? 0,
  };
}

export type SupabaseBinding = {
  previewSlug: string;
  previewId: string;
  pr: number;
  revision: number;
  productionRef: string;
  stagingRef: string;
  publishableKey: string;
};

export async function saveSupabasePreview(input: SupabaseBinding) {
  if (
    !isSupabaseRef(input.stagingRef) ||
    !isSupabaseRef(input.productionRef) ||
    input.productionRef === input.stagingRef ||
    !isPublishableKey(input.publishableKey) ||
    !Number.isSafeInteger(input.pr) ||
    input.pr < 1
  ) {
    throw new Error('Choose a different staging project with its publishable key.');
  }
  const refreshed = await readSupabasePreview(input.previewSlug);
  if (
    !refreshed.supported ||
    refreshed.productionRef !== input.productionRef ||
    refreshed.revision !== input.revision
  ) {
    throw new Error('Preview configuration changed. Reload and review before saving.');
  }
  return unwrap(
    api.POST('/v1/apps/{slug}/env/batch', {
      params: { path: { slug: input.previewSlug } },
      body: {
        request_id: crypto.randomUUID(),
        expected_app_id: input.previewId,
        expected_revision: input.revision,
        values: {
          [SUPABASE_PREVIEW_TARGET]: JSON.stringify({
            project_ref: input.stagingRef,
            production_ref: input.productionRef,
            publishable_key: input.publishableKey,
            pr_number: input.pr,
          }),
        },
      },
    })
  );
}
