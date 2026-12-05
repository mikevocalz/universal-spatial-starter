// Builds ATELIER's imagery from the asset pack (master prompt §1a):
//   packages/assets/seed/media/  every original whose provenance row is OK, for
//                                the W5 seed and the Bunny upload. Not bundled.
//   packages/assets/images/      the bundled starter set (pilot heroes, the six
//                                lead products, the ten swatches) as webp
//                                renditions, plus manifest.ts (web) and
//                                manifest.native.ts (native) with sizes and a
//                                16 px blurred placeholder per image.
// Heroes are 1536 px wide in the pack. The web rendition is 3072 px, made from
// a super-resolved master per hero (Real-ESRGAN x4plus blended with Lanczos;
// see docs/SOURCE_PROVENANCE.md "Processing"). Native keeps the pack's 1536.
// The masters are PNGs outside the repo; seed/media keeps one near-lossless
// webp of each for the W5 seed. Without a masters dir the build stops rather
// than fall back to a resample.
//
// Usage: node tooling/build-starter-images.mjs <atelier-starter-pack dir> <hero masters dir>
//   <hero masters dir> holds <hero>-3072-blend.png for each pilot hero.
// sharp is resolved from apps/web (a Next.js dependency); no new package.
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const [pack, masters] = process.argv.slice(2);
if (!pack || !masters) throw new Error('usage: node tooling/build-starter-images.mjs <atelier-starter-pack dir> <hero masters dir>');
const HERO_WEB_WIDTH = 3072;
const heroMaster = (key) => join(masters, `${key}-${HERO_WEB_WIDTH}-blend.png`);
const nextRequire = createRequire(createRequire(join(repo, 'apps/web/package.json')).resolve('next/package.json'));
const sharp = nextRequire('sharp');

const rows = (file) =>
  readFileSync(join(pack, file), 'utf8')
    .split('\n')
    .filter((line) => /^\| [a-z0-9-]+\.jpg /.test(line))
    .map((line) => line.split('|').map((cell) => cell.trim()));

// PROVENANCE-catalog.md has a Status column; only "OK" ships. PROVENANCE-pilot.md
// lists only shipped files (its superseded images are in a separate section).
const catalogOk = rows('PROVENANCE-catalog.md').filter((r) => r[5] === 'OK').map((r) => r[1]);
const pilot = rows('PROVENANCE-pilot.md').map((r) => r[1]);
const heroes = pilot.filter((f) => f.endsWith('-hero.jpg'));
const leadShots = pilot.filter((f) => !f.endsWith('-hero.jpg'));
const SWATCHES = ['ivory-boucle', 'oatmeal-linen', 'sage-wool', 'charcoal-felt', 'terracotta-velvet', 'cognac-leather', 'espresso-leather', 'natural-oak', 'walnut', 'travertine'];
const LEAD = ['arc-sofa', 'form-lounge-chair', 'solace-swivel-chair', 'terra-dining-table', 'drift-daybed', 'halo-floor-lamp'];

const seed = join(repo, 'packages/assets/seed/media');
rmSync(seed, { recursive: true, force: true });
for (const dir of ['heroes', 'swatches', 'products']) mkdirSync(join(seed, dir), { recursive: true });
for (const f of heroes) {
  copyFileSync(join(pack, 'pilot', f), join(seed, 'heroes', f));
  const key = f.replace('.jpg', '');
  await sharp(heroMaster(key)).webp({ quality: 92, effort: 6 }).toFile(join(seed, 'heroes', `${key}-${HERO_WEB_WIDTH}.webp`));
}
for (const s of SWATCHES) copyFileSync(join(pack, 'pilot/swatches', `${s}.jpg`), join(seed, 'swatches', `${s}.jpg`));
for (const f of [...leadShots, ...catalogOk]) copyFileSync(join(pack, 'catalog/products', f), join(seed, 'products', f));
// Keep the reviewed physical material overrides separate from legacy SKU keys.
const importedProducts=JSON.parse(readFileSync(join(pack, 'catalog/products.json'), 'utf8'));
const materialCorrections=JSON.parse(readFileSync(join(repo, 'packages/assets/seed/lighting-material-overrides.json'), 'utf8'));
for (const correction of materialCorrections) {
  const product=importedProducts.find((row)=>row.slug===correction.handle);
  if(!product||product.category!=='lighting'||product.materialOptions.length!==1||product.materialOptions[0]!==correction.legacy) throw Error('Review changed lighting source: '+correction.handle);
  product.materialOptionOverrides={[correction.legacy]:correction.actual};
}
writeFileSync(join(repo, 'packages/assets/seed/products.json'), JSON.stringify(importedProducts,null,2)+'\n');
writeSeedCatalog(importedProducts);
console.log(`seed: ${heroes.length} heroes, ${SWATCHES.length} swatches, ${leadShots.length + catalogOk.length} product images`);

const out = join(repo, 'packages/assets/images');
for (const dir of ['heroes', 'swatches', 'products']) {
  rmSync(join(out, dir), { recursive: true, force: true });
  mkdirSync(join(out, dir), { recursive: true });
}
// widths[0] ships on native, the last width on web.
const jobs = [
  ...heroes.map((f) => ({ key: f.replace('.jpg', ''), group: 'heroes', src: join(pack, 'pilot', f), widths: [1536, HERO_WEB_WIDTH] })),
  ...LEAD.flatMap((slug) =>
    ['packshot', 'lifestyle'].map((view) => ({
      key: `${slug}-${view}`,
      group: 'products',
      src: join(pack, 'catalog/products', `${slug}-${view}.jpg`),
      widths: [view === 'packshot' ? 960 : 1280],
    })),
  ),
  ...SWATCHES.map((s) => ({ key: s, group: 'swatches', src: join(pack, 'pilot/swatches', `${s}.jpg`), widths: [512, 1024] })),
];

