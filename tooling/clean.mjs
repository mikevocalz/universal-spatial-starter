// pnpm clean: deletes build output and caches, never source, env files or
// node_modules. Run `pnpm install` afterwards only if you also removed those.
import { existsSync, readdirSync, rmSync } from 'node:fs';
import { join, relative } from 'node:path';
import { workspaceRoot } from './env.mjs';

const targets = [
  '.turbo',
  'apps/web/.next',
  'apps/web/.turbo',
  'apps/mobile/.expo',
  'apps/mobile/dist',
  'apps/mobile/.turbo',
  'apps/storybook/storybook-static',
  'apps/storybook/.turbo',
];
for (const pkg of readdirSync(join(workspaceRoot, 'packages'))) {
  targets.push(`packages/${pkg}/.turbo`, `packages/${pkg}/dist`);
}

let removed = 0;
for (const target of targets) {
  const path = join(workspaceRoot, target);
  if (!existsSync(path)) continue;
  rmSync(path, { recursive: true, force: true });
  console.log(`removed ${relative(workspaceRoot, path)}`);
  removed += 1;
}
console.log(removed ? `Removed ${removed} folder${removed === 1 ? '' : 's'}.` : 'Nothing to clean.');
