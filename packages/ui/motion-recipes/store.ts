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
  /** Where the bag count sits on screen, or null when no header shows it. */
  bagAnchor: Rect | null;
  /** Tokens in flight to the bag. */
  flights: readonly Flight[];
  /** Increments when a token lands; the bag count bumps on each change. */
  landings: number;
}

const initialState = (): MotionRecipesState => ({ sharedSources: {}, bagAnchor: null, flights: [], landings: 0 });

export const motionRecipesStore = createStore<MotionRecipesState>(initialState);

let nextFlightId = 1;

/**
 * Measurers registered by mounted `SharedElementSource` and `AddToBagOrigin`
 * views, by id. Functions, not state: nothing renders from them.
 */
type Measure = () => Promise<Rect | null>;
const sources = new Map<string, Measure>();
const origins = new Map<string, Measure>();

function register(map: Map<string, Measure>, id: string, measure: Measure) {
  map.set(id, measure);
  return () => {
    if (map.get(id) === measure) map.delete(id);
  };
}

export const motionRecipes = {
  registerSharedSource: (id: string, measure: Measure) => register(sources, id, measure),
  registerBagOrigin: (id: string, measure: Measure) => register(origins, id, measure),

  /** Press handler, before navigating: record where the card's picture sits now. */
  async captureSharedElement(id: string) {
    const rect = await sources.get(id)?.();
    if (rect) motionRecipes.recordSharedSource(id, rect);
  },

  /** After the bag accepts the item: fly a token from the origin `id` to the bag count. */
  async launchToBag(id: string) {
    const rect = await origins.get(id)?.();
    return motionRecipes.launch(rect ?? { x: 0, y: 0, width: 0, height: 0 });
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

  setBagAnchor(rect: Rect | null) {
    motionRecipesStore.setState({ bagAnchor: isMeasurable(rect) ? rect : null });
  },

  /**
   * Launch a token from `from` to the bag. With no bag on screen, or nothing
   * measurable to leave from, there is nowhere to fly: the landing counts
   * straight away so the count still answers the press.
   */
  launch(from: Rect): number | null {
    const to = motionRecipesStore.getState().bagAnchor;
    if (!to || !isMeasurable(from)) {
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
  },
};
