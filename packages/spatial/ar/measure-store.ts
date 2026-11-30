import { createStore, type StoreApi } from 'zustand/vanilla';
import { floorDistance, trackingPhase, type TrackingPhase } from './tracking';
import type { Vec3 } from './product-ar-store';

/** Which wall the customer is measuring: width first, then depth. */
export type MeasureSide = 'width' | 'depth';

export interface MeasureState {
  readonly tracking: TrackingPhase;
  readonly everNormal: boolean;
  /** The floor point under the reticle at the screen's centre, or null when no surface is found there. */
  readonly aim: Vec3 | null;
  readonly side: MeasureSide;
  /** The first point marked on the current side. */
  readonly start: Vec3 | null;
  /** Finished sides, in metres along the floor. */
  readonly widthM: number | null;
  readonly depthM: number | null;
  track(state: number, reason: number): void;
  setAim(aim: Vec3 | null): void;
  /** Marks the aimed point: the start of a side, or its end. */
  mark(): void;
  /** Clears the side under way, or the last finished side. */
  undo(): void;
  /** Forgets every point: they belonged to an AR session that has ended. */
  reset(): void;
}

export type MeasureStore = StoreApi<MeasureState>;

/** Aim updates under 5 mm are dropped: the hit test runs every frame. */
const AIM_EPSILON_M = 0.005;

export function createMeasureStore(): MeasureStore {
  return createStore<MeasureState>((set, get) => ({
    tracking: 'initializing',
    everNormal: false,
    aim: null,
    side: 'width',
    start: null,
    widthM: null,
    depthM: null,
    track: (state, reason) => {
      const tracking = trackingPhase(state, reason, get().everNormal);
      if (tracking !== get().tracking) set({ tracking, everNormal: get().everNormal || tracking === 'normal' });
    },
    setAim: (aim) => {
      const prev = get().aim;
      if (aim === null ? prev === null : prev !== null && Math.hypot(aim[0] - prev[0], aim[1] - prev[1], aim[2] - prev[2]) < AIM_EPSILON_M) return;
      set({ aim });
    },
    mark: () => {
      const { aim, start, side, tracking } = get();
      if (aim === null || tracking !== 'normal') return;
      if (start === null) {
        set({ start: aim });
        return;
      }
      const length = floorDistance(start, aim);
      if (side === 'width') set({ widthM: length, start: null, side: 'depth' });
      else set({ depthM: length, start: null });
    },
    undo: () => {
      const { start, side, depthM } = get();
      if (start !== null) set({ start: null });
      else if (depthM !== null) set({ depthM: null });
      else if (side === 'depth') set({ widthM: null, side: 'width' });
    },
    reset: () => set({ tracking: 'initializing', everNormal: false, aim: null, side: 'width', start: null, widthM: null, depthM: null }),
  }));
}
