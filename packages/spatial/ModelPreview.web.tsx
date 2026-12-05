'use client';
import { useEffect, useRef } from 'react';
import { Canvas, Paragraph, Section } from '@acme/ui/html/elements';
import { Button } from '@acme/ui/html/host';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { viroReadableGlb } from './glbDequantize';
import type { ViroWebRenderer } from '@reactvision/viro-web-renderer';

/** DOM-only entry for Payload, Expo web and other hosts. Mount one renderer for the selected product. */
export function ModelPreview({ url, label }: { url: string; label: string }) {
  return <Preview key={url} url={url} label={label} />;
}

function Preview({ url, label }: { url: string; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const rotate = useRef<((yaw: number, pitch?: number, reset?: boolean) => void) | null>(null);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const store = useInstanceStore(() => ({ attempt: 1, status: 'Loading model…' }));
  const { attempt, status } = useStore(store);
  useEffect(() => {
    const surface = canvas.current;
    if (!surface || !attempt) return;
    const controller = new AbortController();
    let renderer: ViroWebRenderer | undefined;
    let resize: ResizeObserver | undefined;
    async function load(surface: HTMLCanvasElement) {
      const { ViroWebRenderer, ViroLightType, ViroModelFormat } = await import('@reactvision/viro-web-renderer');
      if (controller.signal.aborted) return;
      const active = await ViroWebRenderer.create({ canvas: surface, assetBaseUrl: '/viro/orbit-1.4.0/wasm/' });
      if (controller.signal.aborted) { active.dispose(); return; }
      renderer = active;
      const scene = active.scene;
      const root = scene.getRootNode();
      const pivot = scene.createNode();
      const model = scene.createNode();
      scene.addChildNode(root, pivot);
      scene.addChildNode(pivot, model);
      const ambient = scene.createLight(ViroLightType.Ambient);
      scene.setLightIntensity(ambient, 400);
      scene.addLightToNode(root, ambient);
      const sun = scene.createLight(ViroLightType.Directional);
      scene.setLightDirection(sun, -0.4, -1, -0.6);
      scene.setLightIntensity(sun, 1000);
      scene.addLightToNode(root, sun);
      const reply = await fetch(url, { signal: controller.signal, credentials: 'same-origin' });
      if (!reply.ok) throw Error('The model file could not be loaded.');
      const bytes = new Uint8Array(await reply.arrayBuffer());
      if (controller.signal.aborted) return;
      if (!await active.loadModel(model, viroReadableGlb(bytes), ViroModelFormat.GLB)) throw Error('Viro could not open this GLB.');
      if (controller.signal.aborted) return;
      const b = scene.getNodeBoundingBox(model);
      let span = 1;
      if (b) {
        span = Math.max(0.01, Math.hypot(b.maxX-b.minX, b.maxY-b.minY, b.maxZ-b.minZ));
        scene.setNodePosition(model, -(b.minX+b.maxX)/2, -(b.minY+b.maxY)/2, -(b.minZ+b.maxZ)/2);
      }
      scene.setNodeScale(pivot, 1/span, 1/span, 1/span);
      scene.setNodePosition(pivot, 0, 0, -2);
      let yaw = 0, pitch = 0;
      rotate.current = (x, y = 0, reset = false) => {
        yaw = reset ? 0 : (yaw + x) % 360;
        pitch = reset ? 0 : Math.max(-15, Math.min(15, pitch + y));
        scene.setNodeRotation(pivot, pitch * Math.PI / 180, yaw * Math.PI / 180, 0);
      };
      resize = new ResizeObserver(() => active.resize());
      resize.observe(surface);
      store.setState({ status: 'ready' });
    }
    void load(surface).catch(() => {
      if (!controller.signal.aborted) store.setState({ status: 'Preview unavailable. Check WebGL and access to the model file.' });
    });
    return () => { controller.abort(); resize?.disconnect(); rotate.current = null; renderer?.dispose(); };
  }, [attempt, store, url]);
  return <Section aria-label={label}>
    <Canvas ref={canvas} tabIndex={0} aria-label={label + '. Drag or use arrow keys to rotate. Home resets the view.'}
      onPointerDown={event => {
        if (event.button !== 0) return;
        drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={event => {
        const from = drag.current;
        if (!from || from.id !== event.pointerId) return;
        const rect = event.currentTarget.getBoundingClientRect();
        rotate.current?.(180 * (event.clientX-from.x) / Math.max(1, rect.width), 60 * (event.clientY-from.y) / Math.max(1, rect.height));
        from.x = event.clientX; from.y = event.clientY;
      }}
      onLostPointerCapture={() => { drag.current = null; }}
      onDoubleClick={() => rotate.current?.(0, 0, true)}
      onKeyDown={event => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        switch (event.key) {
          case 'ArrowLeft': rotate.current?.(-15); break;
          case 'ArrowRight': rotate.current?.(15); break;
          case 'ArrowUp': rotate.current?.(0, -5); break;
          case 'ArrowDown': rotate.current?.(0, 5); break;
          case 'Home': rotate.current?.(0, 0, true); break;
          default: return;
        }
        event.preventDefault();
      }} style={{ width: '100%', height: 'clamp(220px, 40vh, 440px)', display: 'block', touchAction: 'none' }} />
    {status === 'ready' ? <>
      <Button type="button" onPress={() => rotate.current?.(-30)}>Rotate left</Button>
      <Button type="button" onPress={() => rotate.current?.(30)}>Rotate right</Button>
    </> : <>
      {status && <Paragraph role="status">{status}</Paragraph>}
      {status !== 'Loading model…' && <Button type="button" onPress={() => store.setState({ attempt: attempt + 1, status: 'Loading model…' })}>Reload preview</Button>}
    </>}
  </Section>;
}
