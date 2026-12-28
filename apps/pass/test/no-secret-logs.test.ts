/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/*
 * Nothing of a vault may reach a log. The JavaScript of Pass logs nothing; its Kotlin logs a fixed sentence,
 * with at most a failure's class or the vault's own code.
 */
const root = join(import.meta.dirname, '../../..');
const folders = [
  'apps/pass/app',
  'apps/pass/src',
  'modules/pass-vault',
  'modules/pass-vault-core/android/src/main',
  'modules/pass-autofill',
];

function sources(folder: string): string[] {
  return readdirSync(join(root, folder), { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.(tsx?|kt)$/.test(file) && !/(^|\/)(node_modules|build)\//.test(file))
    .map((file) => join(folder, file));
}

/** What a Kotlin log line may interpolate. */
const ALLOWED = /\$\{error\.javaClass\.simpleName\}|\$\{error\.code\}|\$code\b/g;

function offences(file: string): string[] {
  return readFileSync(join(root, file), 'utf8')
    .split('\n')
    .filter((line) => {
      if (/\bconsole\.\w+\(|\bprintln\(|\bprint\(|printStackTrace/.test(line)) return true;
      if (!/\bLog\.[vdiwe]\(/.test(line)) return false;
      const message = line.replace(ALLOWED, '');
      // A fixed string and nothing after it: no variable, no exception (its message and trace).
      return !/\bLog\.[vdiwe]\(TAG, "[^"$]*"\)\s*$/.test(message);
    })
    .map((line) => `${file}: ${line.trim()}`);
}

describe('logs', () => {
  it('carry no secret', () => {
    const files = folders.flatMap(sources);
    expect(files.length).toBeGreaterThan(20);
    expect(files.flatMap(offences)).toEqual([]);
  });
});
