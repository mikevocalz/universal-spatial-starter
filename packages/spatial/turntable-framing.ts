export interface ModelDimensions {
  readonly width: number;
  readonly height: number;
  readonly depth: number;
}

type Vector = readonly [number, number, number];

/** Place a floor-origin model inside the square or 4:3 inline stage throughout its turn. */
export function turntablePosition(boundsMm: ModelDimensions | undefined, scale: number, offset: Vector, rotation: Vector): [number, number, number] {
  // Older and tilted assets have no reliable upright envelope. Keep their authored staging.
  if (!boundsMm || !(scale > 0) || rotation[0] !== 0 || rotation[2] !== 0) return [0, -0.6, -3.5];

  const metres = scale / 1000;
  const halfHeight = boundsMm.height * metres / 2;
  const radius = Math.hypot(boundsMm.width, boundsMm.depth) * metres / 2 + Math.hypot(offset[0], offset[2]);
  // Viro's web camera has a 90-degree major-axis field of view. Leave an 8% margin
  // on each side and fit the nearest top corner even at the widest (4:3) aspect.
  const fill = 0.84;
  const fitWidth = radius * Math.hypot(1, 1 / fill);
  const fitHeight = radius + halfHeight * (4 / 3) / fill;
  // The authored Y offset already places the mesh base on the floor, including center-pivot assets.
  return [0, -halfHeight, -Math.max(0.12 + radius, fitWidth, fitHeight)];
}
