import { readdirSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

/** A module or feature may reach into a sibling only through that sibling's public file. */
function violations(root: string, publicFiles: string[]) {
  const base = resolve(import.meta.dirname, '../..', root);
  const found: string[] = [];
  for (const entry of readdirSync(base, { recursive: true, encoding: 'utf8' })) {
    const [owner, ...rest] = entry.split(sep);
    if (!owner || rest.length === 0 || !/\.tsx?$/.test(entry)) continue;
    const source = readFileSync(resolve(base, entry), 'utf8');
    for (const match of source.matchAll(/(?:from|import\()\s*'(\.[^']+)'/g)) {
      const target = relative(base, resolve(base, dirname(entry), match[1]!)).split(sep);
      if (target[0] === '..' || target.length < 2 || target[0] === owner) continue;
      if (!publicFiles.includes(target.slice(1).join('/'))) found.push(`${entry} -> ${match[1]}`);
    }
  }
  return found;
}

describe('module boundaries', () => {
  it('API modules use only other modules’ index', () => {
    expect(violations('apps/api/src/modules', ['index.js'])).toEqual([]);
  });
  it('web features use only other features’ index or routes', () => {
    expect(violations('apps/web/src/features', ['index', 'routes'])).toEqual([]);
  });
});
