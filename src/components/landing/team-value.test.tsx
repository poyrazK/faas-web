import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { withRouter } from '@/test/router';
import { TeamValue } from './team-value';

it('gives a team four reasons, each linked to its docs page', async () => {
  render(withRouter(<TeamValue />));
  const section = await screen.findByRole('region', { name: /For teams that ship a product/ });
  const hrefs = within(section)
    .getAllByRole('link')
    .map((link) => link.getAttribute('href'));
  for (const slug of ['postgres', 'rollouts', 'security', 'preview-environments']) {
    expect(hrefs).toContain(`/docs/${slug}`);
  }
});
