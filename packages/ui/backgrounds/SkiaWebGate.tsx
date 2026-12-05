'use client';

import { createElement, useEffect, type ComponentType, type ReactNode } from 'react';
import { captureDomainError } from '@acme/observability';
import { useInstanceStore, useStore } from '../use-instance-store';

type ModuleWithDefault<P extends object> = { default: ComponentType<P> };

let skiaReady: Promise<void> | null = null;
let webGLAvailable: boolean | undefined;

function supportsSkiaCanvas() {
  if (webGLAvailable !== undefined) return webGLAvailable;
  const probe = typeof OffscreenCanvas === 'undefined'
    ? document.createElement('canvas') : new OffscreenCanvas(1, 1);
  const gl = probe.getContext('webgl2') ?? probe.getContext('webgl');
  webGLAvailable = Boolean(gl);
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return webGLAvailable;
}

// The loader is imported on first use, not at module scope: it pulls in the
// CanvasKit glue (~35 KB gzip), and every page that renders a gated scene
// would otherwise ship it before the scene ever asks for Skia.
function prepareSkia() {
  skiaReady ??= import('react-native-skia/lib/module/web').then(({ LoadSkiaWeb }) =>
    LoadSkiaWeb({ locateFile: (file) => `/canvaskit/${file}` }),
  ).catch((error: unknown) => {
    skiaReady = null;
    throw error;
  });
  return skiaReady;
}

export function SkiaWebGate<P extends object>({
  load,
  props,
  fallback,
}: {
  load: () => Promise<ModuleWithDefault<P>>;
  props: P;
  fallback?: ReactNode;
}) {
  const store = useInstanceStore<{ Component: ComponentType<P> | null }>(() => ({ Component: null }));
  const Component = useStore(store, (state) => state.Component);

  useEffect(() => {
    if (!supportsSkiaCanvas()) return;
    let active = true;
    void prepareSkia()
      .then(load)
      .then((module) => {
        if (active) store.setState({ Component: module.default });
      })
      .catch((error: unknown) => {
        // The fallback stays on screen; report why the scene never loaded.
        console.warn('[SkiaWebGate] Skia scene failed to load, keeping the fallback.', error);
        captureDomainError('spatial.skia', error, { backend: 'canvaskit', stage: 'load' });
      });
    return () => {
      active = false;
    };
  }, [load, store]);

  // createElement, not JSX: the component arrives from a store at runtime,
  // and the compiler lint reads a JSX tag from a variable as a component
  // defined during render.
  return Component ? createElement(Component, props) : (fallback ?? null);
}
