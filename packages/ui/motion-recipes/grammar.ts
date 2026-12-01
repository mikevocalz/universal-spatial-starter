/**
 * The motion grammar: every recipe's timeline, defined once with Kinetrell's
 * `defineMotion` and validated with `compileMotion` (kinetrell/core). Native
 * plays these through `kinetrell/native` (Reanimated), web through
 * `kinetrell/web/react` (GSAP). Numbers come from `kineticMotion` in
 * @acme/theme; nothing here is tuned inline.
 *
 * Measured recipes (shared element, bag travel) are factories: the shape is
 * fixed here, the rectangles arrive at run time.
 *
 * Server-safe: no React, no DOM, no Reanimated.
 */
import { compileMotion, defineMotion, type MotionDefinition } from 'kinetrell/core';
import { kineticMotion as k } from '@acme/theme';
import { center, flipFrom, type Rect } from './geometry.ts';

/**
 * Where a motion rests when the OS asks for reduced motion. Kinetrell settles
 * to the final frame (`finish`) unless told otherwise; scroll-linked scenes
 * hold their first frame (`pause`), which is the page at rest.
 */
export type ReducedRest = 'finish' | 'pause';

/** Product card image flying to its place on the product page (FLIP on the destination). */
export function sharedElementMotion(first: Rect, last: Rect) {
  return defineMotion({
    id: 'shared-element',
    initial: { element: { ...flipFrom(first, last), opacity: 1 } },
    tracks: [
      {
        target: 'element',
        to: { x: 0, y: 0, scaleX: 1, scaleY: 1 },
        durationMs: k.duration.standard,
        ease: k.ease.move,
      },
    ],
  });
}

/**
 * The destination before and after a flight: at rest, visible or (for the one
 * frame between mount and measure on native, when a flight is pending) hidden.
 * No tracks, so it compiles to a zero-length motion that only sets styles.
 */
export const sharedElementRest = {
  visible: /*#__PURE__*/ defineMotion({
    id: 'shared-element-rest',
    initial: { element: { x: 0, y: 0, scaleX: 1, scaleY: 1, opacity: 1 } },
    tracks: [],
  }),
  pending: /*#__PURE__*/ defineMotion({
    id: 'shared-element-pending',
    initial: { element: { x: 0, y: 0, scaleX: 1, scaleY: 1, opacity: 0 } },
    tracks: [],
  }),
};

/** Target name of bento module `index`. */
export const bentoTarget = (index: number) => `module-${index}`;

const bentoCache = new Map<number, MotionDefinition>();

/** Bento modules rising in reading order, one stagger step apart. */
export function bentoRevealMotion(count: number): MotionDefinition {
  if (!Number.isInteger(count) || count < 1) throw new RangeError('bento needs at least one module');
  const cached = bentoCache.get(count);
  if (cached) return cached;
  const indices = Array.from({ length: count }, (_, i) => i);
  const definition = defineMotion({
    id: `bento-reveal-${count}`,
    initial: Object.fromEntries(indices.map((i) => [bentoTarget(i), { opacity: 0, y: k.distance.rise }])),
    tracks: indices.map((i) => ({
      target: bentoTarget(i),
      to: { opacity: 1, y: 0 },
      atMs: i * k.stagger.bento,
      durationMs: k.duration.standard,
      ease: k.ease.enter,
    })),
  });
  bentoCache.set(count, definition);
  return definition;
}

/** A veil drawing back off a picture while the picture settles from slightly large. */
export const imageRevealMotion = /*#__PURE__*/ defineMotion({
  id: 'image-reveal',
  initial: {
    veil: { scaleY: 1 },
    image: { scale: k.scale.imageSettle },
  },
  tracks: [
    { target: 'veil', to: { scaleY: 0 }, durationMs: k.duration.narrative, ease: k.ease.move },
    { target: 'image', to: { scale: 1 }, durationMs: k.duration.narrative, ease: k.ease.enter },
  ],
});

/**
 * Storefront photograph frames, played on the picture inside a clipped frame
 * (target `image`). `editorial`: a lead or editorial photograph settles from
 * slightly large as it arrives (the home's editorial photograph plays it on
 * load as the page's one entrance). `gallery`: the product page's main photo
 * settles when the shopper picks another view. `card`: a catalog card's photo
 * pushes in on hover or keyboard focus and plays back on leave.
 */
