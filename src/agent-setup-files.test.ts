import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { INSTALL_COMMAND } from '@/lib/platform-claims';

const SITE = 'https://gregale.dev';
const SKILLS_DIR = 'public/.well-known/agent-skills';

interface SkillsIndex {
  $schema: string;
  skills: { name: string; type: string; description: string; url: string; digest: string }[];
}

const index = JSON.parse(readFileSync(`${SKILLS_DIR}/index.json`, 'utf8')) as SkillsIndex;
const skillFiles = readdirSync(SKILLS_DIR, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => `${SKILLS_DIR}/${entry.name}/SKILL.md`);
const files = ['public/agents.md', 'public/auth.md', ...skillFiles];

const frontmatter = (body: string, key: string) =>
  body.split('\n---\n')[0]?.match(new RegExp(`^${key}: (.+)$`, 'm'))?.[1];

/** Whether the build publishes this gregale.dev path. */
function isPublished(path: string): boolean {
  if (existsSync(`public${path}`)) return true;
  if (['/llms.txt', '/pricing.md', '/openapi.json', '/docs/api'].includes(path)) return true;
  const page = /^\/(docs|articles)\/([a-z0-9-]+)(?:\.md)?$/.exec(path);
  return page !== null && existsSync(`content/${page[1]}/${page[2]}.md`);
}

describe('agent setup files', () => {
  it('lists every skill with the checksum of the file it serves', () => {
    expect(index.$schema).toBe('https://schemas.agentskills.io/discovery/0.2.0/schema.json');
    expect(index.skills.map(({ url }) => url.replace(SITE, 'public')).sort()).toEqual(
      [...skillFiles].sort()
    );
    for (const skill of index.skills) {
      const body = readFileSync(skill.url.replace(SITE, 'public'), 'utf8');
      const digest = createHash('sha256').update(body).digest('hex');
      // On failure: put the expected value in index.json. Clients reject a mismatch.
      expect(skill.digest, skill.name).toBe(`sha256:${digest}`);
      expect(skill.type).toBe('skill-md');
      expect(skill.name).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(skill.url).toBe(`${SITE}/.well-known/agent-skills/${skill.name}/SKILL.md`);
      expect(frontmatter(body, 'name')).toBe(skill.name);
      expect(frontmatter(body, 'description')).toBe(skill.description);
    }
  });

  it.each(files)('%s links only to published gregale.dev pages', (file) => {
    const body = readFileSync(file, 'utf8');
    const links = [...body.matchAll(/https:\/\/gregale\.dev(\/[^\s)#`>]*)/g)].map((m) => m[1]!);
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) expect(isPublished(link), link).toBe(true);
  });

  it('gives the install command the rest of the site gives', () => {
    expect(readFileSync('public/agents.md', 'utf8')).toContain(`\n${INSTALL_COMMAND}\n`);
  });
});
