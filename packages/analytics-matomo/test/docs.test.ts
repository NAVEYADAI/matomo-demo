import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import * as library from '../src';
import { approvedFile, fingerprint } from '../scripts/fingerprint.mjs';

const root = join(__dirname, '..');
const read = (path: string) => readFileSync(join(root, path), 'utf8');
const guide = read('docs/GUIDE.md');

const interfaces = ['src/core/types.ts', 'src/tracker.ts'].flatMap(
  (path) => {
    const source = ts.createSourceFile(path, read(path), ts.ScriptTarget.Latest, true);
    return source.statements.filter(ts.isInterfaceDeclaration).map((node) => ({ node, source }));
  },
);
const members = (name?: string) =>
  interfaces
    .filter(({ node }) => !name || node.name.text === name)
    .flatMap(({ node, source }) => node.members.map((m) => m.name!.getText(source)));

const mentioned = (word: string) => new RegExp(`\\b${word}\\b`).test(guide);

describe('documentation', () => {
  it('explains every function', () => {
    const methods = members('Analytics');
    expect(methods.length).toBeGreaterThan(0);
    expect(methods.filter((m) => !guide.includes(`${m}(`))).toEqual([]);
  });

  it('explains every setting', () => {
    const settings = members('AnalyticsConfig');
    expect(settings.length).toBeGreaterThan(0);
    expect(settings.filter((m) => !guide.includes(`\`${m}\``))).toEqual([]);
  });

  it('mentions every parameter and every export', () => {
    const names = [...new Set([...members(), ...Object.keys(library)])];
    expect(names.filter((n) => !mentioned(n))).toEqual([]);
  });

  it('has no example calling a function that does not exist', () => {
    const used = [...guide.matchAll(/\banalytics\.(\w+)\(/g)].map((m) => m[1]!);
    expect(used.filter((m) => !members('Analytics').includes(m))).toEqual([]);
  });

  it('was reviewed after the last change in src/', () => {
    expect(
      fingerprint(),
      'src/ changed: update packages/analytics-matomo/docs/GUIDE.md, then run `npm run docs:approve`',
    ).toBe(readFileSync(approvedFile, 'utf8').trim());
  });
});
