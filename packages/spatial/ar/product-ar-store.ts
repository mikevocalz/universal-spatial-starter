import { createStore, type StoreApi } from 'zustand/vanilla';
import { trackingPhase, type TrackingPhase } from './tracking';

export type Vec3 = [number, number, number];

export interface ProductARState {
  readonly tracking: TrackingPhase;
  readonly everNormal: boolean;
  /** Where the piece stands, in world space, and the surface normal there. */
  readonly placed: { readonly point: Vec3; readonly normal: Vec3 } | null;
  /** Turn about the surface normal, committed at the end of each two-finger gesture. */
  readonly rotationDeg: number;
  /** The live turn while a rotate gesture is under way. */
  readonly gestureDeg: number;
  readonly model: 'loading' | 'ready' | 'failed';
  /** Bumped by `reset`, so the plane selector clears its selection and the customer can place again. */
  readonly session: number;
  track(state: number, reason: number): void;
  place(point: Vec3, normal: Vec3): void;
  rotate(degrees: number, ended: boolean): void;
  setModel(model: ProductARState['model']): void;
  reset(): void;
}

export type ProductARStore = StoreApi<ProductARState>;

export function createProductARStore(): ProductARStore {
  return createStore<ProductARState>((set, get) => ({
    tracking: 'initializing',
    everNormal: false,
    placed: null,
    rotationDeg: 0,
    gestureDeg: 0,
    model: 'loading',
    session: 0,
    track: (state, reason) => {
      const tracking = trackingPhase(state, reason, get().everNormal);
      if (tracking === get().tracking) return;
      set({ tracking, everNormal: get().everNormal || tracking === 'normal' });
    },
    place: (point, normal) => set({ placed: { point, normal } }),
    rotate: (degrees, ended) =>
      set((s) => (ended ? { rotationDeg: (((s.rotationDeg + degrees) % 360) + 360) % 360, gestureDeg: 0 } : { gestureDeg: degrees })),
    setModel: (model) => set({ model }),
    reset: () => set((s) => ({ placed: null, rotationDeg: 0, gestureDeg: 0, session: s.session + 1 })),
  }));
}
