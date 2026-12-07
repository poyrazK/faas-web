import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Two ways the JavaScript on every article and docs page has quietly grown by
 * megabytes: importing one helper from the module that inlines all 129 guides,
 * and a route file whose extra export keeps its page in the main bundle.
 */

const sourceFiles = (dir: string): string[] =>
  readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
    .map((file) => join(dir, file));

describe('bundle boundaries', () => {
  it('leaves the module that inlines every guide to the docs search', () => {
    const importers = sourceFiles('src').filter((file) =>
      /from ['"](?:@\/lib|\.)\/docs-content['"]/.test(readFileSync(file, 'utf8'))
    );
    expect(importers).toEqual([join('src', 'lib', 'docs-search.ts')]);
  });

  it('exports nothing but the Route from a route file, so its page is code-split', () => {
    const offenders = sourceFiles('src/routes').filter((file) =>
      /^export (?:default|function|class)\b/m.test(readFileSync(file, 'utf8'))
    );
    expect(offenders).toEqual([]);
  });
});
