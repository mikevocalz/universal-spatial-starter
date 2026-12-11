const terraDimensions = { width: 2400, height: 740, depth: 1100 } as const;

/** Vercel demo previews may run without Payload's media storage or database.
 * Keep the XR device-test route usable with one known, public catalog model.
 * This is deliberately not a catalog substitute for any other deployment. */
export function xrPreviewFixture(handle: string, env: { VERCEL_ENV?: string; ATELIER_DEMO_STORE?: string }) {
  if (env.VERCEL_ENV !== 'preview' || env.ATELIER_DEMO_STORE !== 'true' || handle !== 'terra-dining-table') return;
  return {
    title: 'Terra Dining Table',
    surface: 'floor',
    dimensions: terraDimensions,
    model: {
      url: 'https://atelier-studio-media.b-cdn.net/spatial-models/terra-dining-table.glb',
      scale: 1,
      boundsMm: terraDimensions,
      position: [0, 0, 0],
      rotation: [0, 0, 0],
    },
  } as const;
}
