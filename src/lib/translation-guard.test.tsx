import { beforeEach, describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { installTranslationGuard } from './translation-guard';

/** What Google Translate does: `<font><font>…</font></font>` in place of each text node. */
function translate(root: Node) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  while (walker.nextNode()) {
    const text = walker.currentNode as Text;
    if (!text.parentElement?.closest('font')) texts.push(text);
  }
  for (const text of texts) {
    const font = document.createElement('font');
    font.appendChild(document.createElement('font')).textContent = `[${text.data}]`;
    text.parentNode!.insertBefore(font, text);
    text.remove();
  }
}
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve)));

function outsider() {
  const parent = document.createElement('div');
  return () => parent.removeChild(document.createTextNode('stray'));
}

// Runs first: the guard stays strict until it has seen a translation.
it('still rejects a wrong removeChild on an untranslated page', () => {
  installTranslationGuard();
  expect(outsider()).toThrow();
});

function Page() {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('Building');
  const [note, setNote] = useState(true);
  return (
    <main>
      <Button busy={busy} onClick={() => setBusy(true)}>
        <svg />
        Connect GitHub
      </Button>
      <p data-testid="status">
        Status: {status} {note && 'please wait'}
        <b>end</b>
      </p>
      <button data-testid="next" onClick={() => setStatus('Live')} />
      <button data-testid="note" onClick={() => setNote((on) => !on)} />
    </main>
  );
}

describe('on a translated page', () => {
  beforeEach(async () => {
    installTranslationGuard();
    const { container } = render(<Page />);
    translate(container);
    await settle();
  });

  it('survives a translated button going busy, without leaving its old label', () => {
    fireEvent.click(screen.getByText('[Connect GitHub]'));
    const button = screen.getByText('Working…').closest('button')!;
    expect(button).toHaveTextContent('Connect GitHubWorking…');
  });

  it('shows text that changes after translation', async () => {
    fireEvent.click(screen.getByTestId('next'));
    await settle();
    expect(screen.getByTestId('status')).toHaveTextContent('[Status: ]Live[ ][please wait][end]');
  });

  it('removes and re-inserts translated text in its place', () => {
    fireEvent.click(screen.getByTestId('note'));
    expect(screen.getByTestId('status')).toHaveTextContent('[Status: ][Building][ ][end]');
    fireEvent.click(screen.getByTestId('note'));
    expect(screen.getByTestId('status')).toHaveTextContent(
      '[Status: ][Building][ ]please wait[end]'
    );
  });
});