export const mediaFrameMotion = {
  editorial: /*#__PURE__*/ defineMotion({
    id: 'media-editorial',
    initial: { image: { scale: k.scale.imageSettle } },
    tracks: [{ target: 'image', to: { scale: 1 }, durationMs: k.duration.narrative, ease: k.ease.enter }],
  }),
  gallery: /*#__PURE__*/ defineMotion({
    id: 'media-gallery',
    initial: { image: { scale: k.scale.imageSettle } },
    tracks: [{ target: 'image', to: { scale: 1 }, durationMs: k.duration.standard, ease: k.ease.settle }],
  }),
  card: /*#__PURE__*/ defineMotion({
    id: 'media-card',
    initial: { image: { scale: 1 } },
    tracks: [{ target: 'image', to: { scale: k.scale.imageSettle }, durationMs: k.duration.standard, ease: k.ease.enter }],
  }),
} as const;

export type MediaFrame = keyof typeof mediaFrameMotion;

/**
 * The newly chosen swatch's photo fading in over the previous one. `settled`
 * is the layer underneath (or the only layer at rest): it holds full opacity
 * so a layer can change role without remounting its image.
 */
export const swatchCrossfadeMotion = /*#__PURE__*/ defineMotion({
  id: 'swatch-crossfade',
  initial: { incoming: { opacity: 0 }, settled: { opacity: 1 } },
  tracks: [{ target: 'incoming', to: { opacity: 1 }, durationMs: k.duration.quick, ease: k.ease.move }],
});

/**
 * The same beat for a 3D material swap: `mix` runs 0 to 1 and the renderer
 * blends the outgoing material into the incoming one by it, reading the value
 * in its own frame loop.
 */
export const materialBlendMotion = /*#__PURE__*/ defineMotion({
  id: 'material-blend',
  initial: { blend: { mix: 0 } },
  tracks: [{ target: 'blend', to: { mix: 1 }, durationMs: k.duration.quick, ease: k.ease.move }],
});

/**
 * The add-to-bag token: leaves the button's centre, lands on the bag count's
 * centre, shrinking, and fades out over the last beat. Coordinates are the
 * window positions of the two centres; the layer sits at the window origin.
 */
export function bagTravelMotion(from: Rect, to: Rect) {
  const start = center(from);
  const end = center(to);
  return defineMotion({
    id: 'bag-travel',
    initial: { token: { x: start.x, y: start.y, scale: 1, opacity: 1 } },
    tracks: [
      { target: 'token', to: { x: end.x, y: end.y }, durationMs: k.duration.standard, ease: k.ease.move },
      { target: 'token', to: { scale: k.scale.flightEnd }, durationMs: k.duration.standard, ease: k.ease.settle },
      {
        target: 'token',
        to: { opacity: 0 },
        atMs: k.duration.standard - k.duration.micro,
        durationMs: k.duration.micro,
        ease: k.ease.settle,
      },
    ],
  });
}

/** The bag count answering the landing: one bump out and back. */
export const bagBumpMotion = /*#__PURE__*/ defineMotion({
  id: 'bag-bump',
  initial: { count: { scale: 1 } },
  tracks: [
    {
      target: 'count',
      to: { scale: k.scale.bump },
      durationMs: k.duration.micro,
      ease: k.ease.enter,
      repeat: 1,
      yoyo: true,
    },
  ],
});

/**
 * Web drawer: the panel slides in from the left edge over a scrim. Played
 * forward to open, reversed to close. xPercent is GSAP's own-width unit; the
 * native drawer is a platform control and does not use this.
 */
export const drawerMotion = /*#__PURE__*/ defineMotion({
  id: 'drawer',
  initial: {
    scrim: { opacity: 0 },
    panel: { xPercent: k.drawer.closedX },
  },
  tracks: [
    { target: 'scrim', to: { opacity: 1 }, durationMs: k.duration.quick, ease: k.ease.settle },
    { target: 'panel', to: { xPercent: 0 }, durationMs: k.duration.standard, ease: k.ease.move },
  ],
});

/**
 * Web disclosure body: height opens to its content (GSAP resolves `auto`)
 * while the content settles down onto the row. Native disclosures are the
 * platform control (@expo/ui Collapsible) and keep its animation.
 */
export const disclosureMotion = /*#__PURE__*/ defineMotion({
  id: 'disclosure',
  initial: { body: { height: 0, opacity: 0, y: -k.distance.nudge } },
  tracks: [
    { target: 'body', to: { height: 'auto', opacity: 1, y: 0 }, durationMs: k.duration.quick, ease: k.ease.move },
  ],
});

