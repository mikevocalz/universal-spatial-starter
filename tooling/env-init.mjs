// pnpm env:init [development|staging|production]
// Copies the committed template for one environment to its gitignored local
// file. Never overwrites a file you already have.
import { copyFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { APP_ENVS, workspaceRoot } from './env.mjs';

const appEnv = process.argv[2] ?? 'development';
if (!APP_ENVS.includes(appEnv)) {
  console.error(`Usage: pnpm env:init [${APP_ENVS.join('|')}]`);
  process.exit(1);
}

const template = appEnv === 'development' ? '.env.example' : `.env.${appEnv}.example`;
const target = appEnv === 'development' ? '.env.local' : `.env.${appEnv}.local`;

if (existsSync(join(workspaceRoot, target))) {
  console.log(`${target} already exists; left it as it is.`);
  console.log(`Compare it with ${template} for variables added since you made it.`);
  process.exit(0);
}

copyFileSync(join(workspaceRoot, template), join(workspaceRoot, target));
console.log(`Created ${target} from ${template}. Fill in the values you need; none are required to boot.`);
