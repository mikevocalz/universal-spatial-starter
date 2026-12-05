import { readFileSync, realpathSync } from 'node:fs';
import { dirname, resolve, sep } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const seedFile = fileURLToPath(new URL('../../packages/assets/seed/products.json', import.meta.url));
export const sha = bytes => createHash('sha256').update(bytes).digest('hex');

export function expectedCatalog(seed = JSON.parse(readFileSync(seedFile, 'utf8'))) {
  const expected = new Map();
  const materials = new Set();
  for (const product of seed) {
    for (const material of product.materialOptions) {
      const sku = product.slug + '-' + material;
      if (expected.has(sku)) throw Error('Duplicate seed SKU: ' + sku);
      const packshot = 'products/' + product.slug + '-packshot.jpg';
      // The seed gallery lists two unavailable packshots. Only their visually verified original lifestyle photographs may be used for the default finish.
      const lifestyleOnly = ['arbor-extending-table', 'atlas-task-chair'].includes(product.slug);
      const sourcePhoto = lifestyleOnly ? 'products/' + product.slug + '-lifestyle.jpg' : packshot;
      // Explicit same-assembly lifestyle previews: the material is visibly present in the original design, not a claim of a distinct construction.
      const sharedAssemblySources = {
        'tide-bench-cognac-leather': 'products/tide-bench-lifestyle.jpg',
        'cairn-nightstand-walnut': 'products/cairn-nightstand-lifestyle.jpg',
        'linea-writing-desk-cognac-leather': 'products/linea-writing-desk-lifestyle.jpg',
      };
      const permittedSource = material === product.materialOptions[0] ? sourcePhoto : sharedAssemblySources[sku];
      const sourceFile = permittedSource && product.gallery?.includes(permittedSource) ? 'media/' + permittedSource : undefined;
      expected.set(sku, { sku, handle: product.slug, material, kind: 'product', title: product.title, priceCents: product.priceFromUSDCents, sourceFile });
      materials.add(material);
    }
  }
  for (const material of materials) {
    const sku = 'sample-' + material;
    expected.set(sku, { sku, handle: 'material-samples', material, kind: 'swatch', title: 'Material samples', priceCents: 500 });
  }
  return expected;
}
export function validateManifest(manifest, expected = expectedCatalog()) {
  if (!manifest || manifest.version !== 1 || manifest.catalog !== 'atelier' || !Array.isArray(manifest.assets) || !manifest.assets.length) throw Error('Invalid ATELIER media manifest.');
  const seen = new Set();
  return manifest.assets.map(row => {
    const entry = expected.get(row?.sku);
    if (!entry || seen.has(row.sku) || entry.handle !== row.handle || entry.kind !== row.kind || entry.material !== row.material) throw Error('Invalid or repeated catalog SKU.');
    const file = (entry.kind === 'swatch' ? 'swatches/' : 'products/' + entry.handle + '/') + entry.material + '.jpg';
    if (row.file !== file || !/^[a-f0-9]{64}$/.test(row.sha256) || !['generated-preview','source-preview'].includes(row.review) || !Number.isInteger(row.width) || !Number.isInteger(row.height) || row.width < 512 || row.height < 512) throw Error('Invalid asset descriptor: ' + row.sku);
    if (row.review === 'source-preview' && (!entry.sourceFile || row.sourceFile !== entry.sourceFile || entry.kind !== 'product')) throw Error('Invalid source photograph mapping: ' + row.sku);
    if (row.review === 'generated-preview' && row.sourceFile !== undefined) throw Error('Generated preview cannot claim an original packshot.');
    seen.add(row.sku);
    return { ...entry, file, sha256: row.sha256, width: row.width, height: row.height, review: row.review };
  });
}
export function readPack(manifestPath) {
  const root = realpathSync(dirname(resolve(manifestPath)));
  const expected = expectedCatalog();
  const assets = validateManifest(JSON.parse(readFileSync(manifestPath,'utf8')), expected).map(entry => {
    const path = realpathSync(resolve(root, entry.file));
    if (!path.startsWith(root + sep)) throw Error('Asset escapes media pack.');
    const bytes = readFileSync(path);
    if (bytes.length > 15 * 1024 * 1024 || bytes.length < 4 || bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255 || sha(bytes) !== entry.sha256) throw Error('Invalid image bytes: ' + entry.sku);
    if (entry.review === 'source-preview' && sha(readFileSync(resolve(dirname(seedFile), entry.sourceFile))) !== entry.sha256) throw Error('Source photograph bytes differ: ' + entry.sku);
    return { ...entry, bytes };
  });
  const provided = new Set(assets.map(row => row.sku));
  const missing = [...expected.keys()].filter(sku => !provided.has(sku));
  return { assets, expected: expected.size, missing };
}
export function flags(argv = process.argv.slice(2)) {
  const manifestPath = argv[0];
  if (!manifestPath || manifestPath.startsWith('--') || argv.slice(1).some(arg => !['--apply','--reviewed'].includes(arg))) throw Error('Usage: <manifest.json> [--apply --reviewed]');
  const apply = argv.includes('--apply');
  if (apply && !argv.includes('--reviewed')) throw Error('Review every generated image against the original product before --apply --reviewed.');
  return { manifestPath, apply };
}
export function label(material) { return material.replaceAll('-', ' ').replace(/^./, s => s.toUpperCase()); }
