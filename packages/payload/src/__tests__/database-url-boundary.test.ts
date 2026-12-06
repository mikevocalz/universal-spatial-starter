// DATABASE_URL is server-only (ATELIER master prompt §W4, Neon table). These
// checks read the tree as it is: no file may read or define a database URL
// under NEXT_PUBLIC_ or EXPO_PUBLIC_, the Payload config and apps/medusa's env
// reader are the only readers of DATABASE_URL, and neither app config forwards
// it to client code. Medusa reads its own DATABASE_URL from apps/medusa/.env,
// which names Medusa's database, never Payload's (docs/adr/0012-medusa-backend.md).
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { readDatabaseUrl } from '../env.ts';

const repoRoot = resolve(fileURLToPath(new URL('../../../..', import.meta.url)));
const SKIP = new Set(['node_modules', '.next', '.next-size', '.expo', '.turbo', 'dist', 'build', 'ios', 'android', '.git', 'vendor', 'storybook-static', '.vercel', '.output', '.tanstack', '.medusa']);
const SOURCE = /\.(ts|tsx|js|jsx|mjs|cjs|json|ya?ml)$|(^|\/)\.env\.example$/;

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const path = join(dir, name);
    const stat = statSync(path);
    if (stat.isDirectory()) walk(path, out);
    else if (SOURCE.test(path)) out.push(path);
  }
  return out;
}

const files = ['apps', 'packages', 'tooling', '.github']
  .flatMap((dir) => walk(join(repoRoot, dir)))
  .concat([join(repoRoot, '.env.example'), join(repoRoot, 'turbo.json')])
  // These two tests name the forbidden spellings on purpose.
  .filter((path) => !/packages\/payload\/src\/__tests__\/(database-url-boundary|env|handler)\.test\.ts$/.test(path));

describe('DATABASE_URL stays on the server', () => {
  it('scans the tree', () => {
    assert.ok(files.length > 100, `only ${files.length} files found under ${repoRoot}`);
  });

  it('is never named under a public prefix', () => {
    const offenders = files.filter((path) => /(NEXT|EXPO)_PUBLIC_[A-Z0-9_]*(DATABASE|DB_URL|POSTGRES|NEON)/.test(readFileSync(path, 'utf8')));
    assert.deepEqual(offenders.map((path) => relative(repoRoot, path)), []);
  });

  it('is read only by the Payload and Medusa env readers (the integration test may set it)', () => {
    const readers = files.filter((path) => /process\.env\.DATABASE_URL(?!\s*=[^=])|env\[['"]DATABASE_URL['"]\]|env\.DATABASE_URL(?!\s*=[^=])|\{[^}]*\bDATABASE_URL\b[^}]*\}\s*=\s*process\.env/.test(readFileSync(path, 'utf8')));
    assert.deepEqual(readers.map((path) => relative(repoRoot, path)), ['apps/medusa/src/env.ts', 'packages/payload/src/env.ts']);
  });

  it('lets an operator read the database URL without app or media configuration', () => {
    const url = 'postgresql://localhost:5432/journal';
    assert.equal(readDatabaseUrl({ NODE_ENV: 'production', DATABASE_URL: `  ${url}  ` }), url);
    assert.equal(readDatabaseUrl({ NODE_ENV: 'production', DATABASE_URL: '  ' }), undefined);
    assert.equal(readDatabaseUrl({ NODE_ENV: 'production' }), undefined);
  });

  it('is not forwarded by the Next or Expo config', () => {
    for (const config of ['apps/web/next.config.ts', 'apps/mobile/app.config.ts']) {
      const text = readFileSync(join(repoRoot, config), 'utf8');
      assert.doesNotMatch(text, /DATABASE_URL|\.\.\.process\.env/, config);
    }
  });

  it('is listed in .env.example without a public prefix', () => {
    const example = readFileSync(join(repoRoot, '.env.example'), 'utf8');
    assert.match(example, /^DATABASE_URL=postgresql:\/\/user:pass@localhost:5432\/starter$/m);
  });
});
