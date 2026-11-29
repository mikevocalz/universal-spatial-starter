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
import {
  compileMotion,
  cubicBezier,
  defineMotion,
  defineTransition,
  keyframesToTracks,
  spring,
  springDurationMs,
  steps,
  type MotionDefinition,
  type MotionEase,
  type MotionState,
  type SpringEase,
} from 'kinetrell/core';
import { kineticMotion as k, motion as motionScale, motionTokens } from '@acme/theme';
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

/** Reduced-motion rest per recipe; GRAMMAR.md lists the reasoning. */
export const reducedRest = {
  'shared-element': 'finish',
  'bento-reveal': 'finish',
  'image-reveal': 'finish',
  'swatch-crossfade': 'finish',
  'material-blend': 'finish',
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

// ---- the kit ----------------------------------------------------------------
// @acme/ui's own components (entrances, press feedback, panes, loaders, text
// effects). They moved here from Legend Motion presets and Reanimated CSS
// animations with their timing unchanged; the numbers are in
// kineticMotion.kit. Universal components play them through ./kinetic,
// native-only ones through kinetrell/native, web-only ones through
// kinetrell/web.

const kit = k.kit;
const curve = (points: readonly [number, number, number, number], inOut = false) =>
  cubicBezier(points[0], points[1], points[2], points[3], { inOut });

/** `cubic-bezier(a, b, c, d)` from a theme easing string. */
function cssCurve(value: string) {
  const [x1 = 0, y1 = 0, x2 = 1, y2 = 1] = (value.match(/-?\d*\.?\d+/g) ?? []).map(Number);
  return cubicBezier(x1, y1, x2, y2);
}

/** The kit's eases: CSS's named curves and React Native's inertial in-out. */
export const kitEase = {
  easeOut: /*#__PURE__*/ curve(kit.curve.easeOut),
  easeInOut: /*#__PURE__*/ curve(kit.curve.easeInOut),
  inertialInOut: /*#__PURE__*/ curve(kit.curve.inertial, true),
  standard: /*#__PURE__*/ cssCurve(motionScale.easing.standard),
  emphasized: /*#__PURE__*/ cssCurve(motionScale.easing.emphasized),
} as const;

/** The kit's springs, with their rest times solved once. */
export const kitSpring = {
  pop: /*#__PURE__*/ spring(kit.spring.pop),
  dock: /*#__PURE__*/ spring(kit.spring.dock),
  press: /*#__PURE__*/ spring(kit.spring.press),
  inspector: /*#__PURE__*/ spring(kit.spring.inspector),
  cursor: /*#__PURE__*/ spring(kit.spring.cursor),
  selectionDot: /*#__PURE__*/ spring(kit.spring.selectionDot),
} as const;

/** A track whose ease is a spring lasts as long as the spring takes to rest. */
const springTrack = (s: SpringEase) => ({ durationMs: springDurationMs(s), ease: s });

/** One element entering from `from` to rest. */
function entrance(id: string, from: MotionState, to: MotionState, timing: { durationMs: number; ease: MotionEase }) {
  return defineMotion({ id, initial: { view: from }, tracks: [{ target: 'view', to, ...timing }] });
}

/** FadeIn: a content block rising into place (Legend Motion's 280 ms easeOut tween, y only). */
export const fadeInMotion = /*#__PURE__*/ entrance('kit-fade-in', { y: kit.distance.rise }, { y: 0 }, {
  durationMs: kit.duration.rise,
  ease: kitEase.easeOut,
});

/** ScaleIn: a pop entrance on the `pop` spring. */
export const scaleInMotion = /*#__PURE__*/ entrance('kit-scale-in', { scale: kit.scale.pop }, { scale: 1 }, springTrack(kitSpring.pop));

/** SlideUp: a docked surface rising on the `dock` spring. */
export const slideUpMotion = /*#__PURE__*/ entrance('kit-slide-up', { y: kit.distance.dock }, { y: 0 }, springTrack(kitSpring.dock));

/** The reduced siblings: a fade timed by motionTokens (`motion-enter` for FadeIn and ScaleIn, `motion-step` for SlideUp). */
export const reducedEnterMotion = /*#__PURE__*/ entrance('kit-reduced-enter', { opacity: 0 }, { opacity: 1 }, {
  durationMs: motionTokens['motion-enter'].reduced.durationMs,
  ease: kitEase.emphasized,
});
export const reducedStepMotion = /*#__PURE__*/ entrance('kit-reduced-step', { opacity: 0 }, { opacity: 1 }, {
  durationMs: motionTokens['motion-step'].reduced.durationMs,
  ease: kitEase.standard,
});

/** Native press feedback: the pressed state on the `press` spring, both ways. */
export const pressTransition = /*#__PURE__*/ defineTransition({ id: 'kit-press', ...springTrack(kitSpring.press) });
export const pressState = {
  rest: { scale: 1, opacity: 1 },
  pressed: { scale: kit.scale.press, opacity: kit.opacity.press },
} as const;

/** Collapsible pane width: a tween, never a spring (an overshoot reflows every neighbour each frame). */
export const paneWidthTransition = /*#__PURE__*/ defineTransition({
  id: 'kit-pane-width',
  durationMs: kit.duration.paneWidth,
  ease: kitEase.inertialInOut,
});

/** Chevron and pane-toggle rotation. */
export const disclosureRotateTransition = /*#__PURE__*/ defineTransition({
  id: 'kit-disclosure-rotate',
  durationMs: kit.duration.toggle,
  ease: kitEase.inertialInOut,
});

/** The inspector drawer sliding over the detail pane. */
export const inspectorTransition = /*#__PURE__*/ defineTransition({ id: 'kit-inspector', ...springTrack(kitSpring.inspector) });

/** Switch thumb. */
export const switchThumbTransition = /*#__PURE__*/ defineTransition({
  id: 'kit-switch-thumb',
  durationMs: kit.duration.toggle,
  ease: kitEase.easeOut,
});

/** Progress fills following their value. */
const fill = (id: string, durationMs: number) => defineTransition({ id, durationMs, ease: kitEase.easeOut });
export const arrowFillTransition = /*#__PURE__*/ fill('kit-arrow-fill', kit.duration.arrowFill);
export const cityFillTransition = /*#__PURE__*/ fill('kit-city-fill', kit.duration.cityFill);
export const rainFillTransition = /*#__PURE__*/ fill('kit-rain-fill', kit.duration.rainFill);
export const tankFillTransition = /*#__PURE__*/ fill('kit-tank-fill', kit.duration.tankFill);

const frameArmCache = new Map<number, ReturnType<typeof defineTransition>>();
/** Accent-frame arm length on hover; its duration is the component's `transitionDuration` prop. */
export function frameArmTransition(durationMs: number) {
  let transition = frameArmCache.get(durationMs);
  if (!transition) {
    transition = defineTransition({ id: `kit-frame-arm-${durationMs}`, durationMs, ease: kitEase.easeOut });
    frameArmCache.set(durationMs, transition);
  }
  return transition;
}

/** The chart selection dot growing in under the finger and out when it lifts. */
export const selectionDotTransition = /*#__PURE__*/ defineTransition({ id: 'kit-selection-dot', ...springTrack(kitSpring.selectionDot) });

/** The custom cursor growing over a control and dipping on press. */
export const cursorScaleTransition = /*#__PURE__*/ defineTransition({ id: 'kit-cursor-scale', ...springTrack(kitSpring.cursor) });

/**
 * Pane header hiding on scroll: the header slides up by its own height and
 * fades. Scroll drives the playhead, so the duration is the scale the scroll
 * maps onto; `stickyHeaderSettle` is the snap when scrolling stops (Reanimated's
 * default quad in-out, which the header used before).
 */
export const stickyHeaderMotion = /*#__PURE__*/ defineMotion({
  id: 'kit-sticky-header',
  initial: { header: { yPercent: 0, opacity: 1 } },
  tracks: [{ target: 'header', to: { yPercent: -100, opacity: 0 }, durationMs: k.duration.standard, ease: k.ease.scrub }],
});
export const stickyHeaderSettle = { durationMs: kit.duration.toggle, ease: 'quad.inOut' } as const;

/** Chart intros: a 0-to-1 progress the canvas maps onto its own props. */
const intro = (id: string, durationMs: number) =>
  defineMotion({ id, initial: { intro: { p: 0 } }, tracks: [{ target: 'intro', to: { p: 1 }, durationMs, ease: 'cubic.out' }] });
export const barIntroMotion = /*#__PURE__*/ intro('kit-bar-intro', kit.duration.barIntro);
export const donutIntroMotion = /*#__PURE__*/ intro('kit-donut-intro', kit.duration.donutIntro);
export const lineIntroMotion = /*#__PURE__*/ intro('kit-line-intro', kit.duration.lineIntro);

type Frame = { offset: number; value: MotionState };

/**
 * A looping keyframe animation on one target, CSS-style: `ease` applies to
 * each segment between keyframes, the motion starts on its first keyframe.
 */
function loop(id: string, target: string, frames: Frame[], durationMs: number, ease: MotionEase, options: { yoyo?: boolean } = {}) {
  return defineMotion({
    id,
    repeat: 'infinite',
    yoyo: options.yoyo ?? false,
    initial: { [target]: frames[0]!.value },
    tracks: keyframesToTracks(target, frames, { durationMs, ease }),
  });
}

const PULSE: Frame[] = [
  { offset: 0, value: { opacity: 0.35 } },
  { offset: 0.5, value: { opacity: 1 } },
  { offset: 1, value: { opacity: 0.35 } },
];
const FLICKER: Frame[] = [
  { offset: 0, value: { opacity: 1 } },
  { offset: 0.08, value: { opacity: 0.4 } },
  { offset: 0.1, value: { opacity: 1 } },
  { offset: 0.52, value: { opacity: 1 } },
  { offset: 0.54, value: { opacity: 0.3 } },
  { offset: 0.57, value: { opacity: 1 } },
  { offset: 1, value: { opacity: 1 } },
];
const SPIN: Frame[] = [
  { offset: 0, value: { rotate: 0 } },
  { offset: 1, value: { rotate: 360 } },
];
const SPIN_BACK: Frame[] = [
  { offset: 0, value: { rotate: 360 } },
  { offset: 1, value: { rotate: 0 } },
];

/** Status lights: the badge dot and the timeline beacon. */
export const dotPulseMotion = /*#__PURE__*/ loop('kit-dot-pulse', 'light', PULSE, kit.duration.dotPulse, kitEase.easeInOut);
export const dotFlickerMotion = /*#__PURE__*/ loop('kit-dot-flicker', 'light', FLICKER, kit.duration.dotFlicker, kitEase.easeInOut);
export const beaconPulseMotion = /*#__PURE__*/ loop('kit-beacon-pulse', 'light', PULSE, kit.duration.dotPulse, kitEase.easeOut);
export const beaconPingMotion = /*#__PURE__*/ loop(
  'kit-beacon-ping',
  'light',
  [
    { offset: 0, value: { scale: 1, opacity: 0.7 } },
    { offset: 1, value: { scale: kit.scale.ping, opacity: 0 } },
  ],
  kit.duration.ping,
  kitEase.easeOut,
);

/** A timeline stop rising in; stops start `stopStagger` apart. */
export const stopEnterMotion = /*#__PURE__*/ entrance('kit-stop-enter', { opacity: 0, y: kit.distance.stop }, { opacity: 1, y: 0 }, {
  durationMs: kit.duration.stopEnter,
  ease: kitEase.easeOut,
});
export const stopEnterDelay = (index: number) => index * kit.duration.stopStagger;

/** Accent frame on hover. */
export const framePulseMotion = /*#__PURE__*/ loop('kit-frame-pulse', 'arm', PULSE, kit.duration.framePulse, kitEase.easeInOut);
export const frameFlickerMotion = /*#__PURE__*/ loop('kit-frame-flicker', 'arm', FLICKER, kit.duration.frameFlicker, 'linear');

/** Skeleton: windows breathing at scattered phases, a headlight band sweeping each row. */
export const skeletonWindowMotion = /*#__PURE__*/ loop('kit-skeleton-window', 'light', PULSE, kit.duration.windowPulse, kitEase.easeInOut);
/** A window's phase: scattered by building and row so the block never breathes in step. */
export const skeletonWindowDelay = (row: number, building: number) =>
  (building * 370 + row * 210) % kit.duration.windowPulse;
export const skeletonSweepMotion = /*#__PURE__*/ loop(
  'kit-skeleton-sweep',
  'band',
  [
    { offset: 0, value: { xPercent: -100 } },
    { offset: 1, value: { xPercent: 320 } },
  ],
  kit.duration.sweep,
  kitEase.easeInOut,
);
export const skeletonSweepDelay = (row: number) => row * kit.duration.sweepStagger;

/** Circular progress: the lit arc lapping the ring. */
export const arcLapMotion = /*#__PURE__*/ loop('kit-arc-lap', 'arc', SPIN, kit.duration.arcLap, 'linear');

/** Progress bar: the building block's pulse. */
export const blockPulseMotion = /*#__PURE__*/ loop('kit-block-pulse', 'light', PULSE, kit.duration.blockPulse, kitEase.easeInOut);

/** Turbine loader: water rocking in the tank. */
export const sloshMotion = /*#__PURE__*/ loop(
  'kit-slosh',
  'water',
  [
    { offset: 0, value: { scaleY: 0.3 } },
    { offset: 0.5, value: { scaleY: 0.85 } },
    { offset: 1, value: { scaleY: 0.3 } },
  ],
  kit.duration.slosh,
  kitEase.easeInOut,
);

/** Neon text: the glow layer breathing, there and back. */
export const glowMotion = /*#__PURE__*/ loop(
  'kit-glow',
  'glow',
  [
    { offset: 0, value: { opacity: 0.35 } },
    { offset: 1, value: { opacity: 1 } },
  ],
  kit.duration.glow,
  kitEase.easeInOut,
  { yoyo: true },
);

/** Blur text on native: focusing in once. */
export const focusInMotion = /*#__PURE__*/ entrance('kit-focus-in', { opacity: 0, scale: kit.scale.focus }, { opacity: 1, scale: 1 }, {
  durationMs: kit.duration.focus,
  ease: kitEase.easeOut,
});

// Loops whose period is a component prop (a loader's speed, a frame's lap):
// the shape is fixed here, the duration arrives with the props. Each
// combination is built once.
const loopCache = new Map<string, MotionDefinition>();
function cached(key: string, build: () => MotionDefinition) {
  let definition = loopCache.get(key);
  if (!definition) {
    definition = build();
    loopCache.set(key, definition);
  }
  return definition;
}

/** A full turn, clockwise or back, every `durationMs` (fans, cursor reticles, beam rotors). */
export function spinMotion(durationMs: number, reverse = false) {
  return cached(`spin:${durationMs}:${reverse}`, () =>
    loop(`kit-spin-${reverse ? 'back' : 'on'}-${durationMs}`, 'rotor', reverse ? SPIN_BACK : SPIN, durationMs, 'linear'),
  );
}

/** The counter-rotating reticle diamond: 0 to -360. */
export function counterSpinMotion(durationMs: number) {
  return cached(`counter:${durationMs}`, () =>
    loop(`kit-counter-spin-${durationMs}`, 'rotor', [
      { offset: 0, value: { rotate: 0 } },
      { offset: 1, value: { rotate: -360 } },
    ], durationMs, 'linear'),
  );
}

/** Web beam frame: the second rotor runs from 180 back to -180, the pulse variant dims halfway round. */
export function beamRotorMotion(durationMs: number, variant: 'spin' | 'back' | 'pulse') {
  const frames: Record<typeof variant, Frame[]> = {
    spin: SPIN,
    back: [
      { offset: 0, value: { rotate: 180 } },
      { offset: 1, value: { rotate: -180 } },
    ],
    pulse: [
      { offset: 0, value: { rotate: 0, opacity: 1 } },
      { offset: 0.5, value: { rotate: 180, opacity: 0.35 } },
      { offset: 1, value: { rotate: 360, opacity: 1 } },
    ],
  };
  return cached(`beam:${durationMs}:${variant}`, () => loop(`kit-beam-${variant}-${durationMs}`, 'rotor', frames[variant], durationMs, 'linear'));
}

/** Native beam frame: the lap angle in radians, from `start` one turn round, for Skia. */
export function beamLapMotion(durationMs: number, start: number, reverse: boolean) {
  const turn = Math.PI * 2;
  return cached(`lap:${durationMs}:${start}:${reverse}`, () =>
    loop(`kit-beam-lap-${durationMs}-${reverse ? 'back' : 'on'}`, 'lap', [
      { offset: 0, value: { angle: start } },
      { offset: 1, value: { angle: start + (reverse ? -turn : turn) } },
    ], durationMs, 'linear'),
  );
}

/**
 * Arrow loader: a chevron lighting in sequence, like a platform arrival board.
 * `speedMs` is the gap between neighbours lighting; a chevron's cycle is 1.6 of it.
 */
export function arrowMarchMotion(speedMs: number) {
  const durationMs = speedMs * 1.6;
  return cached(`march:${durationMs}`, () =>
    loop(`kit-arrow-march-${durationMs}`, 'cell', [
      { offset: 0, value: { opacity: 0.22 } },
      { offset: 0.25, value: { opacity: 1 } },
      { offset: 0.55, value: { opacity: 0.22 } },
      { offset: 1, value: { opacity: 0.22 } },
    ], durationMs, 'linear'),
  );
}

/** Each chevron starts its share of one step later, in reading order along the strip. */
export const arrowMarchDelay = (position: number, count: number, speedMs: number) => (position * speedMs) / count;

/** Progress bar, indeterminate: a lot rising and falling back. */
export const cityBuildMotion = /*#__PURE__*/ loop(
  'kit-city-build',
  'block',
  [
    { offset: 0, value: { scaleY: 0.12 } },
    { offset: 0.45, value: { scaleY: 1 } },
    { offset: 0.7, value: { scaleY: 1 } },
    { offset: 1, value: { scaleY: 0.12 } },
  ],
  kit.duration.cityBuild,
  kitEase.easeInOut,
);
/** Lots start across six tenths of a cycle, left to right. */
export const cityBuildDelay = (lot: number, lots: number) => (lot * kit.duration.cityBuild * 0.6) / lots;

/** Rain towers start half a cycle apart across the row. */
export const rainWindowsDelay = (tower: number, towers: number, durationMs: number) => (tower * durationMs) / (towers * 2);

/** Rain loader, indeterminate: a tower lighting floor by floor, then switching off. */
export function rainWindowsMotion(durationMs: number, floors: number) {
  return cached(`windows:${durationMs}:${floors}`, () =>
    loop(`kit-rain-windows-${durationMs}-${floors}`, 'lit', [
      { offset: 0, value: { scaleY: 0, opacity: 1 } },
      { offset: 0.7, value: { scaleY: 1, opacity: 1 } },
      { offset: 0.86, value: { scaleY: 1, opacity: 1 } },
      { offset: 1, value: { scaleY: 1, opacity: 0 } },
    ], durationMs, steps(floors, 'start')),
  );
}

/** Dialog border beam: each window lit for `length` of the row's windows per lap, then dark. */
export function marqueeMotion(durationMs: number, length: number, windows: number) {
  // Percent offsets to one decimal, as the CSS keyframes were written.
  const on = Number(((length / windows) * 100).toFixed(1));
  const off = Number(Math.min(99, on + 6).toFixed(1));
  return cached(`marquee:${durationMs}:${length}:${windows}`, () =>
    loop(`kit-marquee-${durationMs}-${length}`, 'window', [
      { offset: 0, value: { opacity: 0 } },
      { offset: 0.03, value: { opacity: 1 } },
      { offset: on / 100, value: { opacity: 1 } },
      { offset: off / 100, value: { opacity: 0 } },
      { offset: 1, value: { opacity: 0 } },
    ], durationMs, 'linear'),
  );
}

/** Each window starts its lap its share of the row later, so the light chases along. */
export const marqueeDelay = (index: number, windows: number, lapMs: number) => (index / windows) * lapMs;

/** Glitch text: a colour layer slipping and holding (steps(1) per keyframe). */
export function glitchMotion(durationMs: number, offset: number, sign: 1 | -1, chaos: boolean) {
  const at = (x: number, y: number, skew = 0) => ({ x: sign * x, y: sign * y, skewX: chaos ? sign * skew : 0 });
  const o = offset;
  return cached(`glitch:${durationMs}:${o}:${sign}:${chaos}`, () =>
    loop(`kit-glitch-${durationMs}-${o}-${sign}`, 'layer', [
      { offset: 0, value: at(-o, 0) },
      { offset: 0.08, value: at(-o * 2, o / 2, 8) },
      { offset: 0.12, value: at(o, -o / 2) },
      { offset: 0.16, value: at(-o, 0) },
      { offset: 0.52, value: at(-o, 0) },
      { offset: 0.56, value: at(o * 1.5, o / 2, -6) },
      { offset: 0.6, value: at(-o / 2, -o) },
      { offset: 0.64, value: at(-o, 0) },
      { offset: 1, value: at(-o, 0) },
    ], durationMs, steps(1)),
  );
}
