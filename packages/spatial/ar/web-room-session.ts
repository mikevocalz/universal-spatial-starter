import {
  PoseConfidence, TrackingReason, ViroArSession, ViroLightType, ViroModelFormat, ViroTrackingState,
  type ArPlaneAnchor, type ViroWebRenderer,
} from '@reactvision/viro-web-renderer';
import { planeHitResult } from '@reactvision/react-viro/dist/components/Web/viroHitTest';
import type { ProductModelSource } from '../ProductModelScene';
import type { ARSurface } from './ProductARScene';
import { viroReadableGlb } from '../glbDequantize';
import { createRoomTrackingReport } from './room-tracking-report';
import { createRoomPoseContinuity, type RoomPoseAdjustment } from './room-pose-continuity';
import { createRoomLandmarkLock } from './room-landmark-lock';
import {
  createPlacedTracking, defaultRoomAim, findRoomAim, hasMetricRoomPose, matchesPlacedSurface, nearbyFloorHit, projectOntoPlane,
  ROOM_POSE_MAX_AGE_MS, roomAimPixels, roomModelScale, type PlacedTracking, type RoomAimPoint, type RoomDimensions, type RoomPose,
} from './room-placement';

export type RoomAim = 'scanning' | 'ready' | 'placed' | 'paused';

