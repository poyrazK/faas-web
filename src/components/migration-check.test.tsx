import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { MigrationCheck } from './migration-check';

afterEach(cleanup);

function change(label: RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

it('picks the first plan with enough database slots and stops at the ceiling', () => {
  render(<MigrationCheck />);
  const status = screen.getByRole('status');
  expect(status).toHaveTextContent('Hobby · $10/month');
  expect(status).toHaveTextContent('1 of 1 permanent database slots');
  expect(screen.getByRole('link')).toHaveAttribute('href', '/pricing');
  change(/Managed databases/, '3');
  expect(status).toHaveTextContent('Pro · $30/month');
  expect(status).toHaveTextContent('3 of 3');
  change(/Managed databases/, '4');
  expect(status).toHaveTextContent('Scale · $99/month');
  expect(status).toHaveTextContent('4 of 10');
  change(/Managed databases/, '11');
  expect(status).toHaveTextContent('Overage cannot raise those limits');
  expect(screen.getByRole('link')).toHaveAttribute('href', '/docs/plans');
});

it('checks the entered storage peak, both compute allowances and app capacity', () => {
  render(<MigrationCheck />);
  const status = screen.getByRole('status');
  change(/App GB/, '200.01');
  expect(status).toHaveTextContent('less than $0.01');
  change(/App GB/, '240');
  expect(status).toHaveTextContent('Pro · $30/month');
  expect(status).toHaveTextContent(
    'Hobby also has enough capacity with $2 in additional app compute'
  );
  change(/Peak pooled/, '1.5');
  expect(status).toHaveTextContent('would require Postgres overage');
  expect(status).not.toHaveTextContent('Hobby also');
  change(/Postgres CU/, '75.1');
  expect(status).toHaveTextContent('Scale · $99/month');
  change(/Postgres CU/, '201');
  expect(status).toHaveTextContent('No listed plan includes all this usage');
  change(/Postgres CU/, '25');
  change(/Largest app/, '1025');
  expect(status).toHaveTextContent('Scale · $99/month');
  change(/Deployed apps/, '101');
  expect(status).toHaveTextContent('Overage cannot raise those limits');
});

it('removes the plan recommendation on invalid or unsupported inputs', () => {
  render(<MigrationCheck />);
  const status = screen.getByRole('status');
  for (const value of ['', '-1', '0', '1.5']) {
    change(/Managed databases/, value);
    expect(status).toHaveTextContent('whole number');
    expect(status).not.toHaveTextContent('/month');
  }
  change(/Managed databases/, '1');
  fireEvent.click(screen.getByLabelText(/persistent local volumes/));
  expect(status).toHaveTextContent('cannot host this setup');
  expect(screen.getByRole('link')).toHaveAttribute('href', '/docs/migrate-from-railway');
});
