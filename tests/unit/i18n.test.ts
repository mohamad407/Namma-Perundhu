import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const load = (f: string) =>
  JSON.parse(readFileSync(join(process.cwd(), 'src/i18n/locales', f), 'utf8')) as Record<string, string>;

describe('translations', () => {
  it('Tamil, English and Hindi have exactly the same keys', () => {
    const en = Object.keys(load('en.json')).sort();
    expect(Object.keys(load('ta.json')).sort()).toEqual(en);
    expect(Object.keys(load('hi.json')).sort()).toEqual(en);
  });

  it('no translation is empty', () => {
    for (const f of ['en.json', 'ta.json', 'hi.json']) {
      for (const [k, v] of Object.entries(load(f))) {
        expect(v.trim(), `${f} key ${k}`).not.toBe('');
      }
    }
  });
});
