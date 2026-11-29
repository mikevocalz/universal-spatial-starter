// Reads what the model console and the storefront need from a GLB upload,
// ported from NYC-MON packages/payload/src/collections/glb.ts (readGlb): the
// container check (an upload is a trust boundary), the animation clip names,
// and, for ATELIER, the material slot names, the world-space bounding box and
// the triangle count. Facts are read from the file on every upload and never
// typed by hand.

const GLB_MAGIC = 0x46546c67; // 'glTF'
const CHUNK_JSON = 0x4e4f534a; // 'JSON'
/** Each clip and material becomes a database row; a furniture model has a handful. */
const MAX_CLIPS = 200;
const MAX_MATERIALS = 200;
const MAX_NAME = 128;

export interface GlbFacts {
  animationClips: string[];
  /** Material names in file order, the slots a variant option can retexture. */
  materialSlots: string[];
  /** World-space extent in millimetres (glTF units are metres), or null without positions. */
  boundsMm: { width: number; height: number; depth: number } | null;
  triangles: number;
}

type Accessor = { bufferView?: number; sparse?: unknown; count?: number; min?: number[]; max?: number[]; normalized?: boolean; componentType?: number };
type Primitive = { attributes?: { POSITION?: number }; indices?: number; mode?: number };
type GltfNode = { mesh?: number; children?: number[]; matrix?: number[]; translation?: number[]; rotation?: number[]; scale?: number[] };
type GltfJson = {
  animations?: { name?: string; samplers?: { interpolation?: string }[] }[];
  materials?: { name?: string }[];
  meshes?: { primitives?: Primitive[] }[];
  accessors?: Accessor[];
  nodes?: GltfNode[];
  scenes?: { nodes?: number[] }[];
  scene?: number;
};

type Mat4 = number[];
const IDENTITY: Mat4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

// Column-major, as glTF stores it.
const multiply = (a: Mat4, b: Mat4): Mat4 => {
  const out = new Array<number>(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) out[c * 4 + r] = (out[c * 4 + r] ?? 0) + (a[k * 4 + r] ?? 0) * (b[c * 4 + k] ?? 0);
  return out;
};

const localMatrix = (node: GltfNode): Mat4 => {
  if (node.matrix?.length === 16) return node.matrix;
  const [tx = 0, ty = 0, tz = 0] = node.translation ?? [];
  const [x = 0, y = 0, z = 0, w = 1] = node.rotation ?? [];
  const [sx = 1, sy = 1, sz = 1] = node.scale ?? [];
  return [
    (1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
    2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0,
    tx, ty, tz, 1,
  ];
};

// KHR_mesh_quantization stores POSITION as normalized integers; min/max are in that integer space.
const NORMALIZED_MAX: Record<number, number> = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };
const dequantize = (value: number, accessor: Accessor) => {
  const max = accessor.normalized && accessor.componentType ? NORMALIZED_MAX[accessor.componentType] : undefined;
  return max ? Math.max(value / max, -1) : value;
};

/** Triangles one primitive draws: lists, strips and fans count; points and lines draw none. */
function primitiveTriangles(primitive: Primitive, accessors: Accessor[]): number {
  const mode = primitive.mode ?? 4;
  const source = primitive.indices ?? primitive.attributes?.POSITION;
  const count = source === undefined ? 0 : (accessors[source]?.count ?? 0);
  if (mode === 4) return Math.floor(count / 3);
  if (mode === 5 || mode === 6) return Math.max(0, count - 2);
  return 0;
}

