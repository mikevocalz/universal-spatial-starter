import type { ReactNode } from 'react';
import type { Canvas, Skia } from 'skia-wasm';
import type { SkiaWasmDevice, SkiaWasmFailure } from './runtime';

/** One frame's timing and size, in CSS px. */
export interface SkiaWasmFrame {
  /** Seconds since the scene started. Frozen while paused or under reduced motion. */
  time: number;
  width: number;
  height: number;
  pixelRatio: number;
  reducedMotion: boolean;
}

/** A scene: built once per Skia context, drawn every frame with the latest params. */
export interface SkiaWasmScene<P> {
  draw: (canvas: Canvas, frame: SkiaWasmFrame, params: P) => void;
  /** Free paints, paths and shaders. Images and effects are only freed here. */
  dispose?: () => void;
}

/**
 * Builds a scene from a Skia context. Keep it a module-level function: a new
 * identity rebuilds the scene. It runs again after a lost device comes back.
 */
export type SkiaWasmSetup<P> = (sk: Skia) => SkiaWasmScene<P>;

export type SkiaWasmStatus =
  | { state: 'pending' }
  | { state: 'running'; owned: boolean }
  | { state: 'fallback'; reason: SkiaWasmFailure | 'native' };

export interface SkiaWasmCanvasProps<P> {
  setup: SkiaWasmSetup<P>;
  params: P;
  /** Shown on native, without WebGPU, and when init, drawing or the device fails. */
  fallback: ReactNode;
  /** `own` (default) makes a device for this canvas; `shared` borrows the app's TypeGPU device. */
  device?: SkiaWasmDevice;
  /** Stop the frame loop; the last frame stays on screen. */
  paused?: boolean;
  /** Cap on device pixel ratio. Default 2. */
  maxPixelRatio?: number;
  /** Where public/skia-wasm/<version>/ is served from. Default `/skia-wasm`. */
  assetBase?: string;
  /** Accessible name. Leave unset for a decorative canvas. */
  accessibilityLabel?: string;
  className?: string;
  onStatusChange?: (status: SkiaWasmStatus) => void;
}
