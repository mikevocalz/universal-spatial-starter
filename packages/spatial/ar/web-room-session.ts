import {
  PoseConfidence, TrackingReason, ViroArSession, ViroLightType, ViroModelFormat, ViroTrackingState,
  type ArHitResult, type ArPlaneAnchor, type ViroWebRenderer,
} from '@reactvision/viro-web-renderer';
import { planeHitResult } from '@reactvision/react-viro/dist/components/Web/viroHitTest';
import type { ProductModelSource } from '../ProductModelScene';
import type { ARSurface } from './ProductARScene';
import { viroReadableGlb } from '../glbDequantize';
import { projectOntoPlane } from './room-placement';

export type RoomAim = 'scanning' | 'ready' | 'placed';

export function createRoomSession(renderer: ViroWebRenderer, model: ProductModelSource, surface: ARSurface, hint: (text: string) => void, viewport: () => readonly [number, number], aim: (value: RoomAim) => void) {
  const scene = renderer.scene;
  const anchor = scene.createNode();
  const piece = scene.createNode();
  scene.setNodeVisible(anchor, false);
  scene.addChildNode(scene.getRootNode(), anchor);
  scene.addChildNode(anchor, piece);
  scene.setNodePosition(piece, ...model.position);
  scene.setNodeRotation(piece, model.rotation[0] - (surface === 'wall' ? 90 : 0), model.rotation[1], model.rotation[2]);
  scene.setNodeScale(piece, model.scale, model.scale, model.scale);
  const ambient = scene.createLight(ViroLightType.Ambient);
  const key = scene.createLight(ViroLightType.Directional);
  scene.setLightIntensity(ambient, 350);
  scene.setLightIntensity(key, 800);
  scene.setLightDirection(key, -0.3, -1, -0.4);
  scene.addLightToNode(scene.getRootNode(), ambient);
  scene.addLightToNode(scene.getRootNode(), key);

  const cancel = new AbortController();
  let placed: ArHitResult | undefined;
  let measured = false;
  let tracking = false;
  let nextProbe = 0;
  let loaded = false;
  let failed = false;
  let planes: ArPlaneAnchor[] = [];
  const alignment = surface === 'floor' ? 'HorizontalUpward' : 'Vertical';
  const tap = `Aim at the ${surface} or tap it to place the piece.`;
  let trackingHint = 'Move slowly sideways while keeping the surface in view.';
  function showHint() {
    if (failed) return hint('The model could not load. Close XR and reopen it to try again.');
    if (placed) return hint(!measured ? 'Bring the original surface back into view.' : loaded ? '' : 'Loading your piece…');
    if (!measured) return hint(trackingHint);
    hint(planes.some(p => p.alignment === alignment) ? tap : `Point at a well-lit ${surface} and move slowly sideways.`);
  }
  function target(x: number, y: number, w: number, h: number) {
    if (!measured || failed || w <= 0 || h <= 0) return;
    for (const hit of session.hitTest(x, y, w, h)) {
      if (hit.distance < 0.15 || hit.distance > 12) continue;
      const plane = planes.find(p => p.id === hit.anchorId && p.alignment === alignment);
      if (plane && planeHitResult(plane, hit.position, hit.distance).type === 'ExistingPlaneUsingExtent') return { hit, plane };
    }
  }
  function probe() {
    if (placed) { aim('placed'); return; }
    const [w, h] = viewport();
    aim(target(w / 2, h / 2, w, h) ? 'ready' : 'scanning');
  }
  const session = new ViroArSession({
    sceneApi: scene, slamBaseUrl: '/viro/slam/', detectPlanes: true, hideContentWhenLost: true,
    onStatus(state, _quality, detail) {
      if (cancel.signal.aborted) return;
      const normal = state === ViroTrackingState.Normal;
      const next = normal && (!detail || detail.confidence === PoseConfidence.Full);
      const reason = detail?.reason;
      const message = reason === TrackingReason.InsufficientLight ? 'Move to a brighter area.'
        : reason === TrackingReason.NoGravity ? 'Hold the phone steady so the motion sensors can initialize.'
        : reason === TrackingReason.InsufficientFeatures ? 'Aim at a textured area near the placement surface.'
        : placed ? 'Bring the original surface back into view.' : 'Move slowly sideways while keeping the surface in view.';
      const changed = measured !== next || tracking !== normal || message !== trackingHint;
      if (placed && measured !== next) scene.setNodeVisible(anchor, loaded && next);
      measured = next;
      tracking = normal;
      trackingHint = message;
      if (changed) showHint();
      if (!placed && performance.now() >= nextProbe) {
        nextProbe = performance.now() + 100;
        probe();
      }
    },
    onAnchorsUpdated(next) {
      if (cancel.signal.aborted) return;
      planes = next;
      // Plane IDs and extents can change during refinement. A committed point
      // is already in world space and moves only on another shopper tap.
      showHint();
    },
  });

  let cameraReady = false;
  let sourceUrl: string | undefined;
  let loading = false;
  async function loadPiece() {
    if (!cameraReady || !sourceUrl || loading || cancel.signal.aborted) return;
    loading = true;
    try {
      const response = await fetch(sourceUrl, { signal: cancel.signal });
      if (!response.ok) throw new Error('Model unavailable');
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (cancel.signal.aborted) return;
      loaded = await renderer.loadModel(piece, viroReadableGlb(bytes), ViroModelFormat.GLB);
      if (cancel.signal.aborted) return;
      if (!loaded) throw new Error('Model unavailable');
      if (model.morph) scene.setMorphTargetWeight(piece, model.morph, 1);
      scene.setNodeVisible(anchor, !!placed && measured);
    } catch { if (!cancel.signal.aborted) failed = true; }
    if (!cancel.signal.aborted) showHint();
  }
  return {
    setModelUrl(url: string) {
      sourceUrl = url;
      void loadPiece();
    },
    async start() {
      await session.start();
      if (cancel.signal.aborted) { session.stop(); return; }
      cameraReady = true;
      void loadPiece();
      showHint();
    },
    place(x: number, y: number, w: number, h: number) {
      if (surface === 'floor' && placed) return;
      const candidate = target(x, y, w, h);
      if (!candidate) {
        if (measured) hint(`Aim at a detected patch of ${surface}, then tap it.`);
        return;
      }
      placed = candidate.hit;
      scene.setNodePosition(anchor, ...projectOntoPlane(placed.position, candidate.plane.center, candidate.plane.normal));
      if (surface === 'floor') scene.setNodeRotation(anchor, 0, 0, 0);
      else scene.setNodeRotation(anchor, ...candidate.plane.rotation);
      scene.setNodeVisible(anchor, loaded);
      aim('placed');
      showHint();
    },
    stop() {
      cancel.abort();
      session.stop();
      scene.removeNodeFromParent(anchor);
      scene.destroyNode(piece);
      scene.destroyNode(anchor);
      for (const light of [ambient, key]) {
        scene.removeLightFromNode(scene.getRootNode(), light);
        scene.destroyLight(light);
      }
    },
  };
}