/** Throws with a plain-language reason when `buf` is not a glTF 2.0 binary. */
export function readGlb(buf: Uint8Array): GlbFacts {
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  if (buf.byteLength < 20) throw new Error('This file is too small to be a GLB model.');
  if (view.getUint32(0, true) !== GLB_MAGIC) throw new Error('This file is not a GLB model. Export it from Blender as glTF Binary (.glb).');
  if (view.getUint32(4, true) !== 2) throw new Error('This GLB is not glTF 2.0. Re-export it as glTF 2.0.');
  if (view.getUint32(8, true) !== buf.byteLength) throw new Error('This GLB is cut short or padded. Export it again.');
  const jsonLength = view.getUint32(12, true);
  if (view.getUint32(16, true) !== CHUNK_JSON || 20 + jsonLength > buf.byteLength) throw new Error('This GLB has no readable glTF header.');
  let json: GltfJson;
  try {
    json = JSON.parse(new TextDecoder().decode(buf.subarray(20, 20 + jsonLength))) as GltfJson;
  } catch {
    throw new Error('This GLB has no readable glTF header.');
  }

  const animations = Array.isArray(json.animations) ? json.animations : [];
  const meshes = Array.isArray(json.meshes) ? json.meshes : [];
  const accessors = Array.isArray(json.accessors) ? json.accessors : [];
  const materials = Array.isArray(json.materials) ? json.materials : [];
  const animationClips = animations.map((clip, index) => (typeof clip?.name === 'string' && clip.name ? clip.name : `animation_${index}`).slice(0, MAX_NAME));
  const materialSlots = materials.map((material, index) => (typeof material?.name === 'string' && material.name ? material.name : `material_${index}`).slice(0, MAX_NAME));
  if (animationClips.length > MAX_CLIPS) throw new Error(`This GLB has ${animationClips.length} animation clips. Keep it to ${MAX_CLIPS} or fewer.`);
  if (materialSlots.length > MAX_MATERIALS) throw new Error(`This GLB has ${materialSlots.length} materials. Keep it to ${MAX_MATERIALS} or fewer.`);
  // Viro's loader is stricter than the glTF spec on these two; both fail the
  // load in the viewer and in AR, so catch them at upload.
  if (accessors.some((accessor) => accessor?.bufferView === undefined && accessor?.sparse === undefined)) {
    throw new Error('This GLB has empty accessors that Viro cannot load. Re-export it from Blender as glTF Binary.');
  }
  if (animations.some((clip) => Array.isArray(clip?.samplers) && clip.samplers.some((sampler) => typeof sampler?.interpolation !== 'string'))) {
    throw new Error('An animation in this GLB has no interpolation mode, which Viro cannot load. Re-export it from Blender as glTF Binary.');
  }

  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  let triangles = 0;
  const nodes = Array.isArray(json.nodes) ? [...json.nodes] : [];
  const visit = (index: number, parent: Mat4, depth: number) => {
    const node = nodes[index];
    if (!node || depth > 64) return;
    const world = multiply(parent, localMatrix(node));
    const mesh = node.mesh === undefined ? undefined : meshes[node.mesh];
    for (const primitive of Array.isArray(mesh?.primitives) ? mesh.primitives : []) {
      triangles += primitiveTriangles(primitive, accessors);
      const accessor = primitive.attributes?.POSITION === undefined ? undefined : accessors[primitive.attributes.POSITION];
      if (accessor?.min?.length !== 3 || accessor.max?.length !== 3) continue;
      const [x0 = 0, y0 = 0, z0 = 0] = accessor.min.map((v) => dequantize(v, accessor));
      const [x1 = 0, y1 = 0, z1 = 0] = accessor.max.map((v) => dequantize(v, accessor));
      for (const cx of [x0, x1]) for (const cy of [y0, y1]) for (const cz of [z0, z1]) {
        for (let axis = 0; axis < 3; axis++) {
          const value = (world[axis] ?? 0) * cx + (world[4 + axis] ?? 0) * cy + (world[8 + axis] ?? 0) * cz + (world[12 + axis] ?? 0);
          min[axis] = Math.min(min[axis]!, value);
          max[axis] = Math.max(max[axis]!, value);
        }
      }
    }
    for (const child of node.children ?? []) visit(child, world, depth + 1);
  };
  if (nodes.length === 0) {
    // No node tree: read every mesh at its own size.
    nodes.push(...meshes.map((_, mesh) => ({ mesh })));
  }
  const roots = json.scenes?.[json.scene ?? 0]?.nodes ?? nodes.map((_, i) => i).filter((i) => !nodes.some((n) => n.children?.includes(i)));
  for (const root of roots) visit(root, IDENTITY, 0);

  const extent = (axis: number) => Math.round((max[axis]! - min[axis]!) * 1000);
  const boundsMm = Number.isFinite(max[0]! - min[0]!) ? { width: extent(0), height: extent(1), depth: extent(2) } : null;
  return { animationClips, materialSlots, boundsMm, triangles };
}

/** Allowed gap between a model's bounding box and the product's declared size: AR places furniture at true size. */
export const SCALE_TOLERANCE = 0.02;

/**
 * Each axis where the model, at `scale`, differs from the declared dimensions
 * by more than {@link SCALE_TOLERANCE}, worded for the merchant. Empty means
 * the model will stand in the room at the size the product page states.
 */
export function scaleMismatches(
  boundsMm: { width: number; height: number; depth: number },
  scale: number,
  declaredMm: { width?: number | null; height?: number | null; depth?: number | null },
): string[] {
  const problems: string[] = [];
  for (const axis of ['width', 'depth', 'height'] as const) {
    const declared = declaredMm[axis];
    if (typeof declared !== 'number' || declared <= 0) continue;
    const actual = Math.round(boundsMm[axis] * scale);
    const gap = Math.abs(actual - declared) / declared;
    if (gap > SCALE_TOLERANCE) problems.push(`${axis} is ${actual} mm in the model and ${declared} mm on the product (${Math.round(gap * 1000) / 10}% apart)`);
  }
  return problems;
}
