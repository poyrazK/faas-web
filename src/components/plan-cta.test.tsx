import { GlimmProvider } from 'glimm/react';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { withRouter } from '@/test/router';
import { PlanCta } from './plan-cta';

describe('PlanCta', () => {
  it('names the team plan with its catalog price and links the next steps', async () => {
    render(
      withRouter(
        <GlimmProvider palette="lagoon">
          <PlanCta lead="This is included on every paid plan." />
        </GlimmProvider>
      )
    );
    const box = await screen.findByRole('complementary', { name: 'Plans' });
    expect(box).toHaveTextContent('This is included on every paid plan.');
    expect(box).toHaveTextContent(
      'In production we recommend Pro: $30 a month for up to 50 people, with no charge per person. It holds up to 25 apps with 1 GB of memory each, 3 Postgres databases and 5 pull request previews at a time.'
    );
    const links = within(box);
    expect(links.getByRole('link', { name: 'Get started' })).toHaveAttribute('href', '/signup');
    expect(links.getByRole('link', { name: 'Compare plans' })).toHaveAttribute('href', '/pricing');
    expect(links.getByRole('link', { name: 'Talk to a founder' })).toHaveAttribute(
      'href',
      '/contact'
    );
  });
});
