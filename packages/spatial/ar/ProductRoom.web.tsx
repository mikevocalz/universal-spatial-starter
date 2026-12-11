'use client';
import { useEffect, useRef } from 'react';
import { ensureMotionAccess, recentEntryPermission } from './motion-access.web';
import { acquireViroWebRenderer, releaseViroWebRenderer } from '@reactvision/react-viro/dist/components/Web/viroRendererHost';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { Canvas, Textarea } from '@acme/ui/html/elements';
import { Button } from '@acme/ui/Button';
import { View, Text } from '@acme/ui/tw';
import type { ProductModelSource } from '../ProductModelScene';
import type { ARSurface } from './ProductARScene';
import { createRoomSession, type RoomAim } from './web-room-session';
import { defaultRoomAim, roomAimPixels, roomRenderSize, type RoomDimensions } from './room-placement';

const rendererOptions = { assetBaseUrl: '/viro/orbit-1.4.0/wasm/' };
const approvedKey = 'atelier.xr.started';

async function mayResume() {
  const entryPermission = recentEntryPermission();
  if (entryPermission) return entryPermission;
  let remembered = false;
  try { remembered = localStorage.getItem(approvedKey) === '1'; } catch { /* Private browsing. */ }
  try {
    const { state } = await navigator.permissions.query({ name: 'camera' });
    if (state === 'denied') return false;
    return state === 'granted' || remembered;
  } catch { return remembered; }
}

export function ProductRoom({ model, surface, readyUrl = model.url, dimensions, diagnostics = false }: { model: ProductModelSource; surface: ARSurface; readyUrl?: string | null; dimensions?: RoomDimensions | null; diagnostics?: boolean }) {
  // Equivalent catalog refreshes must keep the current camera session and anchor.
  const modelSpec = JSON.stringify([model.url, model.morph ?? null, model.scale, model.position, model.rotation, model.boundsMm ?? null, dimensions ?? null]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const launch = useRef<() => void>(undefined);
  const room = useRef<ReturnType<typeof createRoomSession> | null>(null);
  const assetUrl = useRef(readyUrl);
  useEffect(() => {
    assetUrl.current = readyUrl;
    if (readyUrl) room.current?.setModelUrl(readyUrl);
  }, [readyUrl]);
  const ui = useInstanceStore(() => ({ phase: 'idle', message: '', aim: 'scanning' as RoomAim, point: defaultRoomAim(surface), copied: false, reportText: '' }));
  const { phase, message, aim, point, copied, reportText } = useStore(ui, state => state);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let closed = false;
    let pending: Promise<void> | undefined;
    let resize: ResizeObserver | undefined;
    ui.setState({ phase: 'idle', message: '', aim: 'scanning', point: defaultRoomAim(surface), copied: false, reportText: '' });
    let acquired = false;
    const hint = (text: string) => {
      if (!closed && ui.getState().message !== text) ui.setState({ message: text });
    };
    const start = async () => {
      ui.setState({ phase: 'starting', message: 'Preparing the room viewer…' });
      try {
        if (!(await ensureMotionAccess())) throw new Error('Tap Start camera to enable motion tracking.');
        if (closed) return;
        acquired = true;
        const backingSize = () => {
          const { width, height } = canvas.getBoundingClientRect();
          return roomRenderSize(width, height, window.devicePixelRatio);
        };
        const renderer = await acquireViroWebRenderer(canvas, { ...rendererOptions, ...backingSize() });
        if (closed) return;
        const resizeRenderer = () => {
          const { width, height } = backingSize();
          if (canvas.width !== width || canvas.height !== height) renderer.resize(width, height);
        };
        resize = new ResizeObserver(resizeRenderer);
        resize.observe(canvas);
        resizeRenderer();
        const [url, morph, scale, position, rotation, boundsMm, declared] = JSON.parse(modelSpec) as [string, string | null, number, ProductModelSource['position'], ProductModelSource['rotation'], RoomDimensions | null, RoomDimensions | null];
        const active = createRoomSession(renderer, { url, morph: morph ?? undefined, scale, position, rotation, boundsMm: boundsMm ?? undefined }, surface, hint,
          () => {
            const { width, height } = canvas.getBoundingClientRect();
            return [width, height];
          },
          (value, point) => {
            if (!closed && (ui.getState().aim !== value || ui.getState().point !== point)) ui.setState({ aim: value, point });
          }, declared, diagnostics);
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
        const message = error instanceof Error && error.name === 'NotAllowedError'
          ? 'Camera access is off. Allow it in this site’s camera settings, then try again.'
          : error instanceof Error && error.name === 'NotFoundError'
            ? 'No camera found. Open this on a phone with a rear camera.'
            : error instanceof Error ? error.message : 'Camera could not start. Try again.';
        ui.setState({ phase: 'idle', message });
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
  }, [diagnostics, modelSpec, surface, ui]);
  const copyReport = async () => {
    const current = room.current;
    const report = current?.trackingReport();
    if (!current || !report) return;
    try {
      await navigator.clipboard.writeText(report);
      if (room.current === current) ui.setState({ copied: true, reportText: '' });
    } catch {
      if (room.current === current) ui.setState({ copied: false, reportText: report });
    }
  };
  return (
    <View className="relative h-full w-full bg-surface-sunken">
      <Canvas ref={canvasRef} aria-label={`Place the piece on the ${surface}`} className="block h-full w-full touch-none" onClick={event => {
        const box = event.currentTarget.getBoundingClientRect();
        room.current?.place(event.clientX - box.left, event.clientY - box.top, box.width, box.height);
      }} />
      {phase === 'running' && (aim === 'scanning' || aim === 'ready') ? <View pointerEvents="none" aria-hidden
        className="absolute -translate-x-1/2 -translate-y-1/2"
        style={{ top: `${point[1] * 100}%`, left: `${point[0] * 100}%` }}>
        <View className={`h-6 w-6 rounded-full border-2 ${aim === 'ready' ? 'border-white bg-accent' : 'border-white bg-black/30'}`} />
      </View> : null}
      {diagnostics && phase === 'running' ? <View
        className="absolute inset-x-4 top-[max(1rem,env(safe-area-inset-top))] z-10 items-end gap-2" pointerEvents="box-none">
        <Button title={copied ? 'Report copied' : 'Copy tracking report'} size="md" variant="outline"
          className="bg-surface-raised" onPress={() => void copyReport()} />
        {reportText ? <Textarea readOnly value={reportText} aria-label="Tracking report"
          className="h-28 w-full max-w-sm rounded-control bg-surface-raised px-3 py-2 text-sm text-text" /> : null}
      </View> : null}
      <View className="absolute inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] items-center gap-2" pointerEvents="box-none">
        {message ? <Text accessibilityLiveRegion="polite" className="max-w-sm rounded-card bg-surface-raised px-4 py-2 text-center font-sans text-base text-text">{message}</Text> : null}
        {phase === 'running' && aim === 'ready' ? <Button title={surface === 'floor' ? 'Place on floor' : 'Place here'} onPress={() => {
          const canvas = canvasRef.current;
          if (canvas) {
            const { width, height } = canvas.getBoundingClientRect();
            room.current?.place(...roomAimPixels(width, height, point), width, height);
          }
        }} /> : null}
        {phase === 'running' && (aim === 'placed' || aim === 'paused') ? <Button title="Place again" onPress={() => room.current?.placeAgain()} /> : null}
        {phase === 'idle' ? <View><Button title="Start camera" onPress={() => launch.current?.()} /></View> : null}
      </View>
    </View>
  );
}
