/**
 * Cross-screen motion state. A shared element's source rect has to outlive the
 * card that recorded it (the card's screen goes away on navigation), and the
 * add-to-bag token has to find the bag count wherever the header puts it, so
 * both live in one app-wide Zustand store rather than in component state.
 *
 * Only discrete facts go here (a rect at press time, a flight id). Frame-by-
 * frame values stay on the animation runtime.
 */
import { createStore } from 'zustand/vanilla';
import { isMeasurable, type Rect } from './geometry.ts';

export interface Flight {
  id: number;
  from: Rect;
  to: Rect;
}

export interface MotionRecipesState {
  /** Source rects by shared-element key, recorded when the card is pressed. */
  sharedSources: Record<string, Rect>;
  /** Tokens in flight to the bag. */
  flights: readonly Flight[];
  /** Increments when a token lands; the bag count bumps on each change. */
  landings: number;
}

const initialState = (): MotionRecipesState => ({ sharedSources: {}, flights: [], landings: 0 });

export const motionRecipesStore = createStore<MotionRecipesState>(initialState);

let nextFlightId = 1;

/**
 * Measurers registered by mounted `SharedElementSource` and `AddToBagOrigin`
 * views, by id. Functions, not state: nothing renders from them.
 */
type Measure = () => Promise<Rect | null>;
const sources = new Map<string, Measure>();
const origins = new Map<string, Measure>();
/** Mounted bag counts, newest last; the newest is the one on screen. */
const anchors: Measure[] = [];

function register(map: Map<string, Measure>, id: string, measure: Measure) {
  map.set(id, measure);
  return () => {
    if (map.get(id) === measure) map.delete(id);
  };
}

export const motionRecipes = {
  registerSharedSource: (id: string, measure: Measure) => register(sources, id, measure),
  registerBagOrigin: (id: string, measure: Measure) => register(origins, id, measure),
  registerBagAnchor(measure: Measure) {
    anchors.push(measure);
    return () => {
      const at = anchors.lastIndexOf(measure);
      if (at >= 0) anchors.splice(at, 1);
    };
  },

  /** Press handler, before navigating: record where the card's picture sits now. */
  async captureSharedElement(id: string) {
    const rect = await sources.get(id)?.();
    if (rect) motionRecipes.recordSharedSource(id, rect);
  },

  /**
   * After the bag accepts the item: fly a token from the origin `id` to the
   * bag count. Both are measured now, so a scrolled page or a moved header
   * cannot leave a stale rect behind.
   */
  async launchToBag(id: string) {
    const [from, to] = await Promise.all([origins.get(id)?.() ?? null, anchors.at(-1)?.() ?? null]);
    return motionRecipes.launch(from, to);
  },

  recordSharedSource(key: string, rect: Rect) {
    if (!isMeasurable(rect)) return;
    motionRecipesStore.setState((s) => ({ sharedSources: { ...s.sharedSources, [key]: rect } }));
  },

  /** Returns the source rect once; a second visit to the page does not fly again. */
  takeSharedSource(key: string): Rect | null {
    const rect = motionRecipesStore.getState().sharedSources[key] ?? null;
    if (rect) {
      motionRecipesStore.setState((s) => {
        const { [key]: _taken, ...rest } = s.sharedSources;
        return { sharedSources: rest };
      });
    }
    return rect;
  },

  /**
   * Launch a token from `from` to the bag. With no bag on screen, or nothing
   * measurable to leave from, there is nowhere to fly: the landing counts
   * straight away so the count still answers the press.
   */
  launch(from: Rect | null, to: Rect | null): number | null {
    if (!isMeasurable(from) || !isMeasurable(to)) {
      motionRecipesStore.setState((s) => ({ landings: s.landings + 1 }));
      return null;
    }
    const id = nextFlightId++;
    motionRecipesStore.setState((s) => ({ flights: [...s.flights, { id, from, to }] }));
    return id;
  },

  land(id: number) {
    motionRecipesStore.setState((s) =>
      s.flights.some((f) => f.id === id)
        ? { flights: s.flights.filter((f) => f.id !== id), landings: s.landings + 1 }
        : s,
    );
  },

  /** Test and story isolation. */
  reset() {
    motionRecipesStore.setState(initialState());
    sources.clear();
    origins.clear();
    anchors.length = 0;
  },
};
