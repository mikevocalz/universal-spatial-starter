/**
 * Rectangle math shared by the measured recipes (shared element, bag travel).
 * Window coordinates: native `measureInWindow`, web `getBoundingClientRect`.
 * Pure, so the same numbers feed Reanimated and GSAP.
 */

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

/** A rect with no area cannot be a flight end: scaling to it divides by zero. */
export function isMeasurable(rect: Rect | null | undefined): rect is Rect {
  return !!rect && rect.width > 0 && rect.height > 0 && [rect.x, rect.y].every(Number.isFinite);
}

/**
 * FLIP start state for an element laid out at `last`, so that it first appears
 * exactly over `first`. Read with a top-left transform origin: translate, then
 * scale. Both Kinetrell backends compose x/y before scale (kinetrell
 * dist/native worklet valuesToAnimatedStyle pushes translate first; GSAP
 * always composes translate before scale).
 */
export function flipFrom(first: Rect, last: Rect) {
  return {
    x: first.x - last.x,
    y: first.y - last.y,
    scaleX: first.width / last.width,
    scaleY: first.height / last.height,
  };
}

export function center(rect: Rect): Point {
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
}

/** Distance between two centres: how far the add-to-bag token travels. */
export function centerDelta(from: Rect, to: Rect): Point {
  const a = center(from);
  const b = center(to);
  return { x: b.x - a.x, y: b.y - a.y };
}