/**
 * Web home hero, scrubbed by scroll: the media drifts down and pushes in, the
 * copy lifts away. Duration is a scale for ScrollTrigger to map onto the
 * scroll range, not a time anyone waits for.
 */
export const scrollHeroMotion = /*#__PURE__*/ defineMotion({
  id: 'scroll-hero',
  initial: {
    media: { yPercent: 0, scale: 1 },
    copy: { opacity: 1, y: 0 },
  },
  tracks: [
    {
      target: 'media',
      to: { yPercent: k.parallax.hero, scale: k.scale.heroPush },
      durationMs: k.duration.narrative,
      ease: k.ease.scrub,
    },
    { target: 'copy', to: { opacity: 0, y: -k.distance.lift }, durationMs: k.duration.narrative, ease: k.ease.scrub },
  ],
});

/**
 * Page-level limits (GRAMMAR.md rules 8 and 9). A page has at most one
 * orchestrated entrance: one motion that plays on load without the visitor
 * scrolling or pressing anything (a hero settle, a first-screen stagger).
 * Reveals that wait for scroll and answers to a press are not entrances. A
 * pinned scroll scene (ScrollTrigger `pin`) holds the page for at most 2.5
 * viewport heights in total.
 */
export const pageMotionLimits = {
  orchestratedEntrances: 1,
  pinnedScrollViewports: 2.5,
} as const;

/** What a page plays: its load-time entrances and the length of each pinned scene, in viewport heights. */
export interface PageMotionPlan {
  readonly route: string;
  readonly entrances: readonly string[];
  readonly pinnedScrollViewports?: readonly number[];
}

/** Every way `plan` breaks the page limits; empty when it keeps them. */
export function pageMotionProblems(plan: PageMotionPlan): string[] {
  const problems: string[] = [];
  if (plan.entrances.length > pageMotionLimits.orchestratedEntrances) {
    problems.push(`${plan.route}: ${plan.entrances.length} entrances on load (${plan.entrances.join(', ')}); a page has ${pageMotionLimits.orchestratedEntrances}`);
  }
  const pinned = (plan.pinnedScrollViewports ?? []).reduce((sum, length) => sum + length, 0);
  if (pinned > pageMotionLimits.pinnedScrollViewports) {
    problems.push(`${plan.route}: pinned scroll runs ${pinned} viewport heights; the limit is ${pageMotionLimits.pinnedScrollViewports}`);
  }
  return problems;
}

/** Reduced-motion rest per recipe; GRAMMAR.md lists the reasoning. */
export const reducedRest = {
  'shared-element': 'finish',
  'bento-reveal': 'finish',
  'image-reveal': 'finish',
  'swatch-crossfade': 'finish',
  'material-blend': 'finish',
  'media-editorial': 'finish',
  'media-gallery': 'finish',
  'media-card': 'finish',
  'bag-travel': 'finish',
  'bag-bump': 'finish',
  drawer: 'finish',
  disclosure: 'finish',
  'scroll-hero': 'pause',
} as const satisfies Record<string, ReducedRest>;

// Compiled at module scope for the web providers, which take compiled motion.
// One export each, marked pure, so a page keeps only the motions it renders:
// an object of compileMotion calls kept every definition on every page.
export const compiledImageReveal = /*#__PURE__*/ compileMotion(imageRevealMotion);
export const compiledSwatchCrossfade = /*#__PURE__*/ compileMotion(swatchCrossfadeMotion);
export const compiledMaterialBlend = /*#__PURE__*/ compileMotion(materialBlendMotion);
export const compiledSharedElementVisible = /*#__PURE__*/ compileMotion(sharedElementRest.visible);
export const compiledBagBump = /*#__PURE__*/ compileMotion(bagBumpMotion);
export const compiledDrawer = /*#__PURE__*/ compileMotion(drawerMotion);
export const compiledDisclosure = /*#__PURE__*/ compileMotion(disclosureMotion);
export const compiledScrollHero = /*#__PURE__*/ compileMotion(scrollHeroMotion);
export const compiledMediaEditorial = /*#__PURE__*/ compileMotion(mediaFrameMotion.editorial);
export const compiledMediaGallery = /*#__PURE__*/ compileMotion(mediaFrameMotion.gallery);
export const compiledMediaCard = /*#__PURE__*/ compileMotion(mediaFrameMotion.card);
