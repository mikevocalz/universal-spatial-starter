/// <reference types="@webgpu/types" />
import type { Skia, Surface } from 'skia-wasm';

/**
 * The skia-wasm build the copied assets come from. tooling/copy-skia-web-assets.mjs
 * writes them to public/skia-wasm/<version>/, and runtime.test.ts fails when
 * this constant and the installed package disagree.
 */
export const SKIA_WASM_VERSION = '0.1.0';

/** URL of the Emscripten module; skia-wasm.wasm is fetched from the same folder. */
export function skiaWasmModuleUrl(base = '/skia-wasm'): string {
  return `${base}/${SKIA_WASM_VERSION}/skia-wasm.js`;
}

/** Resolve the standalone library beside its Emscripten module, against the page (not a bundle chunk). */
export function skiaWasmAssetUrls(moduleUrl: string, pageUrl: string): { library: string; module: string } {
  const module = new URL(moduleUrl, pageUrl);
  return { library: new URL('index.js', module).href, module: module.href };
}

/**
 * Whose GPUDevice Skia draws with.
 * - `own`: a device of its own, destroyed on dispose.
 * - `shared`: the app-wide device of gpuStore (TypeGPU and three.js scenes),
 *   borrowed and never destroyed here.
 */
export type SkiaWasmDevice = 'own' | 'shared';

/** Why a canvas shows its fallback instead of skia-wasm. */
export type SkiaWasmFailure = 'no-webgpu' | 'no-adapter' | 'init-failed' | 'draw-failed' | 'device-lost';

export class SkiaWasmUnavailable extends Error {
  readonly reason: SkiaWasmFailure;
  constructor(reason: SkiaWasmFailure, cause?: unknown) {
    super(`skia-wasm unavailable: ${reason}`, { cause });
    this.reason = reason;
  }
}

/** True where WebGPU exists. False during server rendering. */
export function hasWebGpu(): boolean {
  return typeof navigator !== 'undefined' && 'gpu' in navigator && Boolean(navigator.gpu);
}

/**
 * The pixel ratio a surface of `width` x `height` units gets: the screen's,
 * capped by `maxPixelRatio` and by the largest texture the device allows.
 */
export function surfacePixelRatio(width: number, height: number, devicePixelRatio: number, maxPixelRatio: number, maxTextureDimension: number): number {
  const ratio = Math.min(devicePixelRatio || 1, maxPixelRatio);
  const side = Math.max(width, height, 1);
  return Math.max(Math.min(ratio, maxTextureDimension / side), 0.01);
}

export interface SkiaWasmSession {
  readonly sk: Skia;
  readonly device: GPUDevice;
  readonly owned: boolean;
  /** Settles when the device is lost, including by dispose() of an owned device. */
  readonly lost: Promise<GPUDeviceLostInfo>;
  /** The current surface, or null before the first resize. */
  surface: Surface | null;
  /** Size the canvas to `width` x `height` units and make a new surface for it. */
  resize(width: number, height: number, devicePixelRatio: number, maxPixelRatio: number): Surface | null;
  /** Unconfigure the canvas and destroy the device if this session owns it. */
  dispose(): void;
}

export interface StartOptions {
  canvas: HTMLCanvasElement;
  device: SkiaWasmDevice;
  moduleUrl: string;
  /** Resolves the shared device. Injected so this module never imports gpuStore (and TypeGPU) for `own` canvases. */
  sharedDevice?: () => Promise<GPUDevice | null>;
}

async function acquireDevice(options: StartOptions): Promise<{ device: GPUDevice; owned: boolean }> {
  if (!hasWebGpu()) throw new SkiaWasmUnavailable('no-webgpu');
  if (options.device === 'shared') {
    const device = await options.sharedDevice?.();
    if (!device) throw new SkiaWasmUnavailable('no-adapter');
    return { device, owned: false };
  }
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) throw new SkiaWasmUnavailable('no-adapter');
  return { device: await adapter.requestDevice({ label: 'skia-wasm' }), owned: true };
}

/**
 * Loads skia-wasm, initialises Graphite on a device and binds it to `canvas`.
 * The library and its wasm load only here, on the client, on first use.
 */
export async function startSkiaWasm(options: StartOptions): Promise<SkiaWasmSession> {
  const { device, owned } = await acquireDevice(options);
  let sk: Skia;
  try {
    // Serve the upstream ESM entry unbundled beside the module and wasm. Its
    // own variable import(url) is otherwise rejected by Metro even if the
    // factory branch is used. Expo, Next and Vite must leave this browser
    // import alone; all three files are versioned and copied by postinstall.
    const urls = skiaWasmAssetUrls(options.moduleUrl, document.baseURI);
    const { Skia } = (await import(/* @metro-ignore */ /* webpackIgnore: true */ /* turbopackIgnore: true */ /* @vite-ignore */ urls.library)) as typeof import('skia-wasm');
    sk = await Skia.init({ device, module: urls.module });
  } catch (error) {
    if (owned) device.destroy();
    throw new SkiaWasmUnavailable('init-failed', error);
  }

  const { canvas } = options;
  let context: GPUCanvasContext | null = null;
  const session: SkiaWasmSession = {
    sk,
    device,
    owned,
    lost: device.lost,
    surface: null,
    resize(width, height, devicePixelRatio, maxPixelRatio) {
      if (width <= 0 || height <= 0) return session.surface;
      const pixelRatio = surfacePixelRatio(width, height, devicePixelRatio, maxPixelRatio, device.limits.maxTextureDimension2D);
      const pixelsX = Math.max(1, Math.round(width * pixelRatio));
      const pixelsY = Math.max(1, Math.round(height * pixelRatio));
      const current = session.surface;
      if (current && current.width === width && current.height === height && canvas.width === pixelsX && canvas.height === pixelsY) return current;
      // sk.surface() reads the canvas's width/height attributes as the size
      // of the drawing (units), then writes the pixel size back into them.
      canvas.width = width;
      canvas.height = height;
      session.surface = sk.surface(canvas, { pixelRatio });
      context = canvas.getContext('webgpu');
      return session.surface;
    },
    dispose() {
      session.surface = null;
      context?.unconfigure();
      context = null;
      if (owned) device.destroy();
    },
  };
  return session;
}
