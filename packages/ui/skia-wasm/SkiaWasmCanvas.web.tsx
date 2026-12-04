'use client';
import { Canvas as DomCanvas } from '../html/elements.web';

import { useCallback, useEffect, useRef } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { twMerge } from 'tailwind-merge';
import { captureDomainError } from '@acme/observability';
import { useReducedMotion } from '../backgrounds/use-reduced-motion';
import { ensureGpu, gpuStore } from '../gpu/gpu-store';
import { View } from '../tw';
import { useInstanceStore, useStore } from '../use-instance-store';
import { useLayoutSize } from '../use-layout-size';
import { SkiaWasmUnavailable, hasWebGpu, skiaWasmModuleUrl, startSkiaWasm, type SkiaWasmFailure, type SkiaWasmSession } from './runtime';
import type { SkiaWasmCanvasProps, SkiaWasmScene, SkiaWasmStatus } from './types';

async function sharedDevice(): Promise<GPUDevice | null> {
  await ensureGpu();
  return gpuStore.getState().root?.device ?? null;
}

interface Runtime<P> {
  session: SkiaWasmSession | null;
  scene: SkiaWasmScene<P> | null;
  params: P;
  running: boolean;
  reducedMotion: boolean;
  time: number;
  last: number;
  queued: boolean;
}

/** A lost device is rebuilt this many times before the canvas gives up. */
const MAX_DEVICE_LOSSES = 2;

/**
 * Web: draws `setup`'s scene with skia-wasm (Skia Graphite on WebGPU). The
 * library and its 5.9 MB wasm load on the client after mount, never during
 * server rendering. Anything that stops it (no WebGPU, no adapter, a failed
 * init or draw, a device lost twice) swaps in `fallback` and reports why
 * through `onStatusChange`; nothing pretends to have drawn.
 */
