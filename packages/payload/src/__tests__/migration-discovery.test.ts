// Ported from NYC-MON packages/payload/src/__tests__/migration-discovery.test.ts.
// `payload migrate` loads migration files with plain Node, outside any test
// runner. This runs Payload's own loader in a child process from the repo
// root and from apps/web (the host today) and checks it finds every migration
// in src/migrations/index.ts, without executing SQL.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { migrations } from '../migrations/index.ts';

const packageDir = fileURLToPath(new URL('../..', import.meta.url).href);
const repoRoot = resolve(packageDir, '../..');
const require = createRequire(import.meta.url);
const payloadModule = pathToFileURL(require.resolve('payload')).href;
const migrationDir = resolve(packageDir, 'src/migrations');

describe('native Node Payload migration discovery', () => {
  for (const cwd of [repoRoot, resolve(repoRoot, 'apps/web')]) {
    it(`loads every migration without executing SQL from ${cwd}`, { timeout: 35_000 }, () => {
      const env = { ...process.env };
      delete env.NODE_TEST_CONTEXT;
      delete env.NODE_OPTIONS;
      const result = spawnSync(
        process.execPath,
        [
          '--input-type=module',
          '--eval',
          `
        import { readMigrationFiles } from ${JSON.stringify(payloadModule)};
        const migrations = await readMigrationFiles({ payload: {
          db: { migrationDir: ${JSON.stringify(migrationDir)} },
          logger: { info() {}, error(message) { throw new Error(JSON.stringify(message)); } },
        } });
        console.log(JSON.stringify(migrations.map(({ name, up, down }) => ({ name, up: typeof up, down: typeof down }))));
      `,
        ],
        { cwd, env, encoding: 'utf8', timeout: 30_000 },
      );

      assert.equal(result.error, undefined);
      assert.equal(result.status, 0, result.stderr);
      assert.deepEqual(
        JSON.parse(result.stdout.trim().split('\n').at(-1)!),
        migrations.map(({ name }) => ({ name, up: 'function', down: 'function' })),
      );
    });
  }
});
