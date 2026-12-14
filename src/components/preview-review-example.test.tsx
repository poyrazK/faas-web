import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { PreviewReviewExample } from './preview-review-example';

afterEach(cleanup);

it('distinguishes a stale URL, a matching build and a skipped bot PR', () => {
  render(<PreviewReviewExample />);
  const result = screen.getByRole('status');
  const url = 'pr-42-shop-api.gregale.app';
  expect(result).toHaveTextContent(url);
  expect(result).toHaveTextContent('a5e129b');
  expect(result).toHaveTextContent('Wait for the new build');

  const current = screen.getByRole('button', { name: 'Current build' });
  fireEvent.click(current);
  expect(current).toHaveAttribute('aria-pressed', 'true');
  expect(result).toHaveTextContent(url);
  expect(screen.getAllByText('f72c410')).toHaveLength(2);
  expect(result).toHaveTextContent('Ready for human review');
  expect(result).toHaveTextContent('production job still needs its own approval');

  fireEvent.click(screen.getByRole('button', { name: 'Bot PR skipped' }));
  expect(current).toHaveAttribute('aria-pressed', 'false');
  expect(result).not.toHaveTextContent(url);
  expect(result).toHaveTextContent('No preview to review');
});
