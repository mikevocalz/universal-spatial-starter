// pnpm seed [--target check|payload] [--standalone] [--json]
//
// The ATELIER seed catalog lives in packages/assets/seed: products.json (the
// source), catalog.ts (generated from it by tooling/build-starter-images.mjs)
// and media/ (the images it names).
//
// --target check (default)  Validates the catalog against its media, the
//                           material list and the generated catalog.ts, then
//                           prints a summary. Read-only; needs no database.
// --target payload          Validates, then loads the catalog into Payload for the
//                           current APP_ENV by running packages/payload's content
//                           CLI with only that environment's files loaded. Run
//                           `pnpm db:migrate` first. By default it fills the
//                           product documents Medusa's sync created.
// --standalone              With --target payload: create the product documents in
//                           Payload itself, for a setup with no Medusa beside it.
// --json                    Prints the validated products as JSON instead.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { loadEnv, workspaceRoot } from './env.mjs';

const { values } = parseArgs({
  options: {
    target: { type: 'string', default: 'check' },
    json: { type: 'boolean', default: false },
    standalone: { type: 'boolean', default: false },
  },
});

const seedDir = join(workspaceRoot, 'packages/assets/seed');
const CATEGORIES = ['living', 'dining', 'bedroom', 'office', 'lighting', 'outdoor'];

export function readMaterialIds() {
  const source = readFileSync(join(workspaceRoot, 'packages/app/storefront/materials.ts'), 'utf8');
  return new Set([...source.matchAll(/\{\s*id:\s*'([a-z0-9-]+)'/g)].map((m) => m[1]));
}

export function readLeadSlugs() {
  const source = readFileSync(join(workspaceRoot, 'packages/app/storefront/catalog.ts'), 'utf8');
  const list = source.match(/LEAD_SLUGS\s*=\s*\[([^\]]*)\]/)?.[1] ?? '';
  return [...list.matchAll(/'([a-z0-9-]+)'/g)].map((m) => m[1]);
}

export function validateCatalog(products, { materials, mediaExists, leadSlugs }) {
  const problems = [];
  const held = [];
  const seen = new Set();
  if (!Array.isArray(products)) return { problems: ['products.json must be an array'], held };
  products.forEach((p, i) => {
    const at = `products[${i}]${p?.slug ? ` (${p.slug})` : ''}`;
    if (!p || typeof p !== 'object') return problems.push(`${at}: not an object`);
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.slug ?? '')) problems.push(`${at}: slug must be kebab-case`);
    if (seen.has(p.slug)) problems.push(`${at}: duplicate slug`);
    seen.add(p.slug);
    if (!p.title?.trim()) problems.push(`${at}: missing title`);
    if (!CATEGORIES.includes(p.category)) problems.push(`${at}: category "${p.category}" is not one of ${CATEGORIES.join(', ')}`);
    if (!p.collection?.trim()) problems.push(`${at}: missing collection`);
    if (p.currency !== 'USD') problems.push(`${at}: currency must be USD`);
    if (!Number.isInteger(p.priceFromUSDCents) || p.priceFromUSDCents <= 0) problems.push(`${at}: priceFromUSDCents must be a positive integer`);
    for (const side of ['width', 'depth', 'height']) {
      if (!(p.dimensionsMm?.[side] > 0)) problems.push(`${at}: dimensionsMm.${side} must be positive`);
    }
    if (!Array.isArray(p.materialOptions) || p.materialOptions.length === 0) problems.push(`${at}: needs at least one material option`);
    for (const id of p.materialOptions ?? []) {
      if (!materials.has(id)) problems.push(`${at}: unknown material "${id}" (add it to packages/app/storefront/materials.ts)`);
    }
    if (!Array.isArray(p.gallery) || p.gallery.length === 0) problems.push(`${at}: needs at least one gallery image`);
    // Images held back for review (docs/SOURCE_PROVENANCE.md) are listed in the
    // catalog but not shipped. A product needs at least one image that exists.
    const missing = (p.gallery ?? []).filter((image) => !mediaExists(image));
    held.push(...missing);
    if (p.gallery?.length && missing.length === p.gallery.length) problems.push(`${at}: none of its gallery images exist in media/`);
    if (p.status !== 'draft') problems.push(`${at}: status must be "draft" (publishing happens in the CMS)`);
  });
  for (const slug of leadSlugs) {
    if (!seen.has(slug)) problems.push(`LEAD_SLUGS names "${slug}", which is not in products.json`);
  }
  return { problems, held };
}

async function main() {
  loadEnv();
  const products = JSON.parse(readFileSync(join(seedDir, 'products.json'), 'utf8'));
  const { problems, held } = validateCatalog(products, {
    materials: readMaterialIds(),
    leadSlugs: readLeadSlugs(),
    mediaExists: (image) => existsSync(join(seedDir, 'media', image)),
  });

  // catalog.ts is generated; make sure nobody edited one without the other.
  const { SEED_PRODUCTS } = await import(new URL('../packages/assets/seed/catalog.ts', import.meta.url));
  if (JSON.stringify(SEED_PRODUCTS) !== JSON.stringify(products)) {
    problems.push('seed/catalog.ts is out of date with seed/products.json; regenerate it with tooling/build-starter-images.mjs (arguments in its header)');
  }

  if (problems.length) {
    console.error(`Seed catalog has ${problems.length} problem${problems.length === 1 ? '' : 's'}:`);
    for (const problem of problems) console.error(`  - ${problem}`);
    process.exit(1);
  }

  if (values.json) {
    console.log(JSON.stringify(products, null, 2));
    return;
  }

  const byCategory = Object.groupBy(products, (p) => p.category);
  const images = products.reduce((n, p) => n + p.gallery.length, 0) - held.length;
  console.log(`ATELIER seed catalog is valid: ${products.length} products, ${images} gallery images.`);
  if (held.length) console.log(`  ${held.length} images held back for review (docs/SOURCE_PROVENANCE.md) are skipped.`);
  for (const category of CATEGORIES) console.log(`  ${category.padEnd(9)} ${byCategory[category]?.length ?? 0}`);

  if (values.target === 'check') return;
  if (values.target === 'payload') {
    // The CLI runs directly rather than through `pnpm --filter @acme/payload
    // seed:content`: that script loads the root .env.local itself, which would
    // hand a staging or production seed the development DATABASE_URL.
    const args = ['src/seed/content-cli.ts', ...(values.standalone ? ['--standalone'] : [])];
    console.log(`\nLoading the catalog into Payload (${process.env.APP_ENV}): node ${args.join(' ')}`);
    const run = spawnSync(process.execPath, args, { cwd: join(workspaceRoot, 'packages/payload'), env: process.env, stdio: 'inherit' });
    if (run.error) console.error(`Could not start the content seed: ${run.error.message}`);
    process.exit(run.status ?? 1);
  }
  console.error(`Unknown --target "${values.target}". Use check or payload.`);
  process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
