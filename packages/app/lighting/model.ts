// Lighting simulation (Studio+, `lighting` in packages/billing plans): one
// model of daylight through a window plus the room's own lamps, read by every
// renderer that draws a room or a piece. three.js in the web configurator,
// Viro on phones and headsets, and the Skia floor plan each map this rig to
// their own units. Imports nothing, so Node, Metro and Next all load it.

export const LIGHTING_PRESETS = ['warm', 'neutral', 'cool'] as const;
export type LightingPreset = (typeof LIGHTING_PRESETS)[number];

export const FIRST_HOUR = 6;
export const LAST_HOUR = 20;

/** A saved room's lighting, as Payload stores it; null is the Free default (no simulation). */
export interface LightingSetting {
  readonly preset: LightingPreset;
  readonly hour: number;
}

export const DEFAULT_LIGHTING: LightingSetting = { preset: 'neutral', hour: 14 };

/** The lamps each preset stands for, as a correlated colour temperature. */
export const PRESET_KELVIN: Readonly<Record<LightingPreset, number>> = { warm: 2700, neutral: 4000, cool: 6500 };

export type Rgb = readonly [number, number, number];

/** The rig every renderer draws from. Directions point from the light toward the scene, y up, -z away from the viewer. */
export interface LightRig {
  /** The sun through the window. `elevation` is 0 at the horizon, 1 straight overhead. */
  readonly sun: { readonly direction: readonly [number, number, number]; readonly color: Rgb; readonly strength: number; readonly elevation: number };
  /** The lamps and the bounce off the walls: sky-side and floor-side colours. */
  readonly fill: { readonly sky: Rgb; readonly ground: Rgb; readonly strength: number };
}

export function isLightingPreset(value: unknown): value is LightingPreset {
  return typeof value === 'string' && (LIGHTING_PRESETS as readonly string[]).includes(value);
}

export function clampHour(hour: number): number {
  return Math.min(LAST_HOUR, Math.max(FIRST_HOUR, Math.round(hour)));
}

/** Reads `{ preset, hour }` from a document; anything else is null (off). */
export function lightingFrom(value: unknown): LightingSetting | null {
  if (typeof value !== 'object' || value === null) return null;
  const { preset, hour } = value as { preset?: unknown; hour?: unknown };
  if (!isLightingPreset(preset)) return null;
  return { preset, hour: typeof hour === 'number' && Number.isFinite(hour) ? clampHour(hour) : DEFAULT_LIGHTING.hour };
}

/**
 * Black-body colour for a temperature, 1000 K to 40000 K, in 0..1 sRGB.
 * Tanner Helland's fit to Mitchell Charity's black-body table
 * (tannerhelland.com/2012/09/18/convert-temperature-rgb-algorithm-code.html),
 * the same curve most lighting tools use for a "colour temperature" slider.
 */
export function kelvinToRgb(kelvin: number): Rgb {
  const t = Math.min(40000, Math.max(1000, kelvin)) / 100;
  const clamp = (v: number) => Math.min(255, Math.max(0, v)) / 255;
  const r = t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -0.1332047592);
  const g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * Math.pow(t - 60, -0.0755148492);
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  return [clamp(r), clamp(g), clamp(b)];
}

const mix = (a: Rgb, b: Rgb, k: number): Rgb => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/**
 * The rig for a setting. The sun rises at FIRST_HOUR on the viewer's left
 * (light travelling +x), peaks at 13:00 at 55° behind the viewer, and sets
 * at LAST_HOUR on the right.
 * Low sun is warmer and weaker (about 2500 K near the horizon, 5500 K at
 * noon); the preset tints the fill, which carries the room's lamps, and takes
 * over as the sun goes down.
 */
export function lightRig(setting: LightingSetting): LightRig {
  const hour = clampHour(setting.hour);
  const span = LAST_HOUR - FIRST_HOUR;
  const dayT = (hour - FIRST_HOUR) / span; // 0 at sunrise, 1 at dusk
  const elevation = Math.sin(Math.PI * dayT); // 0..1..0
  const altitude = (elevation * 55 * Math.PI) / 180;
  const azimuth = Math.PI * (dayT - 0.5); // -90° (east) .. +90° (west)
  // From the light toward the scene: the sun stands in front-left/right, above.
  const dx = -Math.sin(azimuth) * Math.cos(altitude);
  const dy = -Math.max(Math.sin(altitude), 0.08);
  const dz = -Math.cos(azimuth) * Math.cos(altitude) * 0.6;
  const len = Math.hypot(dx, dy, dz);
  const sunKelvin = 2500 + 3000 * elevation;
  const lamp = kelvinToRgb(PRESET_KELVIN[setting.preset]);
  const sky = mix(lamp, kelvinToRgb(7500), 0.5 * elevation);
  return {
    sun: { direction: [dx / len, dy / len, dz / len], color: kelvinToRgb(sunKelvin), strength: 0.25 + 0.75 * elevation, elevation },
    fill: { sky, ground: mix(lamp, [0.55, 0.5, 0.45], 0.5), strength: 0.55 + 0.25 * (1 - elevation) },
  };
}

/** `#rrggbb` for a 0..1 colour. */
export function rgbHex(color: Rgb): string {
  return `#${color.map((c) => Math.round(Math.min(1, Math.max(0, c)) * 255).toString(16).padStart(2, '0')).join('')}`;
}

/**
 * The sun's shadow on a floor plan, seen from above: the offset a footprint's
 * shadow falls at, in millimetres per millimetre of the piece's height, and
 * how dark it is. The window is the plan's front wall (y = depth, the side
 * the viewer stands on), so light travelling away from the viewer (-z)
 * throws shadows toward the back wall: -z on the scene is -y on the plan.
 */
export function planShadow(rig: LightRig): { readonly dx: number; readonly dy: number; readonly opacity: number } {
  const [x, y, z] = rig.sun.direction;
  const reach = Math.min(2.5, 1 / Math.max(0.2, -y));
  const flat = Math.hypot(x, z) || 1;
  return { dx: (x / flat) * reach * 0.35, dy: (z / flat) * reach * 0.35, opacity: 0.12 + 0.18 * rig.sun.elevation };
}

/** "Warm light, 5 pm": the setting in words, for labels and the export footer. */
export function hourLabel(hour: number): string {
  const h = clampHour(hour);
  return `${((h + 11) % 12) + 1} ${h < 12 ? 'am' : 'pm'}`;
}

/** The rig in Viro's terms: lux-like intensities (a directional light defaults to 1000) and hex colours. */
export interface ViroLightingValues {
  readonly ambientColor: string;
  readonly ambientIntensity: number;
  readonly sunColor: string;
  readonly sunIntensity: number;
  readonly sunDirection: readonly [number, number, number];
}

export function viroLighting(rig: LightRig): ViroLightingValues {
  return {
    ambientColor: rgbHex(mix(rig.fill.sky, rig.fill.ground, 0.4)),
    ambientIntensity: Math.round(320 * rig.fill.strength),
    sunColor: rgbHex(rig.sun.color),
    sunIntensity: Math.round(1100 * rig.sun.strength),
    sunDirection: rig.sun.direction,
  };
}
