import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { withRouter } from '@/test/router';
import { extractHeadings } from '@/lib/doc-markdown';
import { docSource } from '@/lib/docs-content';
import { findDoc } from '@/lib/docs-manifest';
import { FEATURES, findFeature } from '@/lib/features';
import { FeatureExplorer } from './feature-explorer';
import { GROUPS } from './feature-groups';

function renderFeatures() {
  return render(withRouter(<FeatureExplorer />));
}

describe('feature explorer', () => {
  it('starts with hosting and a matching source-deployment guide', async () => {
    renderFeatures();
    const region = await screen.findByRole('region', {
      name: /explore the pieces of your backend/i,
    });
    expect(region).toHaveAttribute('id', 'why');
    expect(within(region).getByRole('tab', { name: /hosting/i })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    expect(within(region).getByRole('tab', { name: 'Source deploys' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    const detail = within(region).getByRole('tabpanel', { name: 'Source deploys' });
    expect(within(detail).getByRole('link', { name: /read the guide/i })).toHaveAttribute(
      'href',
      '/docs/deploy-from-github'
    );
  });

  it('changes the explanation and guide when a feature is clicked', async () => {
    const user = userEvent.setup();
    renderFeatures();
    const scale = await screen.findByRole('tab', { name: 'Scale to zero' });
    await user.click(scale);
    expect(scale).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Source deploys' })).toHaveAttribute(
      'aria-selected',
      'false'
    );
    const detail = screen.getByRole('tabpanel', { name: 'Scale to zero' });
    expect(detail).toHaveTextContent(/first request waits/i);
    expect(within(detail).getByRole('link', { name: /read the guide/i })).toHaveAttribute(
      'href',
      '/docs/scale-to-zero'
    );
  });

  it('brings the explanation into view when it is below or above the screen', async () => {
    const user = userEvent.setup();
    renderFeatures();
    await screen.findByRole('tab', { name: 'Source deploys' });
    const detail = screen.getByRole('tabpanel', { name: 'Source deploys' });
    const scroll = vi.fn();
    detail.scrollIntoView = scroll;
    const top = vi.spyOn(detail, 'getBoundingClientRect');

    top.mockReturnValue({ ...new DOMRect(), top: 100 });
    await user.click(screen.getByRole('tab', { name: 'Functions' }));
    expect(scroll).not.toHaveBeenCalled();

    top.mockReturnValue({ ...new DOMRect(), top: window.innerHeight + 200 });
    await user.click(screen.getByRole('tab', { name: 'Scale to zero' }));
    expect(scroll).toHaveBeenCalledOnce();

    top.mockReturnValue({ ...new DOMRect(), top: -300 });
    await user.click(screen.getByRole('tab', { name: 'Custom domains' }));
    expect(scroll).toHaveBeenCalledTimes(2);

    // Choosing with the keyboard shows the explanation too, without an animation.
    await user.keyboard('{Home}');
    expect(scroll).toHaveBeenCalledTimes(3);
    expect(scroll).toHaveBeenLastCalledWith({ behavior: 'instant', block: 'start' });
  });

  it('says what each product does on its tile and starts each category at its first', async () => {
    const user = userEvent.setup();
    renderFeatures();
    await screen.findByRole('tab', { name: 'Source deploys' });
    for (const group of GROUPS) {
      await user.click(screen.getByRole('tab', { name: group.title }));
      expect(screen.getByRole('tab', { name: group.features[0].title })).toHaveAttribute(
        'aria-selected',
        'true'
      );
      const list = screen.getByRole('tablist', { name: 'Features' });
      expect(within(list).getAllByRole('tab')).toHaveLength(group.features.length);
      for (const feature of group.features) {
        expect(within(list).getByRole('tab', { name: feature.title })).toHaveAccessibleDescription(
          feature.line
        );
      }
    }
    await user.click(screen.getByRole('tab', { name: 'Hosting' }));
    expect(screen.getByRole('tab', { name: 'Source deploys' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
  });

  it('links to the full list and to the setup guides for coding agents', async () => {
    const user = userEvent.setup();
    renderFeatures();
    expect(await screen.findByRole('link', { name: /see the full list/i })).toHaveAttribute(
      'href',
      '/features'
    );
    await user.click(screen.getByRole('tab', { name: 'AI & agents' }));
    expect(screen.getByRole('link', { name: /pick your agent/i })).toHaveAttribute(
      'href',
      '/integrations'
    );
  });

  it('supports arrow, Home, and End navigation with focus following selection', async () => {
    const user = userEvent.setup();
    renderFeatures();
    const source = await screen.findByRole('tab', { name: 'Source deploys' });
    source.focus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('tab', { name: 'Compose projects' })).toHaveFocus();
    expect(screen.getByRole('tabpanel', { name: 'Compose projects' })).toBeInTheDocument();
    await user.keyboard('{End}');
    expect(screen.getByRole('tab', { name: 'gRPC & streaming' })).toHaveFocus();
    await user.keyboard('{ArrowUp}');
    expect(screen.getByRole('tab', { name: 'Custom domains' })).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('tab', { name: 'gRPC & streaming' })).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(source).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('tab', { name: 'gRPC & streaming' })).toHaveFocus();
    await user.keyboard('{Home}');
    expect(source).toHaveFocus();
    const hosting = screen.getByRole('tab', { name: 'Hosting' });
    hosting.focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Data' })).toHaveFocus();
    expect(screen.getByRole('tabpanel', { name: 'Managed Postgres' })).toBeInTheDocument();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Background work' })).toHaveFocus();
    expect(screen.getByRole('tabpanel', { name: 'Crons & delayed tasks' })).toBeInTheDocument();
  });

  it('connects every selector to the visible panel and only exposes the current description', async () => {
    const user = userEvent.setup();
    renderFeatures();
    await screen.findByRole('tab', { name: 'Source deploys' });
    for (const group of GROUPS) {
      await user.click(screen.getByRole('tab', { name: group.title }));
      const list = screen.getByRole('tablist', { name: 'Features' });
      for (const tab of within(list).getAllByRole('tab')) {
        await user.click(tab);
        const panel = document.getElementById(tab.getAttribute('aria-controls')!);
        expect(panel).toHaveAttribute('role', 'tabpanel');
        expect(panel).toHaveAttribute('aria-labelledby', tab.id);
        expect(within(list).getAllByRole('tab', { selected: true })).toHaveLength(1);
        expect(within(panel!).getAllByRole('heading', { level: 3 })).toHaveLength(1);
      }
    }
  });

  it.each([
    ['Security & access', 'Private services', '/docs/internal-services', 'payments.internal'],
    ['Background work', 'Crons & delayed tasks', '/docs/crons', 'Attempt 2'],
    ['Background work', 'Webhooks', '/docs/inbound-webhooks', 'Signature OK'],
    ['Background work', 'Realtime', '/docs/realtime', 'Asleep'],
    ['Background work', 'Workflows', '/docs/code-workflows', 'Callback'],
    ['Releases', 'Safe releases', '/docs/rollouts-automatic-canary', 'Version 42'],
  ])('in %s, draws %s and links to its guide', async (group, name, href, figureText) => {
    const user = userEvent.setup();
    renderFeatures();
    await user.click(await screen.findByRole('tab', { name: group }));
    await user.click(screen.getByRole('tab', { name }));
    const panel = screen.getByRole('tabpanel', { name });
    expect(panel.querySelector('svg.hosting-diagram')).toHaveTextContent(figureText);
    expect(within(panel).getByRole('link', { name: /read the guide/i })).toHaveAttribute(
      'href',
      href
    );
  });

  it('draws each product or shows its commands, and never a release-stage label', async () => {
    const user = userEvent.setup();
    renderFeatures();
    await screen.findByRole('tab', { name: 'Source deploys' });
    for (const group of GROUPS) {
      await user.click(screen.getByRole('tab', { name: group.title }));
      for (const feature of group.features) {
        await user.click(screen.getByRole('tab', { name: feature.title }));
        const panel = screen.getByRole('tabpanel', { name: feature.title });
        if (feature.code === undefined) {
          expect(panel.querySelector('svg')!.childElementCount, feature.id).toBeGreaterThan(3);
          expect(panel.querySelector('pre'), feature.id).toBeNull();
        } else {
          expect(panel.querySelector('pre')!.textContent!.trimEnd(), feature.id).toBe(feature.code);
        }
        expect(panel, feature.id).not.toHaveTextContent(/\b(beta|preview feature|GA)\b/i);
      }
    }
  });

  it('shows every product page, and says so when a product needs a paid plan', () => {
    const shown = GROUPS.flatMap((group) => group.features);
    // Pages about the whole platform, and MCP hosting, which is not open to every account.
    const elsewhere = ['one-platform', 'reliability', 'portability', 'mcp-hosting'];
    expect([...new Set([...shown.flatMap((f) => f.page ?? []), ...elsewhere])].sort()).toEqual(
      FEATURES.map((feature) => feature.slug).sort()
    );
    expect(new Set(shown.map((feature) => feature.id)).size).toBe(shown.length);
    for (const feature of shown) {
      const page = feature.page ? findFeature(feature.page)! : undefined;
      if (page && /hobby/i.test(page.plans) && !/free|all plans/i.test(page.plans)) {
        expect(feature.description, feature.id).toMatch(/\b(Hobby|Pro|paid) plan|\bHobby\b/);
      }
    }
  });

  it('links every guide to a published doc page', async () => {
    const user = userEvent.setup();
    renderFeatures();
    await screen.findByRole('tab', { name: 'Source deploys' });
    const slugs: string[] = [];
    for (const group of GROUPS) {
      await user.click(screen.getByRole('tab', { name: group.title }));
      const list = screen.getByRole('tablist', { name: 'Features' });
      for (const tab of within(list).getAllByRole('tab')) {
        await user.click(tab);
        const link = screen.queryByRole('link', { name: /read the guide/i });
        if (link) slugs.push(link.getAttribute('href')!.replace('/docs/', ''));
      }
    }
    expect(slugs).toContain('secrets');
    // Request tracing is not open to every account, so the page offers logs.
    expect(slugs).not.toContain('tracing');
    for (const link of slugs) {
      const [slug, section] = link.split('#');
      expect(findDoc(slug), link).toBeDefined();
      if (section) {
        const ids = extractHeadings(docSource(slug)!).map((heading) => heading.id);
        expect(ids, link).toContain(section);
      }
    }
  });
});
