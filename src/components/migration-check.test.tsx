import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { MigrationCheck } from './migration-check';

afterEach(cleanup);

function change(label: RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

it('counts the permanent copy once and stops at the database ceiling', () => {
  render(<MigrationCheck />);
  const status = screen.getByRole('status');
  expect(status).toHaveTextContent('Pro · $30/month');
  expect(status).toHaveTextContent('2 of 3 permanent database slots');
  expect(screen.getByRole('link')).toHaveAttribute('href', '/pricing');
  const reserve = screen.getByLabelText(/Reserve one/);
  fireEvent.click(reserve);
  expect(status).toHaveTextContent('Hobby · $10/month');
  change(/Databases before/, '3');
  expect(status).toHaveTextContent('3 of 3');
  fireEvent.click(reserve);
  expect(status).toHaveTextContent('Scale · $99/month');
  expect(status).toHaveTextContent('4 of 10');
  change(/Databases before/, '10');
  expect(status).toHaveTextContent('Overage cannot raise those limits');
  expect(screen.getByRole('link')).toHaveAttribute('href', '/docs/plans');
});

it('checks the entered storage peak, both compute allowances and app capacity', () => {
  render(<MigrationCheck />);
  fireEvent.click(screen.getByLabelText(/Reserve one/));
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
    change(/Databases before/, value);
    expect(status).toHaveTextContent('whole number');
    expect(status).not.toHaveTextContent('/month');
  }
  change(/Databases before/, '1');
  fireEvent.click(screen.getByLabelText(/persistent local volumes/));
  expect(status).toHaveTextContent('cannot host this setup');
  expect(screen.getByRole('link')).toHaveAttribute('href', '/docs/migrate-from-railway');
});
