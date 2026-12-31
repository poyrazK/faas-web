import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { withRouter } from '@/test/router';
import { IDLE_BILLING_CLAIM, IDLE_BILLING_DOC_SLUG } from '@/lib/platform-claims';
import { HowItWorks } from './how-it-works';

it('states the idle billing claim, linked to how pausing works', async () => {
  render(withRouter(<HowItWorks />));
  const claim = await screen.findByRole('link', { name: IDLE_BILLING_CLAIM });
  expect(claim).toHaveAttribute('href', `/docs/${IDLE_BILLING_DOC_SLUG}`);
});
