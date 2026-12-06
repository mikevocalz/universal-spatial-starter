import type { ImageRef } from '../content/model.ts';

// Only checked-in ATELIER pack files. Held-back, missing and merchant-created
// media do not get a made-up replacement. Payload's published art wins.
// Pixel size per file (read from packages/assets/seed/media/products), so a
// gallery and the Lightbox can draw each photo at its own proportions.
type PhotoSize = readonly [width: number, height: number];
const files = new Map<string, PhotoSize>();

function register(view: string, size: PhotoSize, handles: readonly string[]) {
  for (const handle of handles) files.set(`${handle}-${view}.jpg`, size);
}

register('lifestyle', [1024, 1280], [
  'atlas-task-chair', 'canto-dining-chair', 'fathom-tallboy', 'kiln-wall-sconce',
  'lantern-portable-lamp', 'quarry-side-table', 'sill-counter-stool',
]);
register('lifestyle', [1264, 848], [
  'arc-sofa', 'solace-swivel-chair', 'terra-dining-table',
]);
register('lifestyle', [1536, 1024], [
  'arbor-extending-table', 'atoll-outdoor-sofa', 'basalt-fire-table', 'bower-bedroom-bench',
  'cove-loveseat', 'drift-daybed', 'form-lounge-chair', 'harbor-sectional',
  'hearth-bed', 'keel-dining-bench', 'ledger-shelving', 'linea-writing-desk',
  'loom-ottoman', 'lune-upholstered-bed', 'mesa-coffee-table', 'nave-sideboard',
  'pillar-console', 'ridge-armchair', 'shore-lounge-chair', 'slate-desk',
  'sol-sun-lounger', 'strata-media-unit', 'terrace-dining-table', 'tide-bench',
  'trio-chandelier', 'vale-accent-chair', 'weft-dresser',
]);
register('lifestyle', [832, 1040], [
  'beacon-floor-lamp', 'cairn-nightstand', 'ember-table-lamp', 'folio-cabinet',
  'orb-pendant', 'perch-stool', 'pier-outdoor-chair', 'reed-bookcase',
]);
register('lifestyle', [928, 1152], [
  'halo-floor-lamp',
]);
register('packshot', [1024, 1280], [
  'atoll-outdoor-sofa', 'bower-bedroom-bench', 'brim-bar-stool', 'canto-dining-chair',
  'cove-loveseat', 'dune-sofa', 'fathom-tallboy', 'form-lounge-chair',
  'grove-round-table', 'harbor-sectional', 'keel-dining-bench', 'kiln-wall-sconce',
  'lantern-portable-lamp', 'ledger-shelving', 'linea-writing-desk', 'loom-ottoman',
  'mesa-coffee-table', 'nave-sideboard', 'orb-pendant', 'pillar-console',
  'quarry-side-table', 'ridge-armchair', 'sable-wardrobe', 'shore-lounge-chair',
  'sill-counter-stool', 'slate-desk', 'terra-dining-table', 'terrace-dining-table',
  'trio-chandelier', 'vale-accent-chair', 'weft-dresser',
]);
register('packshot', [832, 1040], [
  'basalt-fire-table', 'beacon-floor-lamp', 'cairn-nightstand', 'ember-table-lamp',
  'folio-cabinet', 'hearth-bed', 'lune-upholstered-bed', 'perch-stool',
  'pier-outdoor-chair', 'reed-bookcase', 'sol-sun-lounger', 'strata-media-unit',
  'tide-bench',
]);
register('packshot', [928, 1152], [
  'arc-sofa', 'drift-daybed', 'halo-floor-lamp', 'solace-swivel-chair',
]);
register('wide', [1280, 720], [
  'strata-media-unit',
]);

export function isStarterCatalogPhoto(filename: string): boolean {
  return files.has(filename);
}

export function starterCatalogPhotos(handle: string, title: string): ImageRef[] {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(handle)) return [];
  return (['packshot', 'lifestyle'] as const).flatMap((view) => {
    const filename = `${handle}-${view}.jpg`;
    const size = files.get(filename);
    return size ? [{
      kind: 'remote' as const,
      url: `/api/catalog-photos/${filename}`,
      width: size[0],
      height: size[1],
      alt: view === 'packshot' ? `${title} on a warm off-white backdrop` : `${title} in a room`,
    }] : [];
  });
}