export function createRoomSession(renderer: ViroWebRenderer, model: ProductModelSource, surface: ARSurface, hint: (text: string) => void, viewport: () => readonly [number, number], aim: (value: RoomAim, point: RoomAimPoint) => void, dimensions?: RoomDimensions | null, diagnostics = false) {
  const scene = renderer.scene;
  const report = diagnostics ? createRoomTrackingReport(performance.now()) : undefined;
  const continuity = surface === 'floor' ? createRoomPoseContinuity() : undefined;
  const landmarks = continuity ? createRoomLandmarkLock() : undefined;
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
  let placed: { plane: ArPlaneAnchor; position: [number, number, number] } | undefined;
  let visible = false;
  let placedTracking: PlacedTracking = 'paused';
  const tracking = createPlacedTracking();
  let measured = false;
  let lastMetricFrame = -Infinity;
  let adjustment: RoomPoseAdjustment = 'pass';
  let trackingReason: TrackingReason | undefined;
  const initialAim = defaultRoomAim(surface);
  let aimPoint = initialAim;
  let hasTarget = false;
  let nextProbe = 0;
  let loaded = false;
  let failed = false;
  let planes: ArPlaneAnchor[] = [];
  const alignment = surface === 'floor' ? 'HorizontalUpward' : 'Vertical';
  const scan = `Point at the ${surface} and slide your phone slowly sideways.`;
  let trackingHint = scan;
  let pendingHint = scan;
  let hintSince = 0;
  function showPiece(next: boolean) {
    if (visible === next) return;
    visible = next;
    scene.setNodeVisible(anchor, next);
  }
  function showHint() {
    if (failed) return hint('The model could not load. Close XR and reopen it to try again.');
    if (placed) return hint(placedTracking === 'paused'
      ? 'Tracking paused. Look back where you placed it, or tap Place again.'
      : surface === 'floor' ? 'Walk slowly around the piece to see it from another angle.' : 'Tap another spot to move the piece.');
    if (!measured) return hint(trackingHint);
    if (!loaded) return hint('Loading your piece…');
    hint(hasTarget ? `Tap Place ${surface === 'floor' ? 'on floor' : 'here'} to use the marked spot.` : trackingHint);
  }
  function target(x: number, y: number, w: number, h: number) {
    if (!measured || performance.now() - lastMetricFrame > ROOM_POSE_MAX_AGE_MS || !loaded || failed
      || ![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0 || x < 0 || y < 0 || x > w || y > h) return;
    for (const hit of session.hitTest(x, y, w, h)) {
      if (!Number.isFinite(hit.distance) || hit.distance < 0.15 || hit.distance > 12 || hit.kind === 'featurePoint') continue;
      const plane = planes.find(p => p.id === hit.anchorId &&
        (p.alignment === alignment || (surface === 'floor' && p.alignment === 'Horizontal')));
      if (surface === 'floor' && (!plane || !nearbyFloorHit(session.cameraPose.position[1], hit.position, plane.normal, hit.distance))) continue;
      if (plane && planeHitResult(plane, hit.position, hit.distance).type === 'ExistingPlaneUsingExtent') return { hit, plane };
    }
  }
  function probe() {
    const [w, h] = viewport();
    const found = findRoomAim(surface, aimPoint, point => !!target(...roomAimPixels(w, h, point), w, h));
    hasTarget = !!found;
    aimPoint = found ?? initialAim;
    aim(hasTarget ? 'ready' : 'scanning', aimPoint);
    showHint();
  }
  function canRecoverPlacement() {
    if (!placed) return false;
    const original = placed;
    const current = planes.find(plane => plane.id === original.plane.id);
    const basePoint = landmarks?.toBase(original.position) ?? original.position;
    const trackerPoint = continuity?.toTracker(basePoint) ?? basePoint;
    const position: [number, number, number] = [...trackerPoint];
    return !!current && matchesPlacedSurface(position, original.plane.normal, current.center, current.normal)
      && planeHitResult(current, position, 0).type === 'ExistingPlaneUsingExtent';
  }
  // Correct only the camera translation supplied to the renderer. Viro's
  // own hit tests and plane estimates stay in the tracker's coordinates.
  const sceneApi = continuity || report ? new Proxy(scene, {
    get(target, prop) {
      // Viro still tracks/export points, but this viewer never renders the
      // cloud. Do not copy the calibration points back into renderer WASM.
      if (prop === 'arSetPointCloud' && landmarks) return undefined;
      if (prop === 'arSetPose' && continuity) return (...args: Parameters<typeof scene.arSetPose>) => {
        const [qx, qy, qz, qw, x, y, z, state] = args;
        if (!placed || state !== ViroTrackingState.Normal) return target.arSetPose(...args);
        if (!measured) {
          // The renderer's Normal can be a position with no metric scale.
          // Keep the previous translation until the next measured pose.
          return target.arSetPose(qx, qy, qz, qw, x, y, z, ViroTrackingState.Limited);
        }
        const next = continuity.sample([x, y, z], lastMetricFrame);
        adjustment = next.adjustment;
        report?.poseAdjustment(adjustment);
        if (adjustment === 'rebase' || adjustment === 'uncertain') landmarks?.reacquire();
        const position = landmarks?.toRender(next.point) ?? next.point;
        return target.arSetPose(qx, qy, qz, qw, ...position, state);
      };
      if (prop === 'arSetCameraIntrinsics' && report) return (...args: Parameters<typeof scene.arSetCameraIntrinsics>) => {
        const applied = target.arSetCameraIntrinsics(...args);
        report.cameraIntrinsics(args[0], args[1], args[4], args[5], applied);
        return applied;
      };
      if (prop === 'updateTextureFromSource' && report) return (...args: Parameters<typeof scene.updateTextureFromSource>) => {
        const uploaded = target.updateTextureFromSource(...args);
        if (uploaded) report.background(performance.now());
        return uploaded;
      };
      const value = Reflect.get(target, prop, target);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  }) : scene;
  const session = new ViroArSession({
    // Viro's status arrives before it injects the matching pose and publishes
    // planes. Own visibility here so the placement and HUD agree on dropouts.
    sceneApi, slamBaseUrl: '/viro/slam/', detectPlanes: true, hideContentWhenLost: false, preferVideoFrameCallbacks: true,
    maxPoints: 192,
    onStatus(state, quality, detail) {
      if (cancel.signal.aborted) return;
      trackingReason = detail?.reason;
      const pose: RoomPose = hasMetricRoomPose(state === ViroTrackingState.Normal ? 'normal'
        : state === ViroTrackingState.Limited ? 'limited' : 'unavailable',
        !detail ? 'unknown' : detail.confidence === PoseConfidence.Full ? 'full' : 'partial')
        ? 'metric'
        : detail?.confidence === PoseConfidence.PositionNoScale || detail?.reason === TrackingReason.ExcessiveMotion ? 'unsafe' : 'held';
      const now = performance.now();
      adjustment = 'pass';
      const changed = measured !== (pose === 'metric');
      measured = pose === 'metric';
      if (measured) lastMetricFrame = now;
      const record = report ? () => report.sample(now, {
        state: ViroTrackingState[state] ?? 'Unknown', confidence: detail ? PoseConfidence[detail.confidence] ?? 'Unknown' : 'Unknown',
        reason: detail ? TrackingReason[detail.reason] ?? 'Unknown' : 'Unknown', metric: pose === 'metric', quality,
        position: session.cameraPose.position, placement: !placed ? 'scanning' : visible ? 'visible' : 'hidden',
        originalPlanePresent: !!placed && planes.some(p => p.id === placed?.plane.id), planes: planes.length,
      }) : undefined;
      if (placed) {
        const placement = placed;
        queueMicrotask(() => {
          if (cancel.signal.aborted || placed !== placement) return;
          const next = tracking.update(adjustment === 'uncertain' ? 'unsafe' : adjustment === 'hold' ? 'held' : pose, now, canRecoverPlacement);
          if (placedTracking !== next) {
            placedTracking = next;
            if (next === 'paused') landmarks?.reacquire();
            showPiece(loaded && next !== 'paused');
            aim(next === 'paused' ? 'paused' : 'placed', aimPoint);
            showHint();
          }
          record?.();
        });
        return;
      }
      if (record) queueMicrotask(() => { if (!cancel.signal.aborted) record(); });
      const reason = detail?.reason;
      const message = reason === TrackingReason.InsufficientLight ? 'Turn on a nearby light, then scan again.'
        : reason === TrackingReason.NoGravity ? 'Hold your phone steady for a moment.'
        : reason === TrackingReason.InsufficientFeatures ? `Scan the ${surface} near an edge or pattern.`
        : reason === TrackingReason.ExcessiveMotion ? `Slow down and keep the ${surface} in view.` : scan;
      if (pendingHint !== message) { pendingHint = message; hintSince = now; }
      if (now - hintSince >= 400) trackingHint = pendingHint;
      if (!changed && now < nextProbe) return;
      nextProbe = now + 100;
      queueMicrotask(() => {
        if (!cancel.signal.aborted && !placed) probe();
      });
    },
    onAnchorsUpdated(next) {
      if (cancel.signal.aborted) return;
      if (!planes.length && next.length) nextProbe = 0;
      planes = next;
    },
    onPointCloudUpdated(cloud) {
      if (cancel.signal.aborted || !continuity || !placed || !measured || adjustment !== 'pass'
        || placedTracking !== 'live' || trackingReason === TrackingReason.ExcessiveMotion
        || trackingReason === TrackingReason.PoseSolveFailed) return;
      landmarks?.sample(lastMetricFrame, cloud, placed.position, continuity.toRender);
    },
  });

  let cameraReady = false;
  let download: Promise<Uint8Array | undefined> | undefined;
  let loading = false;
  async function loadPiece() {
    if (!cameraReady || !download || loading || cancel.signal.aborted) return;
    loading = true;
    try {
      const bytes = await download;
      if (cancel.signal.aborted) return;
      if (!bytes) throw new Error('Model unavailable');
      loaded = await renderer.loadModel(piece, viroReadableGlb(bytes), ViroModelFormat.GLB);
      if (cancel.signal.aborted) return;
      if (!loaded) throw new Error('Model unavailable');
      if (model.morph) scene.setMorphTargetWeight(piece, model.morph, 1);
    } catch { if (!cancel.signal.aborted) failed = true; }
    if (!cancel.signal.aborted) probe();
  }
  return {
    trackingReport() {
      return report?.export(performance.now(), !!renderer.abortedWith, landmarks?.stats());
    },
    setModelUrl(url: string) {
      if (download || cancel.signal.aborted) return;
      // Fetch while camera permissions and tinyvio are starting. Upload to
      // the renderer only once AR is initialized.
      download = fetch(url, { signal: cancel.signal })
        .then(async response => response.ok ? new Uint8Array(await response.arrayBuffer()) : undefined)
        .catch(() => undefined);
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
      if (placed && (surface === 'floor' || placedTracking !== 'live')) return;
      const candidate = target(x, y, w, h);
      if (!candidate) {
        if (measured && loaded && !failed) hint(`Aim at a detected patch of ${surface}, then tap it.`);
        return;
      }
      const hitPosition = projectOntoPlane(candidate.hit.position, candidate.plane.center, candidate.plane.normal);
      continuity?.reset();
      landmarks?.reset();
      continuity?.sample(session.cameraPose.position, lastMetricFrame);
      const position: [number, number, number] = [...(continuity?.toRender(hitPosition) ?? hitPosition)];
      placed = { plane: candidate.plane, position };
      placedTracking = 'live';
      tracking.placed(lastMetricFrame);
      scene.setNodePosition(anchor, ...position);
      if (surface === 'floor') scene.setNodeRotation(anchor, 0, 0, 0);
      else scene.setNodeRotation(anchor, ...candidate.plane.rotation);
      showPiece(true);
      if (landmarks) session.setPointCloudEnabled(true);
      aim('placed', aimPoint);
      showHint();
    },
    placeAgain() {
      if (!placed) return;
      placed = undefined;
      aimPoint = initialAim;
      showPiece(false);
      continuity?.reset();
      if (landmarks) session.setPointCloudEnabled(false);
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
