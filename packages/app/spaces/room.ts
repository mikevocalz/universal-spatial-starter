// A room project as the app edits it, and the rules the editor applies
// before anything reaches Payload. The server checks the same limits
// (packages/payload/src/rooms/rules.ts); keep the numbers in step.
// Imports nothing, so Node, Metro and Next all load it.

export const ROOM_MIN_MM = 1000;
export const ROOM_MAX_MM = 30000;
export const ROOM_MAX_HEIGHT_MM = 8000;
export const MAX_PLACEMENTS = 60;
export const FREE_ROTATION_STEP = 90;
export const ADVANCED_ROTATION_STEP = 15;
/** The editor's move step: two inches. */
export const NUDGE_MM = 51;

export type MeasuredWith = 'manual' | 'ar-plane';

export interface RoomSize {
  readonly widthMm: number;
  readonly depthMm: number;
  readonly heightMm: number;
}

/** A product's footprint on the floor, unrotated: width along x, depth along y. */
export interface Footprint {
  readonly widthMm: number;
  readonly depthMm: number;
}

/** One piece on the plan. x and y are its centre, in mm from the room's top-left corner. */
export interface Placement {
  /** Stable within the project; a new piece gets a fresh one. */
  readonly key: string;
  /** Payload product id (the relationship value). */
  readonly productId: string;
  readonly handle: string;
  readonly title: string;
  readonly materialKey: string;
  /** The product's material options, for the editor's picker. Read from the product, never stored. `premium` is a Studio+ finish. */
  readonly materials: readonly { readonly key: string; readonly name: string; readonly premium?: boolean }[];
  readonly footprint: Footprint;
  readonly xMm: number;
  readonly yMm: number;
  readonly rotationDeg: number;
}

/** The room's simulated light (Studio+); null is off, the Free default. Matches packages/app/lighting LightingSetting. */
export interface RoomLighting {
  readonly preset: 'warm' | 'neutral' | 'cool';
  readonly hour: number;
}

export interface RoomProject {
  /** Absent until the first save. */
  readonly id: string | null;
  readonly name: string;
  readonly notes: string;
  readonly size: RoomSize;
  readonly measuredWith: MeasuredWith;
  readonly placements: readonly Placement[];
  readonly sharedWithDesigner: boolean;
  readonly lighting: RoomLighting | null;
  readonly updatedAt: string | null;
}

export const DEFAULT_ROOM: RoomSize = { widthMm: 4200, depthMm: 3600, heightMm: 2700 };

export function emptyProject(name: string, size: RoomSize = DEFAULT_ROOM, measuredWith: MeasuredWith = 'manual'): RoomProject {
  return { id: null, name, notes: '', size, measuredWith, placements: [], sharedWithDesigner: false, lighting: null, updatedAt: null };
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const isWhole = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value);

/** A side length the editor accepts, or the reason it does not. */
export function sideProblem(value: number, max = ROOM_MAX_MM): string | null {
  if (!isWhole(value) || value < ROOM_MIN_MM || value > max) return `Enter a length from ${formatFeetInches(ROOM_MIN_MM)} to ${formatFeetInches(max)}, for example 13′ 6″.`;
  return null;
}

/** Rounds a rotation to the editor's step and keeps it in [0, 360). */
export function snapRotation(degrees: number, step: number): number {
  const snapped = Math.round(degrees / step) * step;
  return ((snapped % 360) + 360) % 360;
}

/** The footprint's extent on the plan after rotation: an axis-aligned box. */
export function rotatedExtent(footprint: Footprint, rotationDeg: number): Footprint {
  const r = (rotationDeg * Math.PI) / 180;
  const c = Math.abs(Math.cos(r));
  const s = Math.abs(Math.sin(r));
  return {
    widthMm: Math.round(footprint.widthMm * c + footprint.depthMm * s),
    depthMm: Math.round(footprint.widthMm * s + footprint.depthMm * c),
  };
}

/** Moves a centre so the rotated footprint stays inside the room (a piece larger than the room centres on that axis). */
export function keepInside(size: RoomSize, footprint: Footprint, rotationDeg: number, xMm: number, yMm: number): { xMm: number; yMm: number } {
  const extent = rotatedExtent(footprint, rotationDeg);
  const halfW = extent.widthMm / 2;
  const halfD = extent.depthMm / 2;
  const x = halfW * 2 >= size.widthMm ? size.widthMm / 2 : clamp(xMm, halfW, size.widthMm - halfW);
  const y = halfD * 2 >= size.depthMm ? size.depthMm / 2 : clamp(yMm, halfD, size.depthMm - halfD);
  return { xMm: Math.round(x), yMm: Math.round(y) };
}

interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export function boxOf(placement: Placement): Box {
  const extent = rotatedExtent(placement.footprint, placement.rotationDeg);
  return {
    left: placement.xMm - extent.widthMm / 2,
    top: placement.yMm - extent.depthMm / 2,
    right: placement.xMm + extent.widthMm / 2,
    bottom: placement.yMm + extent.depthMm / 2,
  };
}

/** Keys of pieces whose footprints overlap another piece. Touching edges do not count. */
export function overlapping(placements: readonly Placement[]): ReadonlySet<string> {
  const hits = new Set<string>();
  const boxes = placements.map(boxOf);
  for (let i = 0; i < placements.length; i++) {
    for (let j = i + 1; j < placements.length; j++) {
      const a = boxes[i]!;
      const b = boxes[j]!;
      if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) {
        hits.add(placements[i]!.key);
        hits.add(placements[j]!.key);
      }
    }
  }
  return hits;
}

/** Choose the closest free position to the centre, using room walls and existing furniture edges as candidates. */
export function dropPoint(size: RoomSize, placements: readonly Placement[], footprint: Footprint): { xMm: number; yMm: number } {
  const centre = keepInside(size, footprint, 0, size.widthMm / 2, size.depthMm / 2);
  if (!placements.length) return centre;
  const halfW = footprint.widthMm / 2;
  const halfD = footprint.depthMm / 2;
  const boxes = placements.map(boxOf);
  for (const gap of [NUDGE_MM, 0]) {
    const xs = new Set([centre.xMm, Math.ceil(halfW), Math.floor(size.widthMm - halfW)]);
    const ys = new Set([centre.yMm, Math.ceil(halfD), Math.floor(size.depthMm - halfD)]);
    for (const box of boxes) {
      xs.add(Math.floor(box.left - halfW - gap)).add(Math.ceil(box.right + halfW + gap));
      ys.add(Math.floor(box.top - halfD - gap)).add(Math.ceil(box.bottom + halfD + gap));
    }
    let closest: { xMm: number; yMm: number } | null = null;
    let best = Infinity;
    for (const x of xs) for (const y of ys) {
      if (x - halfW < 0 || x + halfW > size.widthMm || y - halfD < 0 || y + halfD > size.depthMm) continue;
      const distance = (x - centre.xMm) ** 2 + (y - centre.yMm) ** 2;
      if (distance >= best || boxes.some(b => x - halfW < b.right + gap && x + halfW > b.left - gap && y - halfD < b.bottom + gap && y + halfD > b.top - gap)) continue;
      closest = { xMm: x, yMm: y };
      best = distance;
    }
    if (closest) return closest;
  }
  return centre;
}

/** Re-fits every piece after the room changes size, so none is left outside the walls. */
export function refit(project: RoomProject, size: RoomSize): RoomProject {
  return {
    ...project,
    size,
    placements: project.placements.map((p) => ({ ...p, ...keepInside(size, p.footprint, p.rotationDeg, p.xMm, p.yMm) })),
  };
}

/** One bag line per piece and material: two oak chairs are one line of two. */
export interface RoomBagLine {
  readonly productId: string;
  readonly handle: string;
  readonly materialKey: string;
  readonly quantity: number;
}

export function roomBagLines(placements: readonly Placement[]): RoomBagLine[] {
  const lines = new Map<string, RoomBagLine>();
  for (const p of placements) {
    const key = `${p.productId}:${p.materialKey}`;
    const found = lines.get(key);
    lines.set(key, { productId: p.productId, handle: p.handle, materialKey: p.materialKey, quantity: (found?.quantity ?? 0) + 1 });
  }
  return [...lines.values()];
}

/** The body Payload stores. Footprint, title, handle and materials are read back from the product, never stored. */
export function toPayload(project: RoomProject) {
  return {
    name: project.name.trim().slice(0, 120),
    notes: project.notes.slice(0, 2000),
    widthMm: project.size.widthMm,
    depthMm: project.size.depthMm,
    heightMm: project.size.heightMm,
    measuredWith: project.measuredWith,
    sharedWithDesigner: project.sharedWithDesigner,
    // Off is sent as an empty preset, so a Free save can turn it off and the server sees no new setting.
    lighting: project.lighting ? { preset: project.lighting.preset, hour: project.lighting.hour } : { preset: null, hour: null },
    placements: project.placements.map((p) => ({
      product: /^\d+$/.test(p.productId) ? Number(p.productId) : p.productId,
      materialKey: p.materialKey,
      xMm: Math.round(p.xMm),
      yMm: Math.round(p.yMm),
      rotationDeg: p.rotationDeg,
    })),
  };
}

