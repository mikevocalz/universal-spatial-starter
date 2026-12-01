# Storefront routes: motion, bento and data on `fb159f2`

Auditor lane, 2026-11-30, §4 proof 5 baseline. Every route file is under `apps/web/app/(shell)/`, inside the one shell layout (`(shell)/layout.tsx`, `WebShell`). The shell's `<Main id="main">` is a plain flex child; each screen brings its own React Native Web `ScrollView` (for example `ShopScreen.tsx`, `ScrollView className="flex-1 …"`), so pages scroll natively.

"Recipes" means exports of `@acme/ui/motion-recipes` or `@acme/ui/motion-recipes/web` that the route's screen imports. `KineticDrawer` is mounted once by `WebShell.tsx:42-43, :309` for every route in the shell, so it is left out of the per-route column. `BentoGrid` (`@acme/ui/bento`) is listed under bento.

Runtime column: checked on the production build at `http://localhost:3100` (see `AUDIT.md`). "Lenis" means the `.lenis` class on the scroll area after load.

| Route | Exists? | Smooth scroll (Lenis) | Recipe exports used | Bento | How data loads |
| --- | --- | --- | --- | --- | --- |
| `/` | Yes, but it is the starter showcase (`ShowcaseScreen`), not the store | Yes: `SmoothScrollArea` through `ShowcaseScroll.web.tsx` | `SmoothScrollArea`, `ScrollHero` | None | Server: `SHOWCASE_DEMOS` in the RSC payload under `'use cache'` + `cacheLife('max')` (`(shell)/page.tsx`) |
| `/shop` (store home today) | Yes, 200 | No (`"lenis": false` at 320, 390, 1440) | None | B1, from the Payload `bento` block, drawn by `BentoGrid` (`content/PageSections.tsx:66-70`), no `BentoReveal` | Client: prerendered skeleton; `ShopScreen` fetches page `home` over REST after mount (`fetchPage`, W5 D4). Server HTML has no hero |
| `/products/[slug]` | Yes, 200; 50 handles prerendered from `SEED_PRODUCTS` | No | None | None (`PRODUCT_BLOCKS` excludes Bento, `blocks/index.ts:163`) | Server: `cachedProduct` reads Medusa (with Payload content via the `payload_product` link) under `'use cache'` + `cacheTag('product:<handle>', 'products')`; price is in the HTML. The browser reads again for stock |
| `/products/[slug]/configure` | Yes | No | None | None | Client: `ConfiguratorScreen` reads the product and model in the browser (page comment); Studio+ via `MembershipProvider` in `configure/layout.tsx` |
| `/collections/[slug]` | No. No route file; registry `status: 'planned'` (`registry.ts:124`); `GET /collections/soft-forms` is 404 | n/a | n/a | B2 planned, not built | n/a |
| `/showroom` | Yes, 200 | No | None | None | Client: `useLoad(undefined, () => fetchShowroom(contentOrigin()))` (`ShowroomScreen.tsx:21`) |
| `/showroom/[slug]` | Yes; only `index` prerendered | No | None | None | Client: `fetchShowroomRoom` (`ShowroomRoomScreen.tsx:29`) |
| `/spaces` | Yes | No | None | None | Client: session read (`auth().useSession()`, `SpacesScreen.tsx`), Studio+ via `spaces/layout.tsx` |
| `/spaces/[id]` | Yes; one shell for `new` | No | None | None | Client: `RoomRoute` reads `?w=&d=&h=`; `RoomEditorScreen` loads the room as the signed-in person |
| `/search` | Yes, 200, but empty state only (`SearchScreen.tsx` returns `RootEmptyState`) | No | None | None | None: static empty state |
| `/wishlist` | Yes | No | None | None | Client: session, Payload wishlist ids, Medusa `products.byIds` (`WishlistScreen.tsx`) |
| `/bag` | Yes | No | None | None | Client: Medusa cart through the `useBag` Zustand store (`BagScreen.tsx`) |
| `/checkout`, `/checkout/confirm-order` | Yes | No (native scroll is the §3.1 target too) | None | None | Client: `useBag`, `useCheckout` stores (`CheckoutScreen.tsx`) |
| `/orders`, `/track`, `/returns` | Yes | No | None | None | Client (not opened in this pass beyond the route file) |
| `/account` and `/account/*` (sign-in, sign-up, verify-email, forgot/reset password, privacy, membership, membership/plans) | Yes | No (native scroll is the §3.1 target) | None | None | Client: session in `Suspense` (`account/page.tsx`); `MembershipProvider` in `account/layout.tsx` |
| `/inbox`, `/inbox/[id]` | Yes; `[id]` prerenders `0` only | No (native scroll is the §3.1 target) | None | None | Client: `listConversations`, thread read with the session (`InboxScreen.tsx`, `ConversationScreen`) |
| `/studio-plus` | No route. Membership lives at `/account/membership/plans` | n/a | n/a | B7 undefined | n/a |

