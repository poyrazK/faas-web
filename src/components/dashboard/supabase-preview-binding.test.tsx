import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { spyApi } from '@/test/api';
import { SupabasePreviewBinding } from './supabase-preview-binding';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: ReactNode }) => <a href="#fixture">{children}</a>,
}));

const prod = 'p'.repeat(20);
const staging = 's'.repeat(20);
const key = 'sb_publishable_' + 'k'.repeat(25);
const id = '00000000-0000-4000-8000-000000000001';

function stubHistory(capability: boolean, ref = prod, revision = 7) {
  return spyApi('GET').mockImplementation(
    async () =>
      ({
        data: { revisions: [{ revision }] },
        response: new Response(null, {
          headers: {
            ...(capability && { 'X-Gregale-Supabase-Preview-Binding': 'v1' }),
            ...(ref && { 'X-Gregale-Supabase-Production-Ref': ref }),
          },
        }),
      }) as never
  );
}

function mount() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <SupabasePreviewBinding slug="pr-42-checkout" id={id} pr={42} />
    </QueryClientProvider>
  );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Supabase preview binding', () => {
  it('does not offer writes on an older API without the guard', async () => {
    const get = stubHistory(false);
    const post = spyApi('POST');
    mount();
    await waitFor(() => expect(get).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: 'Bind to this preview' })).not.toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('fails closed when production is unknown', async () => {
    stubHistory(true, '');
    mount();
    expect(await screen.findByText(/could not confirm production/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Bind to this preview' })).not.toBeInTheDocument();
  });

  it('blocks the observed production ref and secret keys', async () => {
    stubHistory(true);
    const post = spyApi('POST');
    const user = userEvent.setup();
    mount();
    const ref = await screen.findByLabelText('Staging project ref');
    const pub = screen.getByLabelText('Staging publishable key');
    await user.type(ref, prod);
    await user.type(pub, key);
    expect(screen.getByRole('alert')).toHaveTextContent('Production project blocked');
    expect(screen.getByRole('button', { name: 'Bind to this preview' })).toBeDisabled();
    await user.clear(ref);
    await user.type(ref, staging);
    await user.clear(pub);
    await user.type(pub, 'sb_secret_' + 'x'.repeat(25));
    expect(screen.getByRole('button', { name: 'Bind to this preview' })).toBeDisabled();
    expect(post).not.toHaveBeenCalled();
  });

  it('saves one reviewed preview target, not shared scope or production', async () => {
    const get = stubHistory(true);
    const post = spyApi('POST').mockResolvedValue({
      data: { app_id: id, scope: 'default', updated_keys: ['SUPABASE_PREVIEW_TARGET'] },
      response: new Response(null),
    } as never);
    const user = userEvent.setup();
    mount();
    await user.type(await screen.findByLabelText('Staging project ref'), staging);
    await user.type(screen.getByLabelText('Staging publishable key'), key);
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: 'Bind to this preview' }));
    expect(await screen.findByText(/Rebuild the preview before verifying/)).toBeInTheDocument();
    expect(get).toHaveBeenCalledTimes(3);
    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith('/v1/apps/{slug}/env/batch', {
      params: { path: { slug: 'pr-42-checkout' } },
      body: {
        request_id: expect.any(String),
        expected_app_id: id,
        expected_revision: 7,
        values: {
          SUPABASE_PREVIEW_TARGET: JSON.stringify({
            project_ref: staging,
            production_ref: prod,
            publishable_key: key,
            pr_number: 42,
          }),
        },
      },
    });
  });

  it('refuses a stale starting configuration before sending a write', async () => {
    const get = stubHistory(true);
    const post = spyApi('POST');
    const user = userEvent.setup();
    mount();
    await user.type(await screen.findByLabelText('Staging project ref'), staging);
    await user.type(screen.getByLabelText('Staging publishable key'), key);
    await user.click(screen.getByRole('checkbox'));
    get.mockResolvedValueOnce({
      data: { revisions: [{ revision: 8 }] },
      response: new Response(null, {
        headers: {
          'X-Gregale-Supabase-Preview-Binding': 'v1',
          'X-Gregale-Supabase-Production-Ref': prod,
        },
      }),
    } as never);
    await user.click(screen.getByRole('button', { name: 'Bind to this preview' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('configuration changed');
    expect(post).not.toHaveBeenCalled();
  });
});
