import {
  PoseConfidence, TrackingReason, ViroArSession, ViroLightType, ViroModelFormat, ViroTrackingState,
  type ArHitResult, type ArPlaneAnchor, type ViroWebRenderer,
} from '@reactvision/viro-web-renderer';
import { planeHitResult } from '@reactvision/react-viro/dist/components/Web/viroHitTest';
import type { ProductModelSource } from '../ProductModelScene';
import type { ARSurface } from './ProductARScene';
import { viroReadableGlb } from '../glbDequantize';
import { hasMetricRoomPose, nearbyFloorHit, projectOntoPlane, roomAimPoint, roomModelScale, type RoomDimensions } from './room-placement';

export type RoomAim = 'scanning' | 'ready' | 'placed';

export function createRoomSession(renderer: ViroWebRenderer, model: ProductModelSource, surface: ARSurface, hint: (text: string) => void, viewport: () => readonly [number, number], aim: (value: RoomAim) => void, dimensions?: RoomDimensions | null) {
  const scene = renderer.scene;
  const anchor = scene.createNode();
  const piece = scene.createNode();
  scene.setNodeVisible(anchor, false);
  scene.addChildNode(scene.getRootNode(), anchor);
  scene.addChildNode(anchor, piece);
  const { scale } = roomModelScale(model.scale, model.boundsMm, dimensions);
  const offsetScale = model.scale > 0 && Number.isFinite(model.scale) ? scale / model.scale : 1;
  scene.setNodePosition(piece, model.position[0] * offsetScale, model.position[1] * offsetScale, model.position[2] * offsetScale);
  scene.setNodeRotation(piece, model.rotation[0] - (surface === 'wall' ? 90 : 0), model.rotation[1], model.rotation[2]);
  scene.setNodeScale(piece, scale, scale, scale);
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
  let dim = false;
  let hasTarget = false;
  let nextProbe = 0;
  let loaded = false;
  let failed = false;
  let planes: ArPlaneAnchor[] = [];
  const alignment = surface === 'floor' ? 'HorizontalUpward' : 'Vertical';
  const tap = surface === 'floor' ? 'Floor found. Tap Place on floor or tap the spot you want.' : 'Wall found. Tap Place here or tap the spot you want.';
  let trackingHint = 'Move slowly sideways while keeping the surface in view.';
  function showHint() {
    if (failed) return hint('The model could not load. Close XR and reopen it to try again.');
    if (placed) return hint(measured ? '' : trackingHint);
    if (!measured) return hint(trackingHint);
    if (!loaded) return hint('Loading your piece…');
    hint(hasTarget ? tap : dim ? `Aim at a visible edge or pattern on the ${surface} and move slowly sideways.`
      : `Point the dot at the ${surface} nearby and move slowly sideways.`);
  }
  function target(x: number, y: number, w: number, h: number) {
    if (!measured || !loaded || failed || ![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0) return;
    for (const hit of session.hitTest(x, y, w, h)) {
      if (!Number.isFinite(hit.distance) || hit.distance < 0.15 || hit.distance > 12 || hit.kind === 'featurePoint') continue;
      const plane = planes.find(p => p.id === hit.anchorId &&
        (p.alignment === alignment || (surface === 'floor' && p.alignment === 'Horizontal')));
      if (surface === 'floor' && (!plane || !nearbyFloorHit(session.cameraPose.position[1], hit.position, plane.normal, hit.distance))) continue;
      if (plane && planeHitResult(plane, hit.position, hit.distance).type === 'ExistingPlaneUsingExtent') return { hit, plane };
    }
  }
  function probe() {
    if (placed) { aim('placed'); return; }
    const [w, h] = viewport();
    hasTarget = !!target(...roomAimPoint(w, h, surface), w, h);
    aim(hasTarget ? 'ready' : 'scanning');
    showHint();
  }
  const session = new ViroArSession({
    sceneApi: scene, slamBaseUrl: '/viro/slam/', detectPlanes: true, hideContentWhenLost: true,
    onStatus(state, _quality, detail) {
      if (cancel.signal.aborted) return;
      const reason = detail?.reason;
      const next = hasMetricRoomPose(state === ViroTrackingState.Normal ? 'normal'
        : state === ViroTrackingState.Limited ? 'limited' : 'unavailable',
      !detail ? 'legacy' : detail.confidence === PoseConfidence.Full ? 'full' : 'partial');
      const nextDim = reason === TrackingReason.InsufficientLight;
      const message = nextDim ? `The camera needs more detail. Aim at a patterned ${surface} or switch on a nearby lamp.`
        : reason === TrackingReason.NoGravity ? 'Hold the phone steady so the motion sensors can initialize.'
        : reason === TrackingReason.InsufficientFeatures ? 'Aim at a textured area near the placement surface.'
        : placed ? 'Bring the original surface back into view.' : 'Move slowly sideways while keeping the surface in view.';
      const changed = measured !== next || dim !== nextDim || message !== trackingHint;
      if (placed && measured !== next) scene.setNodeVisible(anchor, loaded && next);
      if (dim !== nextDim) {
        scene.setLightIntensity(ambient, nextDim ? 520 : 350);
        scene.setLightIntensity(key, nextDim ? 650 : 800);
      }
      measured = next;
      dim = nextDim;
      trackingHint = message;
      if (changed || (!placed && performance.now() >= nextProbe)) {
        nextProbe = performance.now() + 100;
        if (placed) showHint();
        else probe();
      }
    },
    onAnchorsUpdated(next) {
      if (cancel.signal.aborted) return;
      planes = next;
      // Plane IDs and extents can change during refinement. A committed point
      // is already in world space and moves only on another shopper tap.
      probe();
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
    if (!cancel.signal.aborted) probe();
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
        if (measured && loaded && !failed) hint(`Aim at a detected patch of ${surface}, then tap it.`);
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
    placeAgain() {
      if (!placed) return;
      placed = undefined;
      scene.setNodeVisible(anchor, false);
      probe();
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