const camel = (key) => key.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
const entries = [];
for (const job of jobs) {
  const meta = await sharp(job.src).metadata();
  const files = [];
  for (const target of job.widths) {
    // A hero wider than the pack's original comes from its super-resolved master.
    const fromMaster = job.group === 'heroes' && target > meta.width;
    const width = fromMaster ? target : Math.min(target, meta.width);
    const name = `${job.key}-${width}.webp`;
    const image = sharp(fromMaster ? heroMaster(job.key) : job.src).resize({ width, kernel: 'lanczos3', withoutEnlargement: true });
    const info = await image.webp({ quality: 80, effort: 6 }).toFile(join(out, job.group, name));
    files.push({ name, width: info.width, height: info.height, bytes: info.size });
  }
  const tiny = await sharp(job.src).resize({ width: 16, kernel: 'lanczos3' }).webp({ quality: 40 }).toBuffer();
  entries.push({ ...job, files, placeholder: `data:image/webp;base64,${tiny.toString('base64')}` });
}

function manifest(platform) {
  const pick = (files) => (platform === 'native' ? files[0] : files.at(-1));
  const lines = [
    '// GENERATED by tooling/build-starter-images.mjs; do not edit by hand.',
    platform === 'native'
      ? '// Native: phone-sized renditions (heroes 1536 w, swatches 512 w).'
      : '// Web: the largest rendition; next/image builds the responsive srcset from it.',
    '/// <reference path="./webp.d.ts" />',
    "import type { ImageAsset } from './types';",
    '',
    ...entries.map((e) => `import ${camel(e.key)} from './${e.group}/${pick(e.files).name}';`),
    '',
    'export const IMAGES = {',
    ...entries.map((e) => {
      const f = pick(e.files);
      return `  '${e.group}/${e.key}': { src: ${camel(e.key)}, width: ${f.width}, height: ${f.height}, placeholder: '${e.placeholder}' },`;
    }),
    '} as const satisfies Record<string, ImageAsset>;',
    '',
  ];
  writeFileSync(join(out, platform === 'native' ? 'manifest.native.ts' : 'manifest.ts'), lines.join('\n'));
  return entries.reduce((sum, e) => sum + pick(e.files).bytes, 0);
}
const kib = (b) => `${(b / 1024).toFixed(0)} KiB`;
console.log(`bundled: ${entries.length} images; web ${kib(manifest('web'))}, native ${kib(manifest('native'))}`);

// packages/assets/seed/catalog.ts: products.json as a typed module, so Metro,
// Turbopack and node --test all read it without JSON import attributes.
function writeSeedCatalog(products) {
  const lines = [
    '// GENERATED by tooling/build-starter-images.mjs from seed/products.json; do not edit by hand.',
    '// The asset pack\'s 50 original products. Prices are seed values in USD cents;',
    '// Medusa owns live price and stock, and merchants edit them there.',
    '',
    'export interface SeedProduct {',
    '  readonly slug: string;',
    '  readonly title: string;',
    "  readonly category: 'living' | 'dining' | 'bedroom' | 'office' | 'lighting' | 'outdoor';",
    '  readonly collection: string;',
    "  readonly currency: 'USD';",
    '  readonly priceFromUSDCents: number;',
    '  readonly dimensionsMm: { readonly width: number; readonly depth: number; readonly height: number };',
    '  /** Optional physical option values; materialOptions remain the stable SKU suffixes. */',
    '  readonly materialOptionOverrides?: Readonly<Record<string, string>>;',
    '  readonly materialOptions: readonly string[];',
    '  readonly designNote: string;',
    '  readonly gallery: readonly string[];',
    "  readonly status: 'draft';",
    '}',
    '',
    `export const SEED_PRODUCTS: readonly SeedProduct[] = ${JSON.stringify(products, null, 2)};`,
    '',
  ];
  writeFileSync(join(repo, 'packages/assets/seed/catalog.ts'), lines.join('\n'));

  // The motion stories only use four display fields from the six bundled
  // lead products. Do not ship the full server seed catalog to that browser.
  const leadPreview = Object.fromEntries(LEAD.map((slug) => {
    const row = products.find((product) => product.slug === slug);
    if (!row) throw new Error(`Lead product ${slug} is missing from the seed catalog`);
    const { title, collection, priceFromUSDCents, designNote } = row;
    return [slug, { title, collection, priceFromUSDCents, designNote }];
  }));
  writeFileSync(join(repo, 'packages/assets/seed/lead-product-preview.ts'), [
    '// GENERATED by tooling/build-starter-images.mjs from seed/products.json; do not edit by hand.',
    "import type { SeedProduct } from './catalog';",
    '',
    "type LeadProductPreview = Pick<SeedProduct, 'title' | 'collection' | 'priceFromUSDCents' | 'designNote'>;",
    '',
    `export const LEAD_PRODUCT_PREVIEWS = ${JSON.stringify(leadPreview, null, 2)} as const satisfies Record<string, LeadProductPreview>;`,
    '',
  ].join('\n'));
}
