type Bounds = { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number };

/** Fit all eight corners through Viro's 90° major-axis projection at this orbit and viewport. */
export function previewFraming(bounds: Bounds | null | undefined, aspect: number, yaw: number, pitch: number) {
  const b = bounds && Object.values(bounds).every(Number.isFinite) ? bounds : { minX: -.5, maxX: .5, minY: -.5, maxY: .5, minZ: -.5, maxZ: .5 };
  const width = b.maxX - b.minX, height = b.maxY - b.minY, depth = b.maxZ - b.minZ;
  const size = Math.max(.0001, width, height, depth);
  const tanX = Math.min(1, Math.max(.05, aspect)), tanY = Math.min(1, 1 / Math.max(.05, aspect));
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pitch), sx = Math.sin(pitch);
  let distance = .15;
  for (const x of [-width / (2 * size), width / (2 * size)])
    for (const y of [-height / (2 * size), height / (2 * size)])
      for (const z of [-depth / (2 * size), depth / (2 * size)]) {
        const rx = cy * x + sy * z, rz = -sy * x + cy * z;
        const ry = cx * y - sx * rz, cameraZ = sx * y + cx * rz;
        distance = Math.max(distance, cameraZ + Math.max(.12, Math.abs(rx) / (.84 * tanX), Math.abs(ry) / (.84 * tanY)));
      }
  return { distance, scale: 1 / size, centre: [(b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2, (b.minZ + b.maxZ) / 2] as const };
}
