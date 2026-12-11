import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CurlConverter } from './curl-converter';

afterEach(cleanup);

const code = () => document.querySelector('pre code')?.textContent ?? '';

describe('CurlConverter', () => {
  it('converts the example and switches language', () => {
    render(<CurlConverter initialLanguage="python" />);
    expect(code()).toContain("requests.post('https://api.example.com/v1/orders'");
    fireEvent.click(screen.getByRole('button', { name: /^Go/ }));
    expect(screen.getByRole('button', { name: /^Go/ }).getAttribute('aria-pressed')).toBe('true');
    expect(code()).toContain('http.NewRequest("POST", "https://api.example.com/v1/orders", body)');
    fireEvent.click(screen.getByRole('button', { name: /^JavaScript/ }));
    expect(code()).toContain("const response = await fetch('https://api.example.com/v1/orders', {");
  });

  it('converts what you paste, and lists what it left out', () => {
    render(<CurlConverter initialLanguage="javascript" />);
    const input = screen.getByLabelText('curl command');
    fireEvent.change(input, {
      target: { value: "curl -u ann:pw --proxy http://p:1 'https://x.test/a?b=1'" },
    });
    expect(code()).toContain("Authorization: 'Basic ' + btoa('ann:pw'),");
    expect(
      screen.getByText('--proxy isn’t converted; set it up in your HTTP client.')
    ).toBeTruthy();
  });

  it('explains input it can’t read and loads examples', () => {
    render(<CurlConverter initialLanguage="go" />);
    const input = screen.getByLabelText('curl command');
    fireEvent.change(input, { target: { value: 'wget https://x.test' } });
    expect(screen.getByText('The command should start with curl.')).toBeTruthy();
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(document.querySelector('pre code')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'File upload' }));
    expect(code()).toContain('addFile("file", "report.pdf", "report.pdf", "application/pdf")');
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect((input as HTMLTextAreaElement).value).toBe('');
  });
});
