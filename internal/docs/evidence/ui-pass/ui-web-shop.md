# ui-web-shop (W3, storefront web: D1, D2, E11): handoff

Branch `feat/ui-pass-w3-shop`, cut from `main` at `355d7fc` (#120) and rebased on `5314d75` (#121, purchase lane).

## Brief

The W3 shop lane from the orchestrator (COMMON-BRIEF, W3-BRIEF, `.claude/agents/ui-web-shop.md`), routes `/`, `/home`, `/shop`, `/search`, `/products/[slug]`, `/products/[slug]/configure`, `/showroom`, `/showroom/[slug]`, `/wishlist`, `/immersive`, `/labs/directions/*`, the 404 and the error state, plus the shell (masthead, drawer, footer, skip link, back to top). Items handed over by name:

1. `apps/web/app/Document.tsx:17`: replace the raw `script` with `dangerouslySetInnerHTML` without a theme flash, proven with a capture.
2. A real 404 (it redirected to `/`) and error state on the kit EmptyState with the motif, strings from Payload.
3. Radius strict findings in this lane's files (orbit rings, glow discs, `SwatchButton`).
4. Non-link `text-accent` at `HomeScreen:61`, `ProductScreen:125`, `ShowroomRoomScreen:92`.
5. Bento photos rounding where they meet the caption.
6. Lightbox photo with square edges: pass catalog dimensions so the photo rounds; capture it.
7. Motif: empty search results and empty wishlist on EmptyState with art; Home divider on the kit Divider.
8. 3D chrome on SceneFrame and kit controls; three.js skills first; no renderer changes.
9. Shop and Search bundles at or under 251,134 / 251,151 bytes gzip, numbers recorded.

## Sources read (file + symbol)

- Spec `~/Downloads/ATELIER_UI_CONSISTENCY_PROMPT.md` (F1-F8, decisions 1-9, GATES, CHECKLIST columns); `docs/evidence/ui-pass/{ui-w0,ui-kit-surfaces}.md`; `docs/design/ui-pass/MOTIF.md`; `docs/design/ATELIER-WEB-AUDIT.md` (how 251,134 was measured).
- Next 16.4.6 installed source: `next/dist/client/script.js` `Script` (inline `beforeInteractive` is pushed to `self.__next_s`), `next/dist/client/app-bootstrap.js` `loadScriptsInSequence`, `next/dist/docs/01-app/02-guides/preventing-flash-before-hydration.md` (Themes, cookie section), `next/dist/docs/01-app/03-api-reference/02-components/script.md`.
- React 19.3.1 `react-dom-server.node.production.js` `pushScriptImpl` (string child of `script` written as is, `</script` escaped).
- Kit: `packages/ui/{Button,LinkButton,Card,Badge,EmptyState,LoadingSkeleton,Lightbox,Photo,Image,OptionPicker,SearchBar,FilterBar,control-look,use-instance-store,Modal}.tsx`, `layout/{Divider,SceneFrame}.tsx`, `html/elements.web.tsx` `element`, `neon/CutButton.tsx` `CutButton`/`CutFace`, `motion-recipes/kinetic.web.tsx` (imports `kinetrell/web/gsap`), `package.json` `exports`, `sideEffects`.
- Theme: `packages/theme/switch.web.ts` `THEME_COOKIE`, `theme.css` `[data-theme]` rules, `contrast.ts` pair `theme border`.
- App: `packages/app/screens/roots/{HomeScreen,ProductScreen,ShopScreen,SearchScreen,ShowroomScreen,RootEmptyState,WishlistToggle}.tsx`, `screens/commerce/{CatalogSection,CatalogGrid,WishlistScreen,parts}.tsx`, `screens/{ImmersiveScreen,ShowcaseScreen,parts,RecoveryScreen.web,RecoveryScreen.native}.tsx`, `screens/shell/WebShell.tsx`, `showroom/ShowroomRoomScreen.tsx`, `configurator/ConfiguratorScreen.tsx`, `content/{PageSections,states,model,load,photo-source,use-load,ModelStage}.tsx`, `storefront/{parts,starter-catalog-photos}.ts(x)`, copy decks under `copy/` and `storefront/copy/`.
- Web: `apps/web/app/{Document,layout,not-found,error,recovery-view,base.css,globals.css}`, `(shell)/layout.tsx`, `(shell)/*/page.tsx`, `labs/storefront.css` `@source`.
- Payload: `packages/payload/src/collections/Pages.ts`, `blocks/index.ts`, `seed/content.ts` `seedContent`, `__tests__/content.integration.test.ts`.
- Perf: `docs/perf/scripts/web-sizes.mjs`, `docs/perf/budgets.json` (`rule`, `web.routes`).

## Skills ledger

| Skill | Loaded from | Applied to | Artifact |
|---|---|---|---|
| no-ai-slop | Skill tool, `~/.claude/skills/no-ai-slop` | New copy decks, comments, DECISIONS, this file, PR body | same |
| atelier-designer-pro | Skill tool (private pack, not copied) | 15-line critique, jury gate, one critic over two rounds | `docs/design/ui-pass/*/06-critique.md` |
| product-decisions | Skill tool | Fifteen choices | `DECISIONS.md`, lane ui-web-shop |
| frontend-design:frontend-design | Skill tool, plugin 1.1.1 | Decoration removed, one solid action per view | screens |
| Meng To no-ai-design-slop | `skills/mengto/ui/no-ai-design-slop/SKILL.md` | Removal test on glow discs, orbit rings, caps eyebrows | screens, captures |
| design:design-handoff, design:ux-copy, design:accessibility-review | Skill tool, design 1.2.0 (also loaded by the docs subagent with design:user-research and design:design-system) | 00 to 05 per screen | `docs/design/ui-pass/<screen>/` |
| threejs-fundamentals, threejs-interaction | Skill tool | Read before configure, showroom, immersive chrome; no renderer code changed | `ConfiguratorScreen.tsx`, `ImmersiveScreen.tsx`, `ModelStage.tsx` |
| design:design-critique | not loaded; atelier-designer-pro `references/critique.md` used, NN/g as fallback | 06 per screen | `06-critique.md` |
| impeccable, vercel:react-best-practices, callstack-react-native-best-practices, Meng To build-awwwards-quality-sites, image-first-grid-layout | SKILL NOT AVAILABLE — not loaded in this run; followed the spec's GATES on bundles | Size measured on every rebuild | DECISIONS bundle rows |

The same rows are in `docs/evidence/ui-pass/SKILLS.md`.

## Changes

Theme bootstrap (item 1)
- `packages/ui/html/elements.web.tsx`: `Script` element (the raw-tag boundary). `packages/theme/switch.web.ts`: `THEME_BOOTSTRAP` beside `THEME_COOKIE`. `apps/web/app/Document.tsx`: `<Script>{THEME_BOOTSTRAP}</Script>`; no `dangerouslySetInnerHTML` left in `apps/` or `packages/` (`git grep` finds a doc comment only). `next/script` was read and refused: an inline `beforeInteractive` script runs from Next's async bootstrap, after a possible first paint (DECISIONS).

404 and error (item 2)
- `apps/web/app/not-found.tsx` → `not-found-view.tsx` (lazy) → `not-found-page.tsx` (WebShell + `packages/app/screens/NotFoundScreen.tsx`). The screen reads the Payload page `not-found` and falls back to `copy/not-found.ts`; `seedContent` creates the page (seed test now expects two pages). Kit EmptyState with `motifImage('not-found')`, h1 through `EmptyState titleLevel={1}` (the prop came from #121; this lane allows level 1).
- `RecoveryScreen.web.tsx`: kit EmptyState, `empty` motif, one retry Button, strings from `copy/recovery.ts` (no request on the failure path).

Radius and colour (items 3, 4)
- Orbit rings (`ImmersiveScreen`), glow discs (`screens/parts.tsx`, `ShowcaseScreen`) and the unused `SwatchButton` (`storefront/parts.tsx`) removed. Radius baseline 10 → 3 (`tooling/verification/radius-baseline.json`); the three left are labs files of other owners.
- Eyebrows on Home and Product take `text-text-muted`; the Studio+ room note is the kit `Badge` (accent tone draws the outline chip).

Bento, Lightbox, motif (items 5, 6, 7)
- `PageSections` bento photos `Photo rounded={false}`: flush inside the rounded card.
- `Lightbox` (kit): `images: (string | LightboxImage)[]`, `fitFrame` sizes the stage to the photo, `cover` fit; `LightboxImage` exported. Sizes from the catalog: `imageByKey` for bundled photos, `ImageRef` remote `width`/`height` from Payload media, a per-file size table in `storefront/starter-catalog-photos.ts` with a test against the JPEG headers. The product gallery's lead photo opens it.
- Empty search (`CatalogSection`) and wishlist empty (`WishlistScreen`) on `LazyEmptyState motif="empty"` (`content/lazy-empty-state.tsx`); Home and every page's `cta` block open with `Divider art={motifImage('divider')}`.

3D chrome (item 8)
- Configure, showroom room and `ModelStage` actions are kit `Button`/`LinkButton`; the no-model state has an h1; Immersive's actions are the kit Button on the night panel (`screens/parts.tsx` `ActionButton`), its strings in `copy/immersive.ts`, its stage note moved off the centre object. SceneFrame (W2) kept; no renderer, camera or pointer code touched.

Screens and shell on the kit
- Hand-built CTAs replaced with `Button`/`LinkButton` across Home, Product, PageSections, content states, RootEmptyState, configurator, showroom; square skeleton blocks with `LoadingSkeleton`; square panels with `Card`. Product options are kit `OptionPicker` rows with swatch previews. Swatch chips and gallery thumbnails use the new kit look `SWATCH_CHIP` (`control-look.ts`). Shop and Search: `SearchBar`, `CHIP_FACE` category chips, outline Search, strings in `copy/catalog.ts`.
- `useState` → `useInstanceStore` in HomeScreen, ProductScreen, CatalogSection, WebShell.
- Shell: header icon links and skip link on kit look constants, bag count in Badge's inverse face, strings in `copy/navigation.ts`, hover no longer uses accent. `apps/web/app/base.css`: the react-native-web mirror rules wrapped in `:where()` (they collapsed the Lightbox scrim).
- Kit perf (contained): labs faces and Kinetrell lights load lazily (`card-neon.tsx`, `badge-light.tsx`, `skeleton-lights.tsx`, lazy `CutButton`/`CutFace`); deep exports for the components the storefront imports (`packages/ui/package.json`).

Docs
- `docs/design/ui-pass/{home,shop,search,product,configure,showroom,showroom-room,wishlist,immersive,not-found-and-error,shell}/00-06`; `docs/design/COPY.md` W3 section; `CHECKLIST.md` 72 page rows and the no-raw-HTML gate row; `DECISIONS.md`, `SKILLS.md`, `REVIEW.md` rows; `contrast.ts` and `CONTRAST.md` line citation for `Card.tsx` updated after the split.

## Commands and results

Environment: `/Volumes/QNX/work/atelier-ui-w0-env.sh` (Node 24.22.3, pnpm 12.25.1), databases `atelier_w3shop_payload` / `atelier_w3shop_medusa` copied from W0's, Medusa on 9420, web on 3420. Logs in `/Volumes/QNX/work/w3shop-stack/`.

| Command | Result |
|---|---|
| `pnpm install --frozen-lockfile` | exit 0 ("Done in 9m 2.9s") |
| `pnpm typecheck` | exit 0 |
| `pnpm lint` | exit 0; one warning left, `packages/ui/scheduling/AdminSchedule.tsx:7 import/first`, also on `main` |
| `pnpm verify:semantic-ui` and `node tooling/verify-semantic-ui.mjs --strict` | exit 0, "1698 source files, 0 raw intrinsic occurrences" |
| `pnpm verify:routes` | exit 0, 44 live routes match |
| `pnpm verify:radius` | exit 0, "no new findings; 3 of 3 baseline findings remain" (was 10) |
| `pnpm verify:colour` | exit 0, "no new findings; 98 of 98" |
| `pnpm --filter @acme/ui test` | exit 0, 340/340 |
| `pnpm --filter @acme/app test` | exit 0: node 124/124, jest 24/24. Earlier runs failed on tests this lane's changes broke and then updated: the wishlist header role (`EmptyState titleLevel`) and the product material picker (`ProductScreen.native.test.tsx` now asserts radio rows instead of a combobox) |
| `pnpm --filter @acme/theme test` | 871/871 after updating the `Card.tsx` line citation |
| `pnpm --filter web test` | exit 0, 4/4 |
| `pnpm --filter @acme/payload test` | NOT RUN: the integration suite drops and migrates a schema; only `content.integration.test.ts`'s page count changed (1 → 2) |
| `pnpm build:web` (via `w3shop-stack/build-web.sh`, default `.next`) | exit 0 |
| `pnpm --filter @acme/payload seed:content` on the lane database | "created … 1 pages" (the 404 page) |

First-load JS gzip, `docs/perf/scripts/web-sizes.mjs`, `main` after #121 (`5314d75`) and this branch rebased on it, built on the same machine (`docs/evidence/ui-pass/perf/ui-web-shop/web-sizes-{main,after}.json`):

| Route | main | branch | change |
|---|---|---|---|
| `/` | 182,732 | 189,303 | +6,571 |
| `/_not-found` | 136,837 | 137,365 | +528 |
| `/home` | 236,124 | 248,909 | +12,785 |
| `/shop` | 190,582 | 225,947 | +35,365 |
| `/search` | 190,588 | 225,959 | +35,371 |
| `/products/[slug]` | 257,633 | 272,337 | +14,704 |
| `/products/[slug]/configure` | 273,120 | 278,451 | +5,331 |
| `/showroom` | 230,502 | 239,699 | +9,197 |
| `/showroom/[slug]` | 259,642 | 277,252 | +17,610 |
| `/wishlist` | 335,190 | 330,175 | -5,015 |
| `/immersive` | 253,958 | 276,543 | +22,585 |
| `/bag` | 321,561 | 318,489 | -3,072 |

Shop 225,947 and Search 225,959 are under the spec's 251,134 and 251,151. They are over `docs/perf/budgets.json` (217,036 and 194,399); on this machine `main` is over its own budgets on nine routes too, so CI's `bundle-size` job decides (DECISIONS). The first build of this branch measured Shop at 348,856: the root 404 in every route and kit labs faces in first loads; both fixed above.

## Screenshots

- AFTER, `docs/evidence/ui-pass/visual/after/ui-web-shop/`: 144 sweep captures from the build before the rebase on #121; `wishlist` and `not-found` (24 captures, `manifest-reshoot-after-rebase.json`) and `states/wishlist-empty--*` reshot on the rebased build, since #121 changed the commerce parts and EmptyState they use; (`tooling/ui-sweep.mjs`, 12 route ids × 390/768/1440 × light/dark × signed out/in), 144 at HTTP 200 except the 404's 12 (404 as intended), one `main` and an h1 on every capture, no horizontal overflow; manifests alongside. Committed copies are halved above 390 px and palette-quantised (14 MB); full resolution at `/Volumes/QNX/work/w3shop-stack/visual-full/`.
- States: `states/lightbox--*` (frame 596 × 740 for a 928 × 1152 photo, ratio 0.806, radius 10px, `cover`), `states/search-empty--*`, `states/wishlist-empty--*` (a fresh customer account; address and password not recorded).
- Theme bootstrap: `theme-bootstrap/result.json` and PNGs, made with every external script blocked so Next and React never run: cookie `dark` on a light system paints `data-theme="dark"`, body `rgb(22, 23, 20)`; cookie `light` on a dark system paints light; no cookie keeps `system`.
- Scripts: `after/ui-web-shop/scripts/{theme-flash,states,wishlist-empty}.mjs`.
- BEFORE pairs: `docs/evidence/ui-pass/visual/before/<same name>.png`, linked per row in `CHECKLIST.md`.
- Opened by this lane: home, shop, showroom room, immersive, 404, wishlist empty, Lightbox, search empty, the theme proof; the critic opened the full set at full size over two rounds. All are browser renders, not device evidence.

## NOT VERIFIED items

- Home's material rail and featured grid: the seeded Home page in the W0 database copy has an empty `productRail`, so `MaterialIndex` does not render; the captures show the `PageSections` path.
- The error boundary state: no local trigger; not captured.
- Configure and the product page with an approved 3D model: none in the seed.
- Keyboard order, computed type sizes and reduced-motion renders per page (CHECKLIST columns marked NOT VERIFIED).
- 320 px and foldable postures, web vitals under throttling.
- Native rendering of the changed shared screens (W4/W7); the jest suite covers only the wishlist states.
- Labs routes `/labs/directions/*`: not changed by this lane and not reshot.
- `@acme/payload` integration test run.
- Store critique jury gate: not passed (Design 5, Usability 6, Creativity 4, Content 6 after round 2); see `06-critique.md` and DECISIONS for what is deferred to whom.

## Open questions

None for the owner. For other lanes:
- Content seed (W6): fill the Home page's `productRail` so the material rail renders; the seed only creates Home when the six lead products have synced.
- Kit and tokens: the Lightbox scrim `bg-ink-950/95` reads navy; the lab frame (`screens/parts.tsx`, `/immersive`, `/game`, `/native`, `/hybrid`) keeps its night royal palette; `Badge size="sm"` is `rounded-sm` where decision 2 puts chips at the control radius; `SearchBar` imports `@tanstack/react-pacer` even without `debounceMs` (7.9 KB on Shop and Search).
- Product page (next pass): price and Add to bag in the first screen at 390, the 3:2 room section, the swatch chip that follows the chosen row (Kinetrell lane).
- Purchase lane: `screens/commerce/parts.tsx` `LinesSkeleton`, `StateBlock` and `PressAction` still draw square, hand-built faces (used by Orders, Checkout, Bag).