Summary: of the eleven routes §3.1 wants inside `SmoothScrollArea`, none has it; `/` has it only because it is the showcase. No storefront route imports any recipe besides the shell's drawer. The one bento on a store route is B1 on `/shop`. Only `/products/[slug]` (and the showcase) put their content in the server HTML.

## After the motion lane (`redesign/motion-web`)

The shell now mounts one `SmoothScrollArea scroller="document"` (`WebShell.tsx`, loaded after hydration) and turns it on by path pattern (`packages/app/navigation/smooth-scroll-routes.ts`). `BagTravelLayer` and `BagCountAnchor` (around the header's bag glyph and count) are mounted once in the shell, so they apply to every route and are left out of the per-route column, like `KineticDrawer`. `BentoReveal` is inside `BentoGrid`, so every bento has it. "Lenis" in the table means `html.lenis` after load on the production build at `http://localhost:3220`, desktop pointer, full motion (`tooling/verify-motion-browser.mjs`, run output `docs/evidence/REDESIGN/motion-browser-run.txt`). On a touch screen and under reduced motion no route has Lenis.

| Route | Smooth scroll | Recipe exports used | Bento | Note |
| --- | --- | --- | --- | --- |
| `/` | Yes (pattern listed) | today a redirect to `/home`; after the platform lane moves the store home here, the same as `/home` | as `/home` | Keyed by path, so the setting holds through the move |
| `/home` (store home today) | Yes | `BentoReveal`/`BentoRevealItem` (through `BentoGrid`), `SharedElementSource` (product cards), `ImageReveal` (Payload `media` sections, when published) | B1 from Payload, revealed | The editorial photograph's settle (`HomeEditorialMotion`) is the page's one entrance; the material filter plays `compiledSwatchCrossfade` (`HomeMaterialMotion`). Both are defined in feature code (BLOCKERS-motion M4) |
| `/shop` | Yes | `SharedElementSource` (catalog cards) | None | A grid; the register forbids a bento on one |
| `/products/[slug]` | Yes | `SharedElementTarget` (lead photograph), `SwatchCrossfade` (material on the packshot), `AddToBagOrigin` + `motionRecipes.launchToBag`; product blocks through `SectionList` (`ImageReveal` on media blocks, `SharedElementSource` on related-product rails) | None (`PRODUCT_BLOCKS` excludes Bento) | One packshot per piece, so the cloth changes in the layer on the packshot (BLOCKERS-motion M2) |
| `/products/[slug]/configure` | Yes | None | None | 3D configurator; `useMaterialSwap` needs a blend input the renderer does not have (BLOCKERS-motion M1) |
| `/collections/[slug]` | Yes (pattern listed) | Whatever its screen renders through `PageSections`/`BentoGrid` gets the reveal | B2 when built | No route file on this branch; the platform lane adds it |
| `/showroom` | Yes | None | None | Room cards link to rooms, not products; they keep their hover frame (`StorefrontMediaMotion`) |
| `/showroom/[slug]` | Yes | `ImageReveal` (tour-stop photographs with a photo of their own, and the "In this room" piece photographs) | None | The room's cover keeps its in-view settle, the page's one entrance; it is the LCP image, so it gets no veil |
| `/spaces` | Yes (Studio+ gate first) | None | None | Studio+ tools |
| `/spaces/[id]` | Yes | None | None | Room editor canvas (BLOCKERS-motion M5) |
| `/search` | Yes | None | None | Empty state only |
| `/wishlist` | Yes | `SharedElementSource` (saved product cards) | None | |
| `/bag` | Yes | None (the header's `BagCountAnchor` is on every route) | None | A list; no bento on the bag |
| `/checkout`, `/checkout/*`, `/returns` | No: forms and payment, a field or error must land where the browser puts it | None | None | |
| `/account`, `/account/*` | No: forms; password managers scroll the page themselves | None | None | |
| `/inbox`, `/inbox/[id]` | No: the thread scroller pins to its newest message | None | None | |
| `/consultations/*` | No: video calls are a full-screen tool | None | None | |
| `/orders`, `/track` | No: account records | None | None | |
| `/labs/*` | No: developer previews behind the labs flag | None | None | |

### `gsap` and `lenis` imports after the motion lane

Command, from the clone root: `git grep -nE "from ['\"](gsap|lenis|@gsap/react)(/[^'\"]*)?['\"]|import\(['\"](gsap|lenis)(/[^'\"]*)?['\"]\)" -- ':!pnpm-lock.yaml' ':!docs'`. Result: no matches. The only importers of the engines are inside the installed Kinetrell package; app and kit code reach them through `kinetrell/web/*` from `packages/ui/motion-recipes`, plus the pre-existing `kinetrell/web/*` users listed below (`HomeMotion.web.tsx`, `storefront-media-kinetrell.web.ts`, `charts/use-intro.web.ts`, `cursors/follower.web.tsx`, `ShowcaseReveal.web.tsx`, `ConfirmationReveal.web.tsx`). `packages/app/screens/shell/WebsiteSmoothScroll.tsx`, which called `kinetrell/web/lenis` from app code, is deleted; the shell's Lenis now lives in `SmoothScroll.web.tsx`. Full output: `docs/evidence/REDESIGN/motion-imports-grep.txt`.

## Every `gsap` and `lenis` reference outside `docs/`

Command: `git grep -nE "gsap|lenis" -- ':!pnpm-lock.yaml' ':!docs'`, then `git grep -nE "['\"](gsap|lenis)(/[^'\"]*)?['\"]"` for module specifiers.

**Imports of `gsap` or `lenis` themselves: none in the repo source.** They are imported only inside the installed Kinetrell package (`dist/web/gsap.mjs`, `dist/web/lenis.mjs`, `dist/web/gsap-lenis.mjs`).

Other references:

| File | What it is |
| --- | --- |
| `apps/web/package.json:28, :34, :35` | `@gsap/react`, `gsap`, `lenis` dependencies (catalog: gsap 3.15.1, lenis 1.3.29, `pnpm-workspace.yaml:273-278`) |
| `apps/web/app/globals.css:6` | `@import 'lenis/dist/lenis.css'` (stylesheet, not a module import) |
| `apps/web/eslint.config.mjs:39`, `apps/mobile/eslint.config.js:46-47`, `packages/config/eslint/boundaries.mjs:13, :33` | Lint bans on direct `gsap`, `@gsap/react`, `lenis` imports |
| `packages/theme/tokens.ts:484-486` | GSAP ease names as token strings (`'power2.out'` and so on) |
| `tooling/verify-motion-browser.mjs` | Browser probe that counts Lenis and GSAP writes and checks the `.lenis` class |

Imports through Kinetrell:

| Kinetrell entry | Importers |
| --- | --- |
| `kinetrell/web/lenis`, `kinetrell/web/gsap-lenis` | `packages/ui/motion-recipes/SmoothScroll.web.tsx` (dynamic `import()` after hydration) |
| `kinetrell/web/gsap` | `ScrollHero.web.tsx` (`attachScrollTrigger`), `SwatchCrossfade.web.tsx` and `kinetic.web.tsx` (`createGsapTimeline`, `gsapTransitionTo`, `settleReducedMotion`), `packages/ui/charts/use-intro.web.ts`, `packages/ui/cursors/follower.web.tsx` |
| `kinetrell/web/react` | `BagTravel.web.tsx`, `BentoReveal.web.tsx`, `ImageReveal.web.tsx`, `KineticDrawer.web.tsx`, `ScrollHero.web.tsx`, `SharedElement.web.tsx`, `SmoothScroll.web.tsx`, `SwatchCrossfade.web.tsx`, `kinetic.web.tsx` |
| `kinetrell/core` | `BagTravel.web.tsx`, `BentoReveal.web.tsx`, `SharedElement.web.tsx`, `SharedElement.native.tsx`, `SwatchCrossfade.native.tsx`, `kinetic.web.tsx`, `kinetic.native.tsx` |
| `kinetrell/native` | `BagTravel.native.tsx`, `BentoReveal.native.tsx`, `ImageReveal.native.tsx`, `SharedElement.native.tsx`, `SwatchCrossfade.native.tsx`, `kinetic.native.tsx`, `native-parts.native.tsx` |

All `motion-recipes` paths above are under `packages/ui/motion-recipes/`.

## Kinetrell

**Pin.** `pnpm-workspace.yaml:271`, catalog: `kinetrell: github:mikevocalz/Kinetrell#189aab30399fe896875e342921df86da18685837`. `:73` allows its build script (`"kinetrell@https://codeload.github.com/mikevocalz/Kinetrell/tar.gz/189aab30…": true`; the comment at `:71` says its `prepare` runs tsdown). Consumers: `packages/ui/package.json:61` and `packages/app/package.json:136` (`"kinetrell": "catalog:"`).

**Installed.** `node_modules/.pnpm/kinetrell@https+++codeload.github.com+mikevocalz+Kinetrell+tar.gz+189aab30399fe896875e3_83e3a787cf21c400af84987240700138/node_modules/kinetrell`, `package.json` version `0.1.0-alpha.2`, built `dist/` only. Peers: `gsap >=3.15.0 <4`, `@gsap/react >=2.1.2 <3`, `lenis >=1.3.26 <2`, `react-native-reanimated >=4.7.0 <5` (catalog 4.7.1), `react-native-worklets >=0.13.0 <0.14`, `react-native-gesture-handler >=3.2.1 <4`, `react >=19`, `react-native >=0.86.0-0 <0.89.0-0`.

**Runtime exports, from each entry's `dist/*.mjs` `export { … }` line:**

| Entry (`package.json` `exports`) | File | Exported values |
| --- | --- | --- |
| `kinetrell`, `kinetrell/core` | `dist/index.mjs`, `dist/core/index.mjs` | `compileMotion`, `compileTransition`, `defineMotion`, `defineTransition`, `evaluateMotion`, `keyframesToTracks`, `TimelineClock`, `cyclePlayhead`, `applyEase`, `normalizeEase`, `cubicBezier`, `solveCubicBezier`, `spring`, `springDurationMs`, `springPosition`, `SPRING_REST_DISPLACEMENT`, `steps`, `interpolateColorValue`, `createDiagnostic`, `throwDiagnostic`, `KinetrellDiagnosticError`, `KINETRELL_DIAGNOSTIC_CODES` |
| `kinetrell/web/lenis` | `dist/web/lenis.mjs` | `createKinetrellLenis(options?) => OwnedLenis`, `observeLenis`, `useKinetrellLenis`, `ReactLenis` |
| `kinetrell/web/gsap-lenis` | `dist/web/gsap-lenis.mjs` | `connectGsapLenis(lenis, options?) => () => void` (option type `GsapLenisClockOwnership = 'kinetrell' \| 'external'`) |
| `kinetrell/web/gsap` | `dist/web/gsap.mjs` | `createGsapTimeline`, `gsapTransitionTo`, `attachScrollTrigger`, `ensureScrollTrigger`, `settleReducedMotion`, `toGsapEase`, `useGsapMotion` |
| `kinetrell/web/react` | `dist/web/react.mjs` | `GsapMotionProvider`, `Motion`, `useBrowserReducedMotion` |
| `kinetrell/native` | `dist/native/index.mjs` | Reanimated runner: `useMotion`, `useMotionStyle`, `useMotionValue`, `MotionView`, `MotionText`, `MotionImage`, `Motion`, `createMotionComponent`, `MotionTransitionView`, `useMotionTransition`, `useMotionTransitionValue`, `buildNativeTween`, `buildTransitionAnimation`, `createNativeTargetPlan`, `toReanimatedEasing`, `reducedMotionDestination`, `useSystemReducedMotion`. Scroll: `useKinetrellScroll`, `useSectionProgress`, `useScrollScrub`, `useScrollScene`, `useScrollRetract`, `useParallax`, `useParallaxStyle`, `useNativeScrollController`, `useNativeSnapController`, plus helpers `clamp01`, `normalizeRange`, `sectionViewportProgress`, `parallaxFromProgress`, `nearestSnapPoint`, `directionalSnapPoint`, `sceneIsActive`, `logicalScrollOffset`, `retractProgress`, `retractSettleTarget`, `gradientToBackgroundImage`. Baselines: `REANIMATED_BASELINE` (`'4.7.1'`), `WORKLETS_BASELINE` (`'0.13.x'`), `EXPO_BASELINE` (`'58.0.23'`), `REACT_NATIVE_BASELINE` (`'0.88.1'`), `reanimated47Capabilities` |
| `kinetrell/native/gesture` | `dist/native/gesture.mjs` | `useMotionPanGesture`, `progressFromPanTranslation`, `gestureSettleTarget`, `clampGestureProgress` |
| `kinetrell/compat/gsap` | `dist/compat/gsap.mjs` | `recordGsap` |
| `kinetrell/core/diagnostics` | `dist/core/diagnostics.mjs` | `createDiagnostic`, `throwDiagnostic`, `KinetrellDiagnosticError`, `KINETRELL_DIAGNOSTIC_CODES` |
| `kinetrell/dev/inspector` | `dist/dev/inspector.mjs` | `createMotionInspector`, `findMotionConflicts` |

No export is named "runner": the native runner is `useMotion` (declared in `dist/runtime-BmQZRPqf.d.mts`, re-exported by `kinetrell/native`) with the `Motion*` components on top, all built on Reanimated. Nothing in Kinetrell creates the Lenis instance and joins it to GSAP in one call; `SmoothScroll.web.tsx` does that by calling `createKinetrellLenis({ wrapper, content, autoRaf: false, anchors: false, allowNestedScroll: true })` and then `connectGsapLenis(owned.lenis)`.
