import type { MaterialMapping } from '../content/model';

export type BaseColor = readonly [number, number, number];

// Vale's upholstery has a packed ivory fabric atlas with unrelated UV islands.
// Dye its existing weave in linear RGB, using the sage and ivory albedo samples.
export function authoredFinish(modelUrl: string | undefined, mapping: MaterialMapping | undefined): BaseColor | undefined {
  if (modelUrl === 'https://atelier-studio-media.b-cdn.net/spatial-models/vale-accent-chair.glb' && mapping?.slot === 'upholstery'
    && !mapping.swatchUrl && mapping.swatch?.kind === 'bundled' && mapping.swatch.key === 'swatches/sage-wool') {
    return [0.29, 0.43, 0.32];
  }
  return undefined;
}
