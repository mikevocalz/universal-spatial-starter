# Motion grammar

ATELIER moves through one API, [Kinetrell](https://github.com/mikevocalz/Kinetrell), pinned in `pnpm-workspace.yaml` to `189aab3` (0.1.0-alpha.2 plus [Kinetrell #30](https://github.com/mikevocalz/Kinetrell/pull/30) and [#31](https://github.com/mikevocalz/Kinetrell/pull/31)). This page is the contract for every animated thing in the app. [KINETRELL_MOTION.md](../KINETRELL_MOTION.md) covers the integration background; this page covers what ships.

[Documentation index](../README.md)

## Rules

1. **Kinetrell is the only motion API in app code** (master prompt §5, law 6). GSAP and Lenis are reached through `kinetrell/web/*`, Reanimated through `kinetrell/native`. Lint enforces it: `packages/config/eslint/boundaries.mjs` exports `FORBID_MOTION_OUTSIDE_KINETRELL` (applied to `packages/app` and `packages/ui`, `motion-recipes` included: nothing in either imports Reanimated, Legend Motion, GSAP or Lenis), `FORBID_WEB_RENDERING_FROM_NATIVE` (no `gsap`, `@gsap/react`, `lenis` or `framer-motion` in native or shared code) and `FORBID_KINETRELL_WEB_FROM_NATIVE` (no `kinetrell/web/*` in `*.native.*` files).
2. **Every motion is defined once**, with `defineMotion` and validated with `compileMotion`, in `packages/ui/motion-recipes/grammar.ts` (the recipes) or `kit-grammar.ts` (the `@acme/ui` kit's components). A component never builds a timeline of its own. Measured motions (shared element, bag travel) are factories in the same file: the shape is fixed there, the rectangles arrive at run time.
3. **No raw numbers in components.** Durations, eases, distances, scales, stagger and scrub come from `kineticMotion` in `packages/theme/tokens.ts` (recipes) and `kitMotion` in `packages/theme/kit-motion.ts` (the kit). `grammar.test.ts` and `kit-grammar.test.ts` fail if a track's duration is not a token (or, for a spring, its rest time).
4. **`reducedMotion: 'system'` everywhere.** Under the OS setting, decorative motion settles to its end state. The one exception is scroll-linked motion, which rests on its first frame (the page at the top); see [Reduced motion](#reduced-motion).
5. **System controls keep their platform animation.** Native tabs, the rail, sheets, the native drawer and native disclosures (`@expo/ui` `Collapsible`) are not animated by Kinetrell. The web drawer and web disclosure are Kinetrell's because the web has no platform control for them.
6. **Transform and opacity only**, with one named exception: the web disclosure opens `height` to `auto`, which GSAP measures. A panel is the only place that needs its content height, and there are a handful per page. Inside a WebGL or WebGPU canvas there is no DOM to transform, and the equivalent is one uniform: the configurator's cloth crossfade samples the old and the new cloth and mixes them by a single `blend` uniform (`packages/app/configurator/configurator-scene.ts`, TSL `mix`), which `useMaterialSwap().mix()` drives on the `materialBlendMotion` beat. No geometry, light or camera moves for it.
7. **No ease-in.** Things arrive on `enter`, move on `move`, leave or come to rest on `settle`.
8. **One orchestrated entrance per page.** An entrance is a motion that plays on load before the visitor scrolls or presses anything: a hero settle, a first-screen stagger. A page has at most one. Reveals that wait for scroll (bento, image reveal) and answers to a press (shared element, swatch, bag) are not entrances. `pageMotionLimits.orchestratedEntrances` in `grammar.ts`; `pageMotionProblems` checks a page's plan (`grammar.test.ts`), and `tooling/verify-motion-browser.mjs` counts the motion roots that play during load on every storefront route.
9. **No pinned scroll longer than 2.5 viewport heights per page.** The total of every ScrollTrigger `pin` on a page, measured as `.pin-spacer` height over the viewport height. `pageMotionLimits.pinnedScrollViewports`; checked the same two ways. `ScrollHero` scrubs without pinning, so today's total is 0.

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

Recipe eases are Kinetrell `EaseName`s. The kit's motion (below) also uses `cubicBezier`, `steps` and `spring` eases from Kinetrell #31; its numbers are in `kitMotion` (`packages/theme/kit-motion.ts`).

## Recipes

All in `packages/ui/motion-recipes/`, exported from `@acme/ui/motion-recipes` (both platforms) and `@acme/ui/motion-recipes/web` (web only). Stories are in `MotionRecipes.stories.tsx` (Storybook: Motion/Recipes) on the ATELIER starter photographs.

| Recipe | Definition (`grammar.ts`) | Native | Web | Story | Tests |
| --- | --- | --- | --- | --- | --- |
| Product card to product page | `sharedElementMotion(first, last)`, `sharedElementRest` | `SharedElement.native.tsx`: FLIP on the destination, measured with `measureInWindow`; the card records its rect when a touch on the picture ends | `SharedElement.web.tsx`: measured in a layout effect, before paint; the card records its rect on a click anywhere on its link (capture phase, before the router navigates) | `SharedElementCardToPage` | `grammar.test.ts` "shared element starts over the card…", `store.test.ts` "shared element: …" (4) |
| Staggered bento reveal | `bentoRevealMotion(count)` | `BentoReveal.native.tsx`: plays on mount | `BentoReveal.web.tsx`: plays the first time it is in view; focusing a module settles it. Built into `BentoGrid` (`packages/ui/bento/BentoGrid.tsx`), one reveal per layout tree, so every bento has it | `StaggeredBento` | "bento modules start one stagger apart…" |
| Image reveal | `imageRevealMotion` | `ImageReveal.native.tsx` | `ImageReveal.web.tsx`: the veil is not in server HTML, and a frame already on screen when the veil mounts rests at once, so the reveal never covers the first screen or the LCP image | `ImageReveal` | "image reveal ends with the veil gone…" |
| Storefront photograph frames | `mediaFrameMotion.editorial`, `.gallery`, `.card` | none: native shows the photograph at rest | `HomeMotion.web.tsx` (the home's editorial settle, its one entrance) and `storefront-media-kinetrell.web.ts` (`StorefrontMediaMotion`) play the compiled frames with `createGsapTimeline` | none | "media frames settle the photograph to rest…" |
| Swatch crossfade, 3D material hook | `swatchCrossfadeMotion`, `materialBlendMotion` | `SwatchCrossfade.native.tsx`, `useMaterialSwap` reads the native playhead | `SwatchCrossfade.web.tsx`, `useMaterialSwap` runs a GSAP timeline over a plain object | `SwatchCrossfade` | "swatch crossfade ends…", "material blend runs mix…", `swatch-layers.test.ts` (3) |
| Add to bag, travel to the count | `bagTravelMotion(from, to)`, `bagBumpMotion` | `BagTravel.native.tsx` | `BagTravel.web.tsx` | `AddToBagTravel` | "bag token travels centre to centre…", "bag bump…", `store.test.ts` "add to bag: …" (6) |
| Drawer open and close (web) | `drawerMotion` | platform drawer (W2) | `KineticDrawer.web.tsx`: modal dialog, focus trap, Escape, focus return | `Drawer` | "drawer opens to a full scrim…" |
| Expandable panels (web) | `disclosureMotion` | `@expo/ui` `Collapsible` (platform) | `Collapsible.web.tsx` through `presence.web.ts` | `ExpandablePanels` | "disclosure opens to its content height" |
| Scroll-driven home hero (web) | `scrollHeroMotion` | none: native scroll stays native | `ScrollHero.web.tsx` in `SmoothScrollArea`; on the labs Showcase, `/labs/showcase`, through `packages/app/screens/ShowcaseScroll.web.tsx` (the Showcase left `/` for the storefront home, [DECISIONS-platform.md](../evidence/REDESIGN/DECISIONS-platform.md) P1) | `ScrollDrivenHero` | "scroll hero rests on its first frame…" |

Each story is also driven in Chromium by `tooling/verify-motion-browser.mjs`, which checks that the recipe plays and lands (full motion) and lands without playing (reduced motion). Results: [docs/evidence/W1/MOTION-A11Y.md](../evidence/W1/MOTION-A11Y.md). With `--web`, the same script drives a production `next start` of the storefront: Lenis on every storefront route and on none of the excluded ones, Lenis switching off on client navigation into `/account`, one rAF loop on `/home`, the bento, shared element, swatch, add-to-bag and image-reveal moments on real pages, a touch phone with no Lenis, rules 6, 8 and 9 on every storefront route, and the reduced-motion rest of each moment. Run output: [motion-browser-run.txt](../evidence/REDESIGN/motion-browser-run.txt).

Where each recipe runs in the store, route by route: [ROUTES.md](../evidence/REDESIGN/ROUTES.md), "After the motion lane".

### Using them

```tsx
// Card list: wrap the picture. Inside a link it records itself on press;
// a custom press handler can still capture before navigating.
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

`useMaterialSwap(materialKey)` returns `{ from, to, mix() }`. A three.js, Viro or Skia renderer calls `mix()` in its own frame loop and blends `from` into `to` by it; with nothing to blend, `from` is null and `mix()` is 1. The web configurator does this: its key is the slot-texture signature, `ConfiguratorParams.blend` is `mix`, and the scene writes it to the blend uniform every frame. Under reduced motion `mix()` is 1 at once and the canvas draws one still frame with the new cloth. The Viro viewers (the product page's inline model and the native configurator) cannot take it yet; see `docs/evidence/REDESIGN/BLOCKERS-motion.md` M6.

## The kit

Every animated component in `@acme/ui` plays an entry in `packages/ui/motion-recipes/kit-grammar.ts`, a module of its own so a page that only plays recipes (the home hero) does not ship the kit's definitions. They came from Legend Motion presets and Reanimated CSS animations (W1d) with their timing unchanged; `kit-grammar.test.ts` pins each duration, curve and spring to `kitMotion` in `packages/theme/kit-motion.ts`.

### How a kit component runs a motion

| File | Runner | Use |
| --- | --- | --- |
| a universal `.tsx` | `motion-recipes/kinetic` | `useKineticMotion(definition, { delayMs, playing, reducedMotion })` and `useKineticTransition(transition, state, { onComplete })`, bound with `<KineticView motion target>` or `<KineticView transition>` |
| `kinetic.native.tsx` | `kinetrell/native` | `useMotion` and `MotionView`; `MotionTransitionView` for transitions |
| `kinetic.web.tsx` | `kinetrell/web/gsap` | `createGsapTimeline` over the view's DOM node once every target has mounted; `gsapTransitionTo` for transitions. Both run on GSAP's ticker, so a page with kit motion still has one animation loop |
| a `.native.tsx` with Skia | `kinetrell/native` | `useMotionValue` (beam lap, chart intro), `useMotionTransitionValue` (chart selection dot) |
| a `.web.tsx` | `kinetrell/web/gsap` | `gsapTransitionTo` (custom cursor), `createGsapTimeline` over a plain object (chart intro) |

A transition's first state is also written as the view's inline style, so server HTML already has the pane width, the switch thumb and the fill levels in place.

### Motions

In the Timing column, `kit` is `kitMotion`.

| Component | Grammar | Was | Timing |
| --- | --- | --- | --- |
| `FadeIn` | `fadeInMotion` (y 12 to 0) | Legend `timing` 280 ms `easeOut` | `kit.duration.rise`, `kitEase.easeOut` (`cubic-bezier(0, 0, 0.58, 1)`, equal to RN `Easing.out(Easing.ease)`) |
| `ScaleIn` | `scaleInMotion` (scale 0.94 to 1) | Legend `spring` damping 18, stiffness 260 | `kit.spring.pop` |
| `SlideUp` | `slideUpMotion` (y 24 to 0) | Legend `spring` damping 20, stiffness 300 | `kit.spring.dock` |
| reduced siblings | `reducedEnterMotion`, `reducedStepMotion` | Legend fades | `motionTokens['motion-enter' \| 'motion-step'].reduced` |
| `PressScale` (native) | `pressTransition`, `pressState` | Legend `whileTap` spring 22 / 500 | `kit.spring.press` |
| `CollapsiblePane` | `paneWidthTransition` | Legend width tween (web), Reanimated `withTiming` (native fork, now deleted) | 220 ms, `kitEase.inertialInOut` (RN `Easing.inOut(Easing.ease)`) |
| `PaneToggle`, `SidebarSection` | `disclosureRotateTransition` | Legend rotate tween | 180 ms, `kitEase.inertialInOut` |
| inspector drawer | `inspectorTransition` | Legend spring 32 / 140 / mass 1.1 | `kit.spring.inspector` |
| pane header (native) | `stickyHeaderMotion` + `useScrollRetract` | Reanimated scroll handler + `withTiming(180)` | scrubbed linear; settle 180 ms `quad.inOut` (Reanimated's default curve) |
| `NeonSwitch` | `switchThumbTransition` | Reanimated CSS transition 180 ms ease-out | `kit.duration.toggle`, `kitEase.easeOut` |
| progress fills | `arrowFill`, `cityFill`, `rainFill`, `tankFill` transitions | Reanimated CSS transitions | 200, 360, 280, 420 ms, ease-out |
| loaders | `arcLapMotion`, `cityBuildMotion`, `rainWindowsMotion`, `sloshMotion`, `spinMotion`, `arrowMarchMotion`, `blockPulseMotion` | Reanimated CSS keyframes | as before; `rainWindowsMotion` keeps `steps(floors, jump-start)` |
| `Badge`, `Timeline` lights | `dotPulseMotion`, `dotFlickerMotion`, `beaconPulseMotion`, `beaconPingMotion` | Reanimated CSS keyframes | 1100, 2200, 1100, 1400 ms |
| `Timeline` stops | `stopEnterMotion`, `stopEnterDelay` | Reanimated CSS keyframes, once | 360 ms, 90 ms apart |
| `LoadingSkeleton` | `skeletonWindowMotion`, `skeletonSweepMotion` | Reanimated CSS keyframes | 2400 and 1600 ms, ease-in-out |
| `AccentFrame` | `frameArmTransition(ms)`, `framePulseMotion`, `frameFlickerMotion` | Reanimated CSS transition and keyframes | the `transitionDuration` prop; 1200 and 1800 ms |
| `Dialog` border beam | `marqueeMotion`, `marqueeDelay` | Reanimated CSS keyframes | the `beamSpeed` prop |
| `BeamFrame` | `beamRotorMotion` (web), `beamLapMotion` (native, radians for Skia) | Reanimated CSS keyframes (web), `withRepeat(withTiming)` (native) | the `duration` props, linear |
| `NeonGlowText` | `glowMotion` (`yoyo`) | Reanimated CSS keyframes, alternate | 1600 ms |
| `GlitchText` | `glitchMotion` | Reanimated CSS keyframes, `steps(1)`, play state | `kit.duration.glitch*`; `playing` pauses and resumes |
| `BlurText` (native) | `focusInMotion` | Reanimated CSS keyframes | 600 ms ease-out |
| reticle cursor | `spinMotion`, `counterSpinMotion` | Reanimated CSS keyframes | the speed props |
| custom cursor (web) | `cursorScaleTransition` | Reanimated `withSpring` 18 / 420 | `kit.spring.cursor`; the pointer position is written with no tween |
| chart intros | `barIntroMotion`, `donutIntroMotion`, `lineIntroMotion` | Reanimated `withTiming` (native), a `requestAnimationFrame` loop (web) | 700, 800, 900 ms, `cubic.out` |
| chart selection dot (native) | `selectionDotTransition` | Reanimated `withSpring` 50 / 900 | `kit.spring.selectionDot` |

`tooling/verify-motion-browser.mjs` drives the kit too: the entrance presets start offset and come to rest, a badge status light breathes on GSAP's ticker with no other loop running, the switch thumb slides and stops, and under reduced motion the presets are at rest at once. Run output: [kit-motion-browser-run.txt](../evidence/W1/kit-motion-browser-run.txt) (38 of 38 PASS).

Two behaviours changed on purpose, both to follow rule 4: the kit motions take `reducedMotion: 'system'`, so the reticle, the beam frame and the full-motion presets rest at their end under the OS setting (they used to keep moving unless the caller passed a flag), and the presets' authored reduced siblings take `'never'`, since they are the reduced-motion version.

Left as they are: Tailwind `transition-*` classes on hover and press (CSS, not a motion API), `BlurText.web`'s CSS filter transition, the game clock in `packages/app/screens/GameScreen.tsx` (a simulation tick on `requestAnimationFrame`, not an animation), and the render loops of the three.js, Skia WASM and GPU canvases (law 6: they animate their own scenes).

## Platform runners

| Entry | Where | What the recipes use |
| --- | --- | --- |
| `kinetrell/core` | everywhere, server-safe | `defineMotion`, `compileMotion`, `evaluateMotion`, `EaseName` |
| `kinetrell/native` | `*.native.tsx` | `useMotion` with `{ autoplay, delayMs, reducedMotion: 'system', onComplete }`, `MotionView` (wrapped as `KineticView` for Uniwind classes), the handle's `restart`, `pause`, `resume`, `playheadMs`, `compiled`; `MotionTransitionView`, `useMotionValue`, `useMotionTransitionValue`, `useScrollRetract`, `createMotionComponent`, `useSystemReducedMotion` |
| `kinetrell/web/react` | `*.web.tsx`, `'use client'` | `GsapMotionProvider` with `reducedMotion="system"`, `reducedMotionBehavior`, `onTimeline`; `Motion.div`; `useBrowserReducedMotion` |
| `kinetrell/web/gsap` | `*.web.tsx` | `createGsapTimeline` (material blend and chart intros over a plain object, the kit's motions on DOM nodes), `gsapTransitionTo` (kit transitions, cursor), `settleReducedMotion`, `attachScrollTrigger` (hero) |
| `kinetrell/web/lenis` | `SmoothScroll.web.tsx` | `createKinetrellLenis` with `autoRaf: false` |
| `kinetrell/web/gsap-lenis` | `SmoothScroll.web.tsx` | `connectGsapLenis` |

Since Kinetrell #31 the native playhead advances linearly. Before, `useMotion` moved it with `withTiming`'s default `Easing.inOut(Easing.quad)`, which bent the timing of every native recipe on top of its own eases; native and web now play the same curve.

## Lenis and the single ticker

`SmoothScrollArea` (`packages/ui/motion-recipes/SmoothScroll.web.tsx`, a `'use client'` component) creates Lenis with `createKinetrellLenis({ …, autoRaf: false, anchors: false, allowNestedScroll: true })` and never calls the returned `start()`, so Lenis has no loop of its own. `connectGsapLenis(lenis, { clock: 'kinetrell', refreshOnConnect: false })` adds `lenis.raf` to `gsap.ticker` and calls `ScrollTrigger.update` on Lenis's scroll event. GSAP's ticker is then the one loop that moves Lenis, tweens and scrubs.

It has two scrollers:

| `scroller` | Wrapper | Who mounts it | Input it smooths |
| --- | --- | --- | --- |
| `'document'` | `window`, content `<html>` | the web shell, once (`packages/app/screens/shell/WebShell.tsx`), loaded after hydration, `enabled` for the storefront set only | wheel, on a pointer that is fine and can hover (`(hover: hover) and (pointer: fine)`); touch keeps the platform's scroll physics (`syncTouch: false`, `virtualScroll` accepts wheel events only) |
| `'element'` (default) | the area's own `div`, a labelled focusable region | stories and isolated canvases | wheel and trackpad inside the area |

The storefront shell lets the browser document scroll (`docs/design/ATELIER-WEBSITE.md`, "UI and scroll contract"), so the shell uses `'document'`; `ScrollHero` reads `SmoothScrollerContext`, which is null there, and ScrollTrigger scrolls with the window.

In document mode Lenis also stands aside for modals and keys. Dialog and `KineticDrawer` lock the page by setting `overflow: hidden` on `<html>`; a `MutationObserver` on that style tears Lenis down until the lock lifts, so Lenis never writes overflow rules onto the document. Arrow keys, Page Up/Down, Home, End, Space and Tab cancel any wheel momentum still running (`lenis.scrollTo(scrollY, { immediate: true, force: true })`), so the key's own jump wins; so do `hashchange` and `popstate`.

**Which routes.** `packages/app/navigation/smooth-scroll-routes.ts` keys the set by path pattern, so it holds when a screen behind a path changes (`/` becoming the store home, `/collections/[slug]` getting a route file): `/`, `/home`, `/shop`, `/products/[slug]`, `/products/[slug]/configure`, `/collections/[slug]`, `/showroom`, `/showroom/[slug]`, `/spaces`, `/spaces/[id]`, `/search`, `/wishlist`, `/bag`. Everything else keeps native scroll. The named exclusions, with their reasons in the same file: `/checkout` and `/returns` (forms and payment: a field, an error or the card iframe must land where the browser puts it), `/account` (forms; password managers scroll the page themselves), `/inbox` (a thread scroller pinned to its newest message), `/consultations` (video calls, a full-screen tool), `/labs` (developer previews), `/orders` and `/track` (account records). `smooth-scroll-routes.test.ts` holds the set.

The proof is a browser run, not a unit test: `tooling/verify-motion-browser.mjs` instruments `requestAnimationFrame` before any page script, tags each callback with the loop it belongs to, and records which loop is running when Lenis writes the scroll position and when GSAP writes a transform. On the Showcase (`/labs/showcase`, which was `/` until the storefront took the root) and on the Storybook hero, one loop does all of it. ScrollTrigger also keeps an empty keep-alive loop (`gsap/ScrollTrigger.js:61-62`, `_rafBugFix`) that does no work; the check identifies it and requires it to stay idle. Numbers and the loop origins: [MOTION-A11Y.md](../evidence/W1/MOTION-A11Y.md).

What Lenis must not break, and how each is kept:

| Concern | How | Checked |
| --- | --- | --- |
| Keyboard scrolling | the area is a focusable, labelled region; Lenis binds no keys, so arrows, Page Up/Down, Space, Home and End scroll it natively | Chromium, `/labs/showcase` and Storybook |
| Screen-reader scrolling | focus moves and `scrollIntoView` are native scrolls; Lenis follows the native scroll event and does not pull back | Chromium (focus and `scrollIntoView`, as AT drive them). VoiceOver and TalkBack themselves: NOT VERIFIED |
| Anchor links | `anchors: false`: the browser's own jump, which also moves the focus navigation start point to the target | Chromium |
| Nested scroll areas | `allowNestedScroll: true`: a scrollable child under the pointer scrolls itself | Chromium |
| Reduced motion | no Lenis instance at all; native scrolling | Chromium with `prefers-reduced-motion: reduce` |
| Touch | document mode smooths wheel input only; a coarse pointer gets no Lenis | Chromium, emulated phone with touch |
| Modals | document mode tears Lenis down while `<html>` has `overflow: hidden` or `clip` | code (`SmoothScroll.web.tsx`); the shell drawer's lock is the trigger |

## Reduced motion

| Recipe | Rest | Why |
| --- | --- | --- |
| shared element, bento, image reveal, swatch, material blend, bag travel, bag bump, drawer, disclosure | `finish` | the end state is the content; the change still happens, without travel |
| scroll hero | `pause` | the resting state of a scrubbed scene is its first frame, the page at the top |

Native: `useMotion(..., { reducedMotion: 'system' })` jumps the playhead to its destination and fires `onComplete` (`kinetrell/dist/runtime-*.d.mts:NativeMotionOptions`, `reducedMotionBehavior` default `finish`). Web: `GsapMotionProvider` calls `settleReducedMotion(timeline, reducedMotionBehavior)` (`kinetrell/dist/web/gsap.d.mts:settleReducedMotion`). The `pause` rest on web needed Kinetrell #30; before it, the provider always jumped to progress 1, which left the hero copy faded out.

## Kinetrell APIs cited

Paths are in the installed package, `node_modules/kinetrell/` at `189aab3`. Chunk file names carry a build hash; the entry `.d.mts` named in parentheses re-exports them.

| Symbol | Declared in |
| --- | --- |
| `defineMotion`, `compileMotion`, `evaluateMotion` | `dist/index-*.d.mts` (entry `dist/core/index.d.mts`) |
| `cubicBezier`, `steps`, `spring`, `springDurationMs`, `applyEase`, `solveCubicBezier`, `keyframesToTracks`, `defineTransition`, `compileTransition` | `dist/index-*.d.mts` (entry `dist/core/index.d.mts`) |
| `MotionEase`, `TransitionDefinition`, `MotionDefinition.repeat`, `MotionDefinition.yoyo` | `dist/types-*.d.mts` (entry `dist/core/index.d.mts`) |
| `MotionTransitionView`, `useMotionTransition`, `useMotionTransitionValue`, `useMotionValue`, `useScrollRetract`, `createMotionComponent`, `useSystemReducedMotion`, `SharedValue` | `dist/native/index.d.mts` |
| `gsapTransitionTo`, `GsapTimelineOptions.delayMs` | `dist/web/gsap.d.mts` |
| `EaseName`, `MotionDefinition`, `CompiledMotion` | `dist/types-*.d.mts` (entry `dist/core/index.d.mts`) |
| `useMotion`, `NativeMotionHandle`, `NativeMotionOptions` (`reducedMotion`, `reducedMotionBehavior`, `onComplete`) | `dist/runtime-*.d.mts` (entry `dist/native/index.d.mts`) |
| `MotionView` | `dist/native/index.d.mts` |
| `GsapMotionProvider`, `GsapMotionProviderProps` (`reducedMotionBehavior`, `onTimeline`), `Motion`, `useBrowserReducedMotion` | `dist/web/react.d.mts` |
| `createGsapTimeline`, `attachScrollTrigger`, `settleReducedMotion`, `WebReducedMotionBehavior` | `dist/web/gsap.d.mts` |
| `createKinetrellLenis`, `OwnedLenis`, `KinetrellLenisOptions` | `dist/web/lenis.d.mts` |
| `connectGsapLenis`, `GsapLenisBridgeOptions` (`clock`, `refreshOnConnect`) | `dist/web/gsap-lenis.d.mts` |

Lenis options used (`lenis/dist/lenis.d.ts:LenisOptions`, Lenis 1.3.29): `wrapper`, `content`, `autoRaf`, `anchors`, `allowNestedScroll`; in document mode also `syncTouch`, `virtualScroll` and `stopInertiaOnNavigate`. The handle's `isScrolling` and `scrollTo(…, { immediate, force })` cancel momentum.

## Not covered here

- Native smoothness (60 fps) for every recipe: NOT VERIFIED. It is measured in the final device pass on one current iPhone and one mid-range Android foldable, per the W1 gate.
- Kit motion on a device (PressScale's spring, the pane width on the UI thread, the header retract, the Skia beam and chart values): NOT VERIFIED. Typecheck, unit tests and both Expo exports cover the native code; feel is checked in the final device pass.
