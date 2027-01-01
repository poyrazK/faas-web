import { GlimmProvider } from 'glimm/react';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { withRouter } from '@/test/router';
import { Pricing } from './pricing';

function renderPricing() {
  return render(
    withRouter(
      <GlimmProvider palette="lagoon">
        <Pricing />
      </GlimmProvider>
    )
  );
}

describe('pricing', () => {
  it('gives every paid plan its own button and keeps Free as one line', async () => {
    renderPricing();
    const pricing = await screen.findByRole('region', { name: 'Plans and pricing' });
    const links = within(pricing);
    for (const plan of ['Hobby', 'Pro', 'Scale']) {
      const href = links.getByRole('link', { name: `Choose ${plan}` }).getAttribute('href')!;
      const url = new URL(href, 'https://gregale.dev');
      expect(url.pathname).toBe('/signup');
      expect(url.searchParams.get('next')).toBe('/dashboard/plans');
    }
    const free = within(links.getByRole('article', { name: 'Free' }));
    expect(free.getByRole('link', { name: 'Try it on Free' })).toHaveAttribute('href', '/signup');
    expect(free.getByRole('link', { name: 'See what fits' })).toHaveAttribute(
      'href',
      '/pricing#free-api-compute'
    );
  });

  it('links a founder, console plans and the billing guide', async () => {
    renderPricing();
    const pricing = await screen.findByRole('region', { name: 'Plans and pricing' });
    expect(pricing).toHaveAttribute('id', 'pricing');
    const links = within(pricing);
    expect(links.getByRole('link', { name: 'Talk to a founder' })).toHaveAttribute(
      'href',
      '/contact'
    );
    expect(links.getByRole('link', { name: 'Change plan in the console' })).toHaveAttribute(
      'href',
      '/dashboard/plans'
    );
    expect(links.getByRole('link', { name: 'Plan limits and billing details' })).toHaveAttribute(
      'href',
      '/docs/plans'
    );
    expect(pricing).toHaveTextContent(/prices are in USD per month before tax/i);
    expect(pricing).toHaveTextContent('$0.05 per GB-RAM-hour');
  });

  it('shows catalog prices and every plan limit in the accessibility tree', async () => {
    renderPricing();
    const pricing = await screen.findByRole('region', { name: 'Plans and pricing' });
    const cards = within(pricing).getAllByRole('article');
    const labels = [
      'Team members',
      'Deployed apps',
      'PR preview environments',
      'Developer apps',
      'Concurrent instances / app',
      'RAM / app',
      'Included GB-RAM-hours',
      'Postgres databases',
      'Database awake / day',
      'Postgres storage',
      'App layer',
      'Idle timeout',
      'Max request timeout',
    ];
    const expected = [
      {
        name: 'Hobby',
        price: '$10',
        limits: [
          '10',
          '5',
          '2',
          '2',
          '2',
          '512 MB',
          '200',
          '1',
          '3 hours',
          '1 GiB',
          '512 MB',
          '1m',
          '1m',
        ],
      },
      {
        name: 'Pro',
        price: '$30',
        limits: [
          '50',
          '25',
          '5',
          '5',
          '5',
          '1024 MB',
          '1000',
          '3',
          '10 hours',
          '5 GiB',
          '1024 MB',
          '5m',
          '5m',
        ],
      },
      {
        name: 'Scale',
        price: '$99',
        limits: [
          '200',
          '100',
          '20',
          '10',
          '20',
          '2048 MB',
          '3000',
          '10',
          '24 hours',
          '20 GiB',
          '2048 MB',
          '10m',
          '15m',
        ],
      },
    ];
    expect(cards).toHaveLength(4);
    expect(cards[3]).toHaveAttribute('aria-label', 'Free');
    expect(cards[3]).toHaveTextContent(
      /Free, \$0\..*One app with 256 MB of memory and 20 GB-RAM-hours a month/
    );
    expected.forEach((plan, index) => {
      const card = cards[index];
      expect(card).toHaveAttribute('aria-label', plan.name);
      expect(within(card).getByText(plan.price)).toBeInTheDocument();
      labels.forEach((label, limitIndex) => {
        expect(within(card).getByText(label).nextElementSibling?.textContent).toBe(
          plan.limits[limitIndex]
        );
      });
    });
    expect(pricing).toHaveTextContent('$0.05 per GB-RAM-hour');
    expect(pricing).toHaveTextContent('Database hours are for one small database.');
    expect(pricing).not.toHaveTextContent(/1M invocations|€|US\$|Enterprise/);
  });
});
