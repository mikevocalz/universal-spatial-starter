# Motion grammar

ATELIER moves through one API, [Kinetrell](https://github.com/mikevocalz/Kinetrell), pinned in `pnpm-workspace.yaml` to `6f56520` (0.1.0-alpha.2 plus [Kinetrell #30](https://github.com/mikevocalz/Kinetrell/pull/30)). This page is the contract for every animated thing in the app. [KINETRELL_MOTION.md](../KINETRELL_MOTION.md) covers the integration background; this page covers what ships.

[Documentation index](../README.md)

## Rules

1. **Kinetrell is the only motion API in app code** (master prompt §5, law 6). GSAP and Lenis are reached through `kinetrell/web/*`, Reanimated through `kinetrell/native`. Lint enforces it: `packages/config/eslint/boundaries.mjs` exports `FORBID_MOTION_OUTSIDE_KINETRELL` (applied to `packages/app`), `FORBID_WEB_RENDERING_FROM_NATIVE` (no `gsap`, `@gsap/react`, `lenis` or `framer-motion` in native or shared code) and `FORBID_KINETRELL_WEB_FROM_NATIVE` (no `kinetrell/web/*` in `*.native.*` files).
2. **Every motion is defined once**, with `defineMotion` and validated with `compileMotion`, in `packages/ui/motion-recipes/grammar.ts`. A recipe component never builds a timeline of its own. Measured motions (shared element, bag travel) are factories in the same file: the shape is fixed there, the rectangles arrive at run time.
3. **No raw numbers in components.** Durations, eases, distances, scales, stagger and scrub come from `kineticMotion` in `packages/theme/tokens.ts`. `grammar.test.ts` fails if a track's duration is not a token.
4. **`reducedMotion: 'system'` everywhere.** Under the OS setting, decorative motion settles to its end state. The one exception is scroll-linked motion, which rests on its first frame (the page at the top); see [Reduced motion](#reduced-motion).
5. **System controls keep their platform animation.** Native tabs, the rail, sheets, the native drawer and native disclosures (`@expo/ui` `Collapsible`) are not animated by Kinetrell. The web drawer and web disclosure are Kinetrell's because the web has no platform control for them.
6. **Transform and opacity only**, with one named exception: the web disclosure opens `height` to `auto`, which GSAP measures. A panel is the only place that needs its content height, and there are a handful per page.
7. **No ease-in.** Things arrive on `enter`, move on `move`, leave or come to rest on `settle`.

## Tokens

`kineticMotion` in `packages/theme/tokens.ts`. Durations are milliseconds (Kinetrell's `durationMs`); `build-css.mjs` also emits them as `--duration-kinetic-<step>` and `duration-kinetic-<step>` utilities for CSS transitions.

| Token | Value | Used by |
| --- | --- | --- |
| `duration.micro` | 160 ms | bag count bump, the last beat of the bag token |
| `duration.quick` | 240 ms | swatch crossfade, material blend, disclosure, drawer scrim |
| `duration.standard` | 320 ms | shared element flight, bento module, bag travel, drawer panel |
| `duration.narrative` | 560 ms | image reveal; the scale for the scrubbed hero |
| `ease.enter` | `cubic.out` | bento module, image settle, count bump |
| `ease.move` | `cubic.inOut` | shared element, veil, crossfade, bag travel, drawer panel, disclosure |
| `ease.settle` | `quad.out` | drawer scrim, bag token shrink and fade |
| `ease.scrub` | `linear` | scroll hero (the scroll position is the easing) |
| `stagger.bento` | 70 ms | gap between bento modules starting |
| `distance.nudge` / `rise` / `lift` | 8 / 24 / 48 | disclosure settle / bento rise / hero copy lift |
| `scale.imageSettle` / `bump` / `flightEnd` / `heroPush` | 1.06 / 1.18 / 0.35 / 1.08 | image reveal / count bump / bag token landing / hero media |
| `parallax.hero` | 12 (yPercent) | hero media drift |
| `drawer.closedX` | -100 (xPercent) | web drawer closed position |
| `scrub` | 0.6 s | ScrollTrigger scrub lag (GSAP's unit) |

Eases are Kinetrell `EaseName`s; there is no cubic-bezier input in `kinetrell/core`, so the CSS curves in `motion.easing` are not reused here.

## Recipes

All in `packages/ui/motion-recipes/`, exported from `@acme/ui/motion-recipes` (both platforms) and `@acme/ui/motion-recipes/web` (web only). Stories are in `MotionRecipes.stories.tsx` (Storybook: Motion/Recipes) on the ATELIER starter photographs.

| Recipe | Definition (`grammar.ts`) | Native | Web | Story | Tests |
| --- | --- | --- | --- | --- | --- |
| Product card to product page | `sharedElementMotion(first, last)`, `sharedElementRest` | `SharedElement.native.tsx`: FLIP on the destination, measured with `measureInWindow` | `SharedElement.web.tsx`: measured in a layout effect, before paint | `SharedElementCardToPage` | `grammar.test.ts` "shared element starts over the card…", `store.test.ts` "shared element: …" (4) |
| Staggered bento reveal | `bentoRevealMotion(count)` | `BentoReveal.native.tsx`: plays on mount | `BentoReveal.web.tsx`: plays the first time it is in view | `StaggeredBento` | "bento modules start one stagger apart…" |
| Image reveal | `imageRevealMotion` | `ImageReveal.native.tsx` | `ImageReveal.web.tsx`: the veil is not in server HTML | `ImageReveal` | "image reveal ends with the veil gone…" |
| Swatch crossfade, 3D material hook | `swatchCrossfadeMotion`, `materialBlendMotion` | `SwatchCrossfade.native.tsx`, `useMaterialSwap` reads the native playhead | `SwatchCrossfade.web.tsx`, `useMaterialSwap` runs a GSAP timeline over a plain object | `SwatchCrossfade` | "swatch crossfade ends…", "material blend runs mix…", `swatch-layers.test.ts` (3) |
| Add to bag, travel to the count | `bagTravelMotion(from, to)`, `bagBumpMotion` | `BagTravel.native.tsx` | `BagTravel.web.tsx` | `AddToBagTravel` | "bag token travels centre to centre…", "bag bump…", `store.test.ts` "add to bag: …" (6) |
| Drawer open and close (web) | `drawerMotion` | platform drawer (W2) | `KineticDrawer.web.tsx`: modal dialog, focus trap, Escape, focus return | `Drawer` | "drawer opens to a full scrim…" |
| Expandable panels (web) | `disclosureMotion` | `@expo/ui` `Collapsible` (platform) | `Collapsible.web.tsx` through `presence.web.ts` | `ExpandablePanels` | "disclosure opens to its content height" |
| Scroll-driven home hero (web) | `scrollHeroMotion` | none: native scroll stays native | `ScrollHero.web.tsx` in `SmoothScrollArea`; on `/` through `packages/app/screens/ShowcaseScroll.web.tsx` | `ScrollDrivenHero` | "scroll hero rests on its first frame…" |

Each story is also driven in Chromium by `tooling/verify-motion-browser.mjs`, which checks that the recipe plays and lands (full motion) and lands without playing (reduced motion). Results: [docs/evidence/W1/MOTION-A11Y.md](../evidence/W1/MOTION-A11Y.md).

### Using them

```tsx
// Card list: wrap the picture, capture on press, then navigate.
<SharedElementSource id={slug} className="aspect-[4/5] w-48">{picture}</SharedElementSource>
onPress={async () => { await motionRecipes.captureSharedElement(slug); router.push(`/products/${slug}`); }}

// Product page: the same id.
<SharedElementTarget id={slug} className="aspect-[4/5] w-full">{picture}</SharedElementTarget>

// Bag: mount the layer once at the root, wrap the count and the button.
// Origin and count are measured at launch, so scrolling cannot stale them.
<BagTravelLayer />
<BagCountAnchor><BagCount /></BagCountAnchor>
<AddToBagOrigin id="pdp-add"><Button title="Add to bag" onPress={add} /></AddToBagOrigin>
// after the server accepts the line item:
await motionRecipes.launchToBag('pdp-add');
```

On native, a route that hosts a `SharedElementTarget` presents with the native stack's `animation: 'fade'` (or `'none'`): the element flies in window space, and a sliding screen would move under it.

`useMaterialSwap(materialKey)` returns `{ from, to, mix() }`. A three.js, Viro or Skia renderer calls `mix()` in its own frame loop and blends `from` into `to` by it; with nothing to blend, `from` is null and `mix()` is 1.

## Platform runners

| Entry | Where | What the recipes use |
| --- | --- | --- |
| `kinetrell/core` | everywhere, server-safe | `defineMotion`, `compileMotion`, `evaluateMotion`, `EaseName` |
| `kinetrell/native` | `*.native.tsx` | `useMotion` with `{ autoplay, reducedMotion: 'system', onComplete }`, `MotionView` (wrapped as `KineticView` for Uniwind classes), the handle's `restart`, `playheadMs`, `compiled` |
| `kinetrell/web/react` | `*.web.tsx`, `'use client'` | `GsapMotionProvider` with `reducedMotion="system"`, `reducedMotionBehavior`, `onTimeline`; `Motion.div`; `useBrowserReducedMotion` |
| `kinetrell/web/gsap` | `*.web.tsx` | `createGsapTimeline` (material blend over a plain object), `attachScrollTrigger` (hero) |
| `kinetrell/web/lenis` | `SmoothScroll.web.tsx` | `createKinetrellLenis` with `autoRaf: false` |
| `kinetrell/web/gsap-lenis` | `SmoothScroll.web.tsx` | `connectGsapLenis` |

## Lenis and the single ticker

`SmoothScrollArea` (`packages/ui/motion-recipes/SmoothScroll.web.tsx`, a `'use client'` component) creates Lenis with `createKinetrellLenis({ wrapper, content, autoRaf: false, anchors: false, allowNestedScroll: true })` and never calls the returned `start()`, so Lenis has no loop of its own. `connectGsapLenis(lenis)` adds `lenis.raf` to `gsap.ticker` and calls `ScrollTrigger.update` on Lenis's scroll event. GSAP's ticker is then the one loop that moves Lenis, tweens and scrubs.

The app shell fixes the body (`h-dvh overflow-hidden`), so pages scroll inside an element, and Lenis gets that element as its `wrapper`; `ScrollHero` reads the same element from `SmoothScrollerContext` for ScrollTrigger's `scroller`.

The proof is a browser run, not a unit test: `tooling/verify-motion-browser.mjs` instruments `requestAnimationFrame` before any page script, tags each callback with the loop it belongs to, and records which loop is running when Lenis writes the scroll position and when GSAP writes a transform. On `/` and on the Storybook hero, one loop does all of it. ScrollTrigger also keeps an empty keep-alive loop (`gsap/ScrollTrigger.js:61-62`, `_rafBugFix`) that does no work; the check identifies it and requires it to stay idle. Numbers and the loop origins: [MOTION-A11Y.md](../evidence/W1/MOTION-A11Y.md).

What Lenis must not break, and how each is kept:

| Concern | How | Checked |
| --- | --- | --- |
| Keyboard scrolling | the area is a focusable, labelled region; Lenis binds no keys, so arrows, Page Up/Down, Space, Home and End scroll it natively | Chromium, `/` and Storybook |
| Screen-reader scrolling | focus moves and `scrollIntoView` are native scrolls; Lenis follows the native scroll event and does not pull back | Chromium (focus and `scrollIntoView`, as AT drive them). VoiceOver and TalkBack themselves: NOT VERIFIED |
| Anchor links | `anchors: false`: the browser's own jump, which also moves the focus navigation start point to the target | Chromium |
| Nested scroll areas | `allowNestedScroll: true`: a scrollable child under the pointer scrolls itself | Chromium |
| Reduced motion | no Lenis instance at all; native scrolling | Chromium with `prefers-reduced-motion: reduce` |

## Reduced motion

| Recipe | Rest | Why |
| --- | --- | --- |
| shared element, bento, image reveal, swatch, material blend, bag travel, bag bump, drawer, disclosure | `finish` | the end state is the content; the change still happens, without travel |
| scroll hero | `pause` | the resting state of a scrubbed scene is its first frame, the page at the top |

Native: `useMotion(..., { reducedMotion: 'system' })` jumps the playhead to its destination and fires `onComplete` (`kinetrell/dist/runtime-*.d.mts:NativeMotionOptions`, `reducedMotionBehavior` default `finish`). Web: `GsapMotionProvider` calls `settleReducedMotion(timeline, reducedMotionBehavior)` (`kinetrell/dist/web/gsap.d.mts:settleReducedMotion`). The `pause` rest on web needed Kinetrell #30; before it, the provider always jumped to progress 1, which left the hero copy faded out.

## Kinetrell APIs cited

Paths are in the installed package, `node_modules/kinetrell/` at `6f56520`. Chunk file names carry a build hash; the entry `.d.mts` named in parentheses re-exports them.

| Symbol | Declared in |
| --- | --- |
| `defineMotion`, `compileMotion`, `evaluateMotion` | `dist/index-*.d.mts` (entry `dist/core/index.d.mts`) |
| `EaseName`, `MotionDefinition`, `CompiledMotion` | `dist/types-*.d.mts` (entry `dist/core/index.d.mts`) |
| `useMotion`, `NativeMotionHandle`, `NativeMotionOptions` (`reducedMotion`, `reducedMotionBehavior`, `onComplete`) | `dist/runtime-*.d.mts` (entry `dist/native/index.d.mts`) |
| `MotionView` | `dist/native/index.d.mts` |
| `GsapMotionProvider`, `GsapMotionProviderProps` (`reducedMotionBehavior`, `onTimeline`), `Motion`, `useBrowserReducedMotion` | `dist/web/react.d.mts` |
| `createGsapTimeline`, `attachScrollTrigger`, `settleReducedMotion`, `WebReducedMotionBehavior` | `dist/web/gsap.d.mts` |
| `createKinetrellLenis` | `dist/web/lenis.d.mts` |
| `connectGsapLenis` | `dist/web/gsap-lenis.d.mts` |

Lenis options used (`lenis/dist/lenis.d.ts:LenisOptions`, Lenis 1.3.29): `wrapper`, `content`, `autoRaf`, `anchors`, `allowNestedScroll`.

## Not covered here

- Native smoothness (60 fps) for every recipe: NOT VERIFIED. It is measured in the final device pass on one current iPhone and one mid-range Android foldable, per the W1 gate.
- `@acme/ui` still carries `@legendapp/motion` presets (`packages/ui/motion.tsx`, `press-scale.native.tsx`, `adaptive-panes/transitions.ts`) and some direct Reanimated in kit components (`LoadingSkeleton`, `Dialog`, charts, `BeamFrame`). They predate this grammar and sit in the design-system package, not app code, so law 6's lint does not reach them. Moving them onto Kinetrell is the next motion task.
