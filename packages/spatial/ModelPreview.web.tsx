'use client';
import { useEffect, useRef } from 'react';
import { Canvas, Paragraph, Section, View } from '@acme/ui/html/elements';
import { Button } from '@acme/ui/html/host';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { previewFraming } from './preview-framing.ts';
import { viroReadableGlb } from './glbDequantize';
import type { ViroWebRenderer, ViroHandle } from '@reactvision/viro-web-renderer';

/** DOM-only entry for Payload, Expo web and other hosts. Mount one renderer for the selected product. */
export function ModelPreview({ url, label }: { url: string; label: string }) {
  return <Preview url={url} label={label} />;
}

function Preview({ url, label }: { url: string; label: string }) {
  const zoomBy = useRef<((step: number) => void) | null>(null);
  const queue = useRef(Promise.resolve());
  const engine = useRef<{ active: ViroWebRenderer; pivot: ViroHandle; model?: ViroHandle } | null>(null);
  useEffect(() => () => {
    // Decoding is asynchronous in WASM. Release the engine once its final operation has settled.
    queue.current = queue.current.then(() => { engine.current?.active.dispose(); engine.current = null; });
  }, []);
  const canvas = useRef<HTMLCanvasElement>(null);
  const rotate = useRef<((yaw: number, pitch?: number, reset?: boolean) => void) | null>(null);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const store = useInstanceStore(() => ({ attempt: 1, status: 'Loading model…', expanded: false }));
  const { attempt, status, expanded } = useStore(store);
  useEffect(() => {
    const surface = canvas.current;
    if (!surface || !attempt) return;
    const controller = new AbortController();
    let resize: ResizeObserver | undefined;
    async function load(surface: HTMLCanvasElement) {
      const { ViroWebRenderer, ViroLightType, ViroModelFormat } = await import('@reactvision/viro-web-renderer');
      if (controller.signal.aborted) return;
      if (!engine.current) {
        const active = await ViroWebRenderer.create({ canvas: surface, assetBaseUrl: '/viro/orbit-1.4.0/wasm/' });
        const scene = active.scene;
        const root = scene.getRootNode();
        const pivot = scene.createNode();
        scene.addChildNode(root, pivot);
        const ambient = scene.createLight(ViroLightType.Ambient);
        scene.setLightIntensity(ambient, 400);
        scene.addLightToNode(root, ambient);
        const sun = scene.createLight(ViroLightType.Directional);
        scene.setLightDirection(sun, -0.4, -1, -0.6);
        scene.setLightIntensity(sun, 1000);
        scene.addLightToNode(root, sun);
        engine.current = { active, pivot };
      }
      if (controller.signal.aborted) return;
      const { active, pivot } = engine.current;
      const scene = active.scene;
      const reply = await fetch(url, { signal: controller.signal, credentials: 'same-origin' });
      if (!reply.ok) throw Error('The model file could not be loaded.');
      const bytes = new Uint8Array(await reply.arrayBuffer());
      if (controller.signal.aborted) return;
      if (engine.current.model !== undefined) {
        scene.removeNodeFromParent(engine.current.model);
        scene.destroyNode(engine.current.model);
      }
      const model = scene.createNode();
      engine.current.model = model;
      scene.addChildNode(pivot, model);
      if (!await active.loadModel(model, viroReadableGlb(bytes), ViroModelFormat.GLB)) throw Error('Viro could not open this GLB.');
      if (controller.signal.aborted) return;
      const b = scene.getNodeBoundingBox(model);
      let yaw = 0, pitch = 0, zoom = 1;
      const fit = () => {
        const frame = previewFraming(b, surface.clientWidth / Math.max(1, surface.clientHeight), yaw * Math.PI / 180, pitch * Math.PI / 180);
        scene.setNodePosition(model, -frame.centre[0], -frame.centre[1], -frame.centre[2]);
        scene.setNodeScale(pivot, frame.scale, frame.scale, frame.scale);
        scene.setNodePosition(pivot, 0, 0, -frame.distance / zoom);
        scene.setNodeRotation(pivot, pitch * Math.PI / 180, yaw * Math.PI / 180, 0);
      };
      rotate.current = (x, y = 0, reset = false) => {
        yaw = reset ? 0 : (yaw + x) % 360;
        pitch = reset ? 0 : Math.max(-40, Math.min(40, pitch + y));
        if (reset) zoom = 1;
        fit();
      };
      zoomBy.current = step => { zoom = Math.max(.65, Math.min(1.7, zoom * step)); fit(); };
      fit();
      resize = new ResizeObserver(() => { active.resize(); fit(); });
      resize.observe(surface);
      store.setState({ status: 'ready' });
    }
    store.setState({ status: 'Loading model…' });
    queue.current = queue.current.then(() => {
      if (!controller.signal.aborted) return load(surface);
    }).catch(() => {
      if (!controller.signal.aborted) store.setState({ status: 'Preview unavailable. Check WebGL and access to the model file.' });
    });
    return () => {
      controller.abort();
      resize?.disconnect();
      rotate.current = null;
      zoomBy.current = null;

    };
  }, [attempt, store, url]);
  return <Section aria-label={label} className="atelier-model-inspector" style={{ width: '100%', minWidth: 0 }}>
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
      }} style={{ width: '100%', height: expanded ? '78svh' : 'clamp(300px, 52svh, 600px)', display: 'block', touchAction: 'none' }} />
    {status === 'ready' ? <View role="group" aria-label="3D model controls" className="atelier-model-controls">
      <Button type="button" onPress={() => rotate.current?.(-30)}>Rotate left</Button>
      <Button type="button" onPress={() => rotate.current?.(30)}>Rotate right</Button>
      <Button type="button" onPress={() => zoomBy.current?.(1.2)}>Zoom in</Button>
      <Button type="button" onPress={() => zoomBy.current?.(1 / 1.2)}>Zoom out</Button>
      <Button type="button" onPress={() => rotate.current?.(0, 0, true)}>Fit model</Button>
      <Button type="button" aria-expanded={expanded} onPress={() => store.setState({ expanded: !expanded })}>{expanded ? 'Reduce view' : 'Expand view'}</Button>
    </View> : <>
      {status && <Paragraph role="status">{status}</Paragraph>}
      {status !== 'Loading model…' && <Button type="button" onPress={() => store.setState({ attempt: attempt + 1, status: 'Loading model…' })}>Reload preview</Button>}
    </>}
  </Section>;
}
