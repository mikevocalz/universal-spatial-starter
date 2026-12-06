'use client';
import { useEffect, useRef } from 'react';
import { requestDeviceMotionPermission } from '@reactvision/viro-web-renderer';
import { acquireViroWebRenderer, releaseViroWebRenderer } from '@reactvision/react-viro/dist/components/Web/viroRendererHost';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { Canvas } from '@acme/ui/html/elements';
import { Button } from '@acme/ui/Button';
import { View, Text } from '@acme/ui/tw';
import type { ProductModelSource } from '../ProductModelScene';
import type { ARSurface } from './ProductARScene';
import { createRoomSession } from './web-room-session';

const rendererOptions = { assetBaseUrl: '/viro/orbit-1.4.0/wasm/' };
const approvedKey = 'atelier.xr.started';

async function mayResume() {
  try {
    return localStorage.getItem(approvedKey) === '1' && (await navigator.permissions.query({ name: 'camera' })).state === 'granted';
  } catch { return false; }
}

export function ProductRoom({ model, surface, readyUrl = model.url }: { model: ProductModelSource; surface: ARSurface; readyUrl?: string | null }) {
  // Equivalent catalog refreshes must keep the current camera session and anchor.
  const modelSpec = JSON.stringify([model.url, model.morph ?? null, model.scale, model.position, model.rotation]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const launch = useRef<() => void>(undefined);
  const room = useRef<ReturnType<typeof createRoomSession> | null>(null);
  const assetUrl = useRef(readyUrl);
  useEffect(() => {
    assetUrl.current = readyUrl;
    if (readyUrl) room.current?.setModelUrl(readyUrl);
  }, [readyUrl]);
  const ui = useInstanceStore(() => ({ phase: 'idle', message: '' }));
  const { phase, message } = useStore(ui, state => state);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let closed = false;
    let pending: Promise<void> | undefined;
    let resize: ResizeObserver | undefined;
    ui.setState({ phase: 'idle', message: '' });
    let acquired = false;
    const hint = (text: string) => {
      if (!closed && ui.getState().message !== text) ui.setState({ message: text });
    };
    const start = async () => {
      ui.setState({ phase: 'starting', message: 'Preparing the room viewer…' });
      try {
        if (!(await requestDeviceMotionPermission())) throw new Error('Allow motion access to track the room.');
        if (closed) return;
        acquired = true;
        const renderer = await acquireViroWebRenderer(canvas, rendererOptions);
        if (closed) return;
        resize = new ResizeObserver(() => renderer.resize());
        resize.observe(canvas);
        renderer.resize();
        const [url, morph, scale, position, rotation] = JSON.parse(modelSpec) as [string, string | null, number, ProductModelSource['position'], ProductModelSource['rotation']];
        const active = createRoomSession(renderer, { url, morph: morph ?? undefined, scale, position, rotation }, surface, hint);
        room.current = active;
        if (assetUrl.current) active.setModelUrl(assetUrl.current);
        hint('Opening camera…');
        await active.start();
        if (closed) return;
        try { localStorage.setItem(approvedKey, '1'); } catch { /* Storage can be unavailable. */ }
        ui.setState({ phase: 'running' });
      } catch (error) {
        if (closed) return;
        room.current?.stop();
        room.current = null;
        resize?.disconnect();
        if (acquired) releaseViroWebRenderer(canvas);
        acquired = false;
        ui.setState({ phase: 'idle', message: error instanceof Error && error.name === 'NotAllowedError'
          ? 'Camera access is off. Allow it in this site’s camera settings, then try again.'
          : error instanceof Error ? error.message : 'Camera could not start. Try again.' });
      }
    };
    const begin = () => {
      if (!closed && ui.getState().phase === 'idle') pending = start();
    };
    launch.current = begin;
    void mayResume().then(allowed => { if (allowed && document.visibilityState === 'visible') begin(); });
    return () => {
      closed = true;
      launch.current = undefined;
      room.current?.stop();
      room.current = null;
      resize?.disconnect();
      // A camera request may resolve after the shopper leaves. Keep WASM alive until the session has stopped.
      if (pending) void pending.finally(() => { if (acquired) releaseViroWebRenderer(canvas); });
    };
  }, [modelSpec, surface, ui]);
  return (
    <View className="relative h-full w-full bg-surface-sunken">
      <Canvas ref={canvasRef} aria-label={`Place the piece on the ${surface}`} className="block h-full w-full touch-none" onClick={event => {
        const box = event.currentTarget.getBoundingClientRect();
        room.current?.place(event.clientX - box.left, event.clientY - box.top, box.width, box.height);
      }} />
      <View className="absolute inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] items-center gap-2" pointerEvents="box-none">
        {message ? <Text accessibilityLiveRegion="polite" className="rounded-card bg-surface-raised px-4 py-2 text-center font-sans text-base text-text">{message}</Text> : null}
        {phase === 'idle' ? <View><Button title="Start camera" onPress={() => launch.current?.()} /></View> : null}
      </View>
    </View>
  );
}
