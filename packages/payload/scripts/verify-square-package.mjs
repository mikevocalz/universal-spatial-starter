// Standalone release gate: exact registry peers, no monorepo patches, no credentials,
// no npm publish. The temporary package and consumer are deliberately outside
// the pnpm workspace; the canonical implementation is not copied into git.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = resolve(dirname(fileURLToPath(import.meta.url)), '../src/auth/square');
const packageName = '@acme/better-auth-square';
const peers = { 'better-auth': '1.7.29', '@better-auth/core': '1.7.29', 'better-call': '1.4.6' };
const tools = { typescript: '6.0.3', '@types/node': '26.6.11' };
const installArgs = ['install', '--ignore-scripts', '--strict-peer-deps', '--no-audit', '--no-fund'];
const tsOptions = {
  target: 'ES2023', module: 'NodeNext', moduleResolution: 'NodeNext',
  strict: true, skipLibCheck: true, verbatimModuleSyntax: true,
  lib: ['ES2023', 'DOM', 'DOM.Iterable'], types: ['node'],
};
const dir = await mkdtemp(join(tmpdir(), 'square-package-'));
const build = join(dir, 'package');
const consumer = join(dir, 'consumer');
const run = (command, args, cwd) => execFileSync(command, args, { cwd, stdio: 'inherit' });
const json = (path, value) => writeFile(path, JSON.stringify(value, null, 2) + '\n');
const tsc = (cwd) => run(process.execPath, ['node_modules/typescript/bin/tsc', '-p', 'tsconfig.json'], cwd);

try {
  await mkdir(join(build, 'src'), { recursive: true });
  await mkdir(consumer);
  const sources = (await readdir(source)).filter((name) => name.endsWith('.ts'));
  for (const name of sources) await cp(join(source, name), join(build, 'src', name));
  await cp(join(source, 'schema.sql'), join(build, 'schema.sql'));
  await writeFile(join(build, 'README.md'), (await readFile(join(source, 'README.md'), 'utf8'))
    .replaceAll('@acme/payload/square/', packageName + '/'));
  await json(join(build, 'package.json'), {
    name: packageName, version: '0.0.0-dev', type: 'module', license: 'MIT',
    engines: { node: '>=24' },
    // Server code must never be resolved by a browser bundler.
    exports: {
      './server': { types: './dist/index.d.ts', browser: null, node: './dist/index.js' },
      './client': { types: './dist/client.d.ts', default: './dist/client.js' },
      './schema.sql': './schema.sql',
    },
    files: ['dist', 'schema.sql', 'README.md'],
    peerDependencies: peers,
    dependencies: { zod: '4.6.7' },
    devDependencies: tools,
  });
  await json(join(build, 'tsconfig.json'), {
    compilerOptions: { ...tsOptions, rootDir: 'src', outDir: 'dist', declaration: true, rewriteRelativeImportExtensions: true },
    include: ['src/*.ts'], exclude: ['src/*.test.ts'],
  });
  run('npm', installArgs, build);
  tsc(build);

  // PostgreSQL integration runs in its own mandatory CI step. Here run all
  // other existing tests against independent, unpatched npm dependencies.
  const tests = sources.filter((name) => name.endsWith('.test.ts') && !name.endsWith('.integration.test.ts'));
  assert.ok(tests.length > 0);
  run(process.execPath, ['--test', '--test-concurrency=1', ...tests.map((name) => join('src', name))], build);
  const client = await readFile(join(build, 'dist/client.js'), 'utf8');
  assert.doesNotMatch(client, /(?:^|\n)\s*(?:import\s|export\s+[^\n]*\sfrom\s)|import\s*\(/, 'Client must have no runtime server imports');

  const packed = JSON.parse(execFileSync('npm', ['pack', '--ignore-scripts', '--json'], { cwd: build, encoding: 'utf8' }));
  assert.equal(packed.length, 1);
  const names = packed[0].files.map((file) => file.path);
  for (const file of ['package.json', 'README.md', 'schema.sql', 'dist/index.js', 'dist/index.d.ts', 'dist/client.js', 'dist/client.d.ts']) {
    assert.ok(names.includes(file), 'Missing packed file: ' + file);
  }
  for (const name of names) assert.match(name, /^(?:package\.json|README\.md|LICENSE(?:\.[A-Za-z]+)?|schema\.sql|dist\/[\w-]+\.(?:js|d\.ts))$/);
  console.log('Packed files:', names.join(', '));
  const tarball = join(build, packed[0].filename);
  await json(join(consumer, 'package.json'), {
    name: 'isolated-square-consumer', private: true, type: 'module',
    dependencies: { [packageName]: 'file:' + tarball, ...peers },
    devDependencies: tools,
  });
  await json(join(consumer, 'tsconfig.json'), { compilerOptions: { ...tsOptions, noEmit: true }, include: ['smoke.ts'] });
  await writeFile(join(consumer, 'smoke.ts'), `
import assert from 'node:assert/strict';
import { createAuthClient } from 'better-auth/client';
import { squareMerchant, type SquareConnectionStore } from '@acme/better-auth-square/server';
import { squareMerchantClient } from '@acme/better-auth-square/client';
const config = { environment: 'sandbox', clientId: 'fixture-app', clientSecret: 'fixture-only',
  redirectUri: 'http://localhost:3000/api/auth/square/callback' } as const;
const store = { namespace: JSON.stringify([config.environment, config.clientId]) } as SquareConnectionStore;
const plugin = squareMerchant({ config, store, returnURL: 'http://localhost:3000/settings/integrations',
  canManageMerchant: async () => false });
assert.equal(plugin.id, 'square-merchant');
const client = createAuthClient({ baseURL: 'http://localhost:3000/api/auth', plugins: [squareMerchantClient()] });
assert.equal(typeof client.square.connect, 'function');
assert.equal(typeof client.square.disconnect, 'function');
// Checked by TypeScript, not invoked: the smoke test must not contact Square.
export const typedStatus = (organizationId: string) => client.square.status({ query: { organizationId } });
export const typedConnect = (organizationId: string) => client.square.connect({ organizationId, scopes: ['MERCHANT_PROFILE_READ'] });
console.log('Standalone consumer imports, endpoint inference, and runtime smoke passed.');
`);
  run('npm', installArgs, consumer);
  tsc(consumer);
  run(process.execPath, ['smoke.ts'], consumer);
  run('npm', ['ls', '--depth=0'], consumer);
  if (process.env.SQUARE_PACKAGE_OUTPUT_DIR) {
    const output = resolve(process.env.SQUARE_PACKAGE_OUTPUT_DIR);
    await mkdir(output, { recursive: true });
    await cp(tarball, join(output, packed[0].filename));
  }
  console.log('Standalone Square package gate passed (no live or Sandbox API calls, no publication).');
} finally {
  await rm(dir, { recursive: true, force: true });
}
