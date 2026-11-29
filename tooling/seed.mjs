// pnpm seed [--target check|payload] [--json]
//
// The ATELIER seed catalog lives in packages/assets/seed: products.json (the
// source), catalog.ts (generated from it by tooling/build-starter-images.mjs)
// and media/ (the images it names).
//
// --target check (default)  Validates the catalog against its media, the
//                           material list and the generated catalog.ts, then
//                           prints a summary. Read-only; needs no database.
// --target payload          Writes the catalog to Payload on Neon. Arrives with
//                           the W4 backend; until then it explains and exits 1.
// --json                    Prints the validated products as JSON instead.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { loadEnv, workspaceRoot } from './env.mjs';

const { values } = parseArgs({
  options: {
    target: { type: 'string', default: 'check' },
    json: { type: 'boolean', default: false },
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
    console.error(
      '\n`pnpm seed --target payload` writes this catalog to Payload on Neon. It arrives with the\n' +
        'W4 backend (apps/admin-vite, ADR 0005), which is not in this repo yet. See docs/BACKEND.md.',
    );
    process.exit(1);
  }
  console.error(`Unknown --target "${values.target}". Use check or payload.`);
  process.exit(1);
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
