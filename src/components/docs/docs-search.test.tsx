import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { withRouter } from '@/test/router';
import { DocsSearch } from './docs-search';

// The box loads its index on first focus. Warming the module here keeps the
// first test from spending its findBy budget on reading 129 guides.
await import('@/lib/docs-search');

describe('docs search', () => {
  it('opens with the keyboard and finds article content', async () => {
    const user = userEvent.setup();
    render(withRouter(<DocsSearch />));
    const input = await screen.findByRole('searchbox');
    await user.keyboard('/');
    expect(input).toHaveFocus();
    await user.type(input, 'source_ref_unavailable');
    const result = await screen.findByRole('link', { name: /Deploy a GitHub source ref/ });
    expect(result).toHaveAttribute('href', '/docs/deploy-from-source');
    await user.keyboard('{ArrowDown}');
    expect(result).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(input).toHaveFocus();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
  it('supports backward navigation and dismisses on outside focus', async () => {
    const user = userEvent.setup();
    render(
      withRouter(
        <>
          <DocsSearch />
          <button>Outside</button>
        </>
      )
    );
    const input = await screen.findByRole('searchbox');
    await user.type(input, 'deploy');
    const links = await within(screen.getByRole('search')).findAllByRole('link');
    await user.keyboard('{ArrowUp}');
    expect(links.at(-1)).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Outside' }));
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
  it('provides an empty state and clears the query', async () => {
    const user = userEvent.setup();
    render(withRouter(<DocsSearch />));
    const input = await screen.findByRole('searchbox');
    await user.type(input, 'qzzzx-unfindable');
    expect(await screen.findByText('No matching guides')).toHaveAttribute('role', 'status');
    await user.click(screen.getByRole('button', { name: 'Clear documentation search' }));
    expect(input).toHaveValue('');
    expect(input).toHaveFocus();
  });
});