export function SkiaWasmCanvas<P>({
  setup,
  params,
  fallback,
  device = 'own',
  paused = false,
  maxPixelRatio = 2,
  assetBase,
  accessibilityLabel,
  className,
  onStatusChange,
}: SkiaWasmCanvasProps<P>) {
  const reducedMotion = useReducedMotion();
  const { size, onLayout } = useLayoutSize({ width: 0, height: 0 });
  const store = useInstanceStore<{ status: SkiaWasmStatus; canvas: HTMLCanvasElement | null; generation: number; losses: number; layoutReady: boolean }>(() => ({
    status: { state: 'pending' },
    canvas: null,
    generation: 0,
    losses: 0,
    layoutReady: false,
  }));
  const status = useStore(store, (s) => s.status);
  const canvas = useStore(store, (s) => s.canvas);
  const generation = useStore(store, (s) => s.generation);
  // Latch the first nonzero layout; later transient zero layouts do not
  // tear down the GPU session. Do not acquire a device for an unlaid-out route.
  const ready = useStore(store, (s) => s.layoutReady);
  const measure = (event: LayoutChangeEvent) => {
    onLayout(event);
    const { width, height } = event.nativeEvent.layout;
    if (width > 0 && height > 0 && !store.getState().layoutReady) store.setState({ layoutReady: true });
  };
  const runtime = useRef<Runtime<P>>(null);
  runtime.current ??= { session: null, scene: null, params, running: false, reducedMotion, time: 0, last: 0, queued: false };

  const fail = (reason: SkiaWasmFailure, error?: unknown) => {
    if (store.getState().status.state === 'fallback') return;
    if (error) console.warn(`[SkiaWasmCanvas] ${reason}, showing the fallback.`, error);
    // No WebGPU or no adapter is a browser capability, not a failure.
    if (reason !== 'no-webgpu' && reason !== 'no-adapter') {
      captureDomainError('spatial.skia', error ?? new Error(`skia-wasm ${reason}`), { backend: 'skia-wasm', stage: reason, device });
    }
    store.setState({ status: { state: 'fallback', reason } });
  };

  const draw = () => {
    const rt = runtime.current!;
    rt.queued = false;
    const surface = rt.session?.surface;
    if (!rt.scene || !surface) return;
    const now = performance.now();
    if (rt.running) {
      // Clamp, so a backgrounded tab does not jump the scene forward.
      rt.time += rt.last ? Math.min((now - rt.last) / 1000, 0.1) : 0;
      rt.last = now;
    }
    try {
      const frame = { time: rt.time, width: surface.width, height: surface.height, pixelRatio: surface.pixelRatio, reducedMotion: rt.reducedMotion };
      rt.scene.draw(surface.getCanvas(), frame, rt.params);
      surface.flush();
    } catch (error) {
      fail('draw-failed', error);
    }
  };

  const invalidate = () => {
    const rt = runtime.current!;
    if (rt.running || rt.queued) return;
    rt.queued = true;
    requestAnimationFrame(draw);
  };

  useEffect(() => {
    onStatusChange?.(status);
  }, [status, onStatusChange]);

  useEffect(() => {
    const rt = runtime.current!;
    rt.params = params;
    rt.reducedMotion = reducedMotion;
    invalidate();
  });

  const hasSize = size.width > 0 && size.height > 0;
  const failed = status.state === 'fallback';

  // One session per canvas, device mode, setup and generation (a lost
  // device bumps the generation). Layout may temporarily report zero during
  // responsive reflow; it must never destroy an initialized GPU device.
  // A zero-sized initial surface is deferred by resize() until layout returns.
  useEffect(() => {
    if (failed || !canvas || !ready || !canvas.isConnected) return;
    if (!hasWebGpu()) {
      fail('no-webgpu');
      return;
    }
    const rt = runtime.current!;
    let disposed = false;
    let session: SkiaWasmSession | null = null;
    let scene: SkiaWasmScene<P> | null = null;
    // Wait until the next animation frame before acquiring a
    // device. A route/layout commit can replace its DOM node before paint.
    const frame = requestAnimationFrame(() => {
      if (disposed || !canvas.isConnected) return;
      startSkiaWasm({ canvas, device, moduleUrl: skiaWasmModuleUrl(assetBase), sharedDevice }).then(
        (started) => {
          if (disposed) {
            started.dispose();
            return;
          }
          session = started;
          try {
            scene = setup(started.sk);
            const { width, height } = canvas.getBoundingClientRect();
            started.resize(width, height, window.devicePixelRatio, maxPixelRatio);
          } catch (error) {
            fail('init-failed', error);
            return;
          }
          rt.session = started;
          rt.scene = scene;
          store.setState({ status: { state: 'running', owned: started.owned } });
          invalidate();
          void started.lost.then((info) => {
            if (disposed) return;
            const losses = store.getState().losses + 1;
            console.warn(`[SkiaWasmCanvas] device lost (${info.reason}): ${info.message}`);
            if (losses >= MAX_DEVICE_LOSSES) fail('device-lost');
            else store.setState((s) => ({ losses, generation: s.generation + 1, status: { state: 'pending' } }));
          });
        },
        (error: unknown) => {
          if (disposed) return;
          fail(error instanceof SkiaWasmUnavailable ? error.reason : 'init-failed', error);
        },
      );
    });
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      rt.scene = null;
      rt.session = null;
      try {
        scene?.dispose?.();
      } finally {
        session?.dispose();
      }
    };
    // The keyed canvas ref changes on device loss. Depending on generation
    // as well would initialize against the previous DOM node before its ref
    // update, racing the replacement's own device acquisition. Size changes
    // resize below, they do not rebuild the session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canvas, failed, ready, device, setup, assetBase]);

  // Resize to the laid-out size and the screen's pixel ratio, which changes
  // when the window moves to another monitor or the page is zoomed.
  useEffect(() => {
    if (!hasSize || status.state !== 'running') return;
    const rt = runtime.current!;
    const resize = () => {
      rt.session?.resize(size.width, size.height, window.devicePixelRatio, maxPixelRatio);
      if (!rt.running) invalidate();
      else draw();
    };
    resize();
    const query = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    query.addEventListener('change', resize);
    return () => query.removeEventListener('change', resize);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- draw and invalidate read state through the runtime ref
  }, [hasSize, size.width, size.height, maxPixelRatio, status]);

  const running = status.state === 'running' && !paused && !reducedMotion;
  useEffect(() => {
    const rt = runtime.current!;
    rt.running = running;
    if (!running) {
      rt.last = 0;
      invalidate();
      return;
    }
    let frame = 0;
    const tick = () => {
      draw();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      rt.running = false;
      rt.last = 0;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- draw and invalidate read state through the runtime ref, so only `running` restarts the loop
  }, [running]);

  // Keep the callback ref stable so ordinary layout/status renders do not
  // detach and reattach the DOM canvas and invalidate a live GPU session.
  const attach = useCallback((node: HTMLCanvasElement | null) => {
    if (store.getState().canvas !== node) store.setState({ canvas: node });
  }, [store]);

  if (failed) return <>{fallback}</>;
  return (
    <View
      className={twMerge('absolute inset-0', className)}
      onLayout={measure}
      aria-hidden={accessibilityLabel ? undefined : true}
      aria-label={accessibilityLabel}
      role={accessibilityLabel ? 'img' : undefined}
    >
      {/* Until the first frame, the fallback holds the slot so nothing flashes empty. */}
      {status.state === 'pending' ? <View className="absolute inset-0">{fallback}</View> : null}
      {/* A new canvas is required for every device generation. */}
      <DomCanvas key={generation} ref={attach} data-renderer="skia-wasm" data-status={status.state}
        style={{ display: 'block', width: '100%', height: '100%', opacity: status.state === 'running' ? 1 : 0 }} />
    </View>
  );
}
