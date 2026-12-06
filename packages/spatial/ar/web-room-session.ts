import {
  PoseConfidence, TrackingReason, ViroArSession, ViroLightType, ViroModelFormat, ViroTrackingState,
  type ArHitResult, type ArPlaneAnchor, type ViroWebRenderer,
} from '@reactvision/viro-web-renderer';
import { planeHitResult } from '@reactvision/react-viro/dist/components/Web/viroHitTest';
import type { ProductModelSource } from '../ProductModelScene';
import type { ARSurface } from './ProductARScene';
import { viroReadableGlb } from '../glbDequantize';
import { projectOntoPlane } from './room-placement';

export function createRoomSession(renderer: ViroWebRenderer, model: ProductModelSource, surface: ARSurface, hint: (text: string) => void) {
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
  let loaded = false;
  let failed = false;
  let planes: ArPlaneAnchor[] = [];
  const alignment = surface === 'floor' ? 'HorizontalUpward' : 'Vertical';
  const tap = `Tap the ${surface} where you want the piece.`;
  let trackingHint = 'Move slowly sideways while keeping the surface in view.';
  function showHint() {
    if (failed) return hint('The model could not load. Close XR and reopen it to try again.');
    if (!measured) return hint(trackingHint);
    if (placed) return hint(loaded ? '' : 'Loading your piece…');
    hint(planes.some(p => p.alignment === alignment) ? tap : `Point at a well-lit ${surface} and move slowly sideways.`);
  }
  function align(plane: ArPlaneAnchor) {
    if (!placed) return;
    scene.setNodePosition(anchor, ...projectOntoPlane(placed.position, plane.center, plane.normal));
    scene.setNodeRotation(anchor, ...plane.rotation);
    scene.setNodeVisible(anchor, loaded && measured);
  }
  const session = new ViroArSession({
    sceneApi: scene, slamBaseUrl: '/viro/slam/', detectPlanes: true, hideContentWhenLost: true,
    onStatus(state, _quality, detail) {
      if (cancel.signal.aborted) return;
      const next = state === ViroTrackingState.Normal && detail?.confidence === PoseConfidence.Full;
      const reason = detail?.reason;
      const message = reason === TrackingReason.InsufficientLight ? 'Move to a brighter area.'
        : reason === TrackingReason.NoGravity ? 'Hold the phone steady so the motion sensors can initialize.'
        : reason === TrackingReason.InsufficientFeatures ? 'Aim at a textured area near the placement surface.'
        : placed ? 'Bring the original surface back into view.' : 'Move slowly sideways while keeping the surface in view.';
      if (measured === next && message === trackingHint) return;
      measured = next;
      trackingHint = message;
      scene.setNodeVisible(anchor, !!placed && measured && loaded);
      showHint();
    },
    onAnchorsUpdated(next) {
      if (cancel.signal.aborted) return;
      planes = next;
      if (placed) {
        const plane = next.find(p => p.id === placed?.anchorId);
        if (plane) align(plane);
        else { placed = undefined; scene.setNodeVisible(anchor, false); }
      }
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
      if (placed || !measured || failed) return;
      for (const hit of session.hitTest(x, y, w, h)) {
        const plane = planes.find(p => p.id === hit.anchorId && p.alignment === alignment);
        if (!plane || planeHitResult(plane, hit.position, hit.distance).type !== 'ExistingPlaneUsingExtent') continue;
        placed = hit;
        align(plane);
        showHint();
        return;
      }
      hint(`Aim at a detected patch of ${surface}, then tap it.`);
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