type Doc = Record<string, unknown>;
const isDoc = (value: unknown): value is Doc => typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown) => (typeof value === 'string' ? value : '');
const num = (value: unknown, fallback: number) => (typeof value === 'number' && Number.isFinite(value) ? value : fallback);
const idText = (value: unknown) => (typeof value === 'number' || typeof value === 'string' ? String(value) : '');

/**
 * Reads a `room-projects` document at depth 2 (the product, and its materials). A placement whose product
 * is gone (deleted, or unpublished and so unpopulated) is dropped: the plan
 * cannot draw a footprint it does not know.
 */
export function fromPayload(doc: unknown): RoomProject | null {
  if (!isDoc(doc) || idText(doc.id) === '') return null;
  const size = { widthMm: num(doc.widthMm, DEFAULT_ROOM.widthMm), depthMm: num(doc.depthMm, DEFAULT_ROOM.depthMm), heightMm: num(doc.heightMm, DEFAULT_ROOM.heightMm) };
  const placements: Placement[] = [];
  for (const [index, row] of (Array.isArray(doc.placements) ? doc.placements : []).entries()) {
    if (!isDoc(row) || !isDoc(row.product)) continue;
    const product = row.product;
    const dims = isDoc(product.dimensionsMm) ? product.dimensionsMm : null;
    if (!dims) continue;
    placements.push({
      key: text(row.id) || `p${index}`,
      productId: idText(product.id),
      handle: text(product.handle),
      title: text(product.title),
      materialKey: text(row.materialKey),
      materials: (Array.isArray(product.materials) ? product.materials : []).filter(isDoc).map((m) => ({ key: text(m.key), name: text(m.name), premium: m.premium === true })).filter((m) => m.key !== '' && m.name !== ''),
      footprint: { widthMm: num(dims.width, 1000), depthMm: num(dims.depth, 1000) },
      xMm: num(row.xMm, size.widthMm / 2),
      yMm: num(row.yMm, size.depthMm / 2),
      rotationDeg: num(row.rotationDeg, 0),
    });
  }
  return {
    id: idText(doc.id),
    name: text(doc.name),
    notes: text(doc.notes),
    size,
    measuredWith: doc.measuredWith === 'ar-plane' ? 'ar-plane' : 'manual',
    placements,
    sharedWithDesigner: doc.sharedWithDesigner === true,
    lighting: roomLighting(doc.lighting),
    updatedAt: text(doc.updatedAt) || null,
  };
}

function roomLighting(value: unknown): RoomLighting | null {
  if (!isDoc(value)) return null;
  const preset = value.preset;
  if (preset !== 'warm' && preset !== 'neutral' && preset !== 'cool') return null;
  const hour = typeof value.hour === 'number' && Number.isInteger(value.hour) && value.hour >= 6 && value.hour <= 20 ? value.hour : 14;
  return { preset, hour };
}

/** A short line for the room list: "13′ 9″ × 11′ 10″, 5 pieces". */
export function roomSummary(project: RoomProject): string {
  const pieces = project.placements.length;
  return `${formatFeetInches(project.size.widthMm)} × ${formatFeetInches(project.size.depthMm)}, ${pieces === 1 ? '1 piece' : `${pieces} pieces`}`;
}

const MM_PER_INCH = 25.4;

/** 4115 mm → `13′ 6″`, rounded to the nearest inch (v1 sells in the US, docs/adr/0007). */
export function formatFeetInches(mm: number): string {
  const totalInches = Math.round(mm / MM_PER_INCH);
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches % 12;
  return inches === 0 ? `${feet}′` : `${feet}′ ${inches}″`;
}

/**
 * Reads a length typed in feet and inches: `13' 6"`, `13′6″`, `13 ft 6 in`,
 * `13'`, `162"`, `162 in`, or bare feet (`13.5`). Answers whole millimetres,
 * or null when the text is not a length.
 */
export function parseFeetInches(input: string): number | null {
  const text = input.trim().toLowerCase().replace(/′|’/g, "'").replace(/″|”|''/g, '"');
  if (text === '') return null;
  const both = /^(\d+(?:\.\d+)?)\s*(?:'|ft|feet|foot)\s*(?:(\d+(?:\.\d+)?)\s*(?:"|in|inch|inches)?)?$/.exec(text);
  const inchesOnly = /^(\d+(?:\.\d+)?)\s*(?:"|in|inch|inches)$/.exec(text);
  const bare = /^(\d+(?:\.\d+)?)$/.exec(text);
  let inches: number;
  if (both) inches = Number(both[1]) * 12 + Number(both[2] ?? 0);
  else if (inchesOnly) inches = Number(inchesOnly[1]);
  else if (bare) inches = Number(bare[1]) * 12;
  else return null;
  return Number.isFinite(inches) ? Math.round(inches * MM_PER_INCH) : null;
}
