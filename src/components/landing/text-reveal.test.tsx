import { act } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { TextReveal } from './text-reveal';

it('keeps the prerendered heading when a reader requests reduced motion', async () => {
  const element = <TextReveal segments={[{ text: 'Read the docs' }]} />;
  const host = document.createElement('div');
  host.innerHTML = renderToString(element);
  const heading = host.querySelector('h2');
  const match = window.matchMedia;
  const media = vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
    ...match(query),
    matches: query === '(prefers-reduced-motion: reduce)',
  }));
  const onRecoverableError = vi.fn();
  let root: ReturnType<typeof hydrateRoot> | undefined;
  try {
    await act(async () => {
      root = hydrateRoot(host, element, { onRecoverableError });
    });
    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(host.querySelector('h2')).toBe(heading);
    expect(heading).toHaveTextContent('Read the docs');
    expect(heading?.querySelector('[style*="opacity"]')).toBeNull();
  } finally {
    act(() => root?.unmount());
    media.mockRestore();
  }
});
