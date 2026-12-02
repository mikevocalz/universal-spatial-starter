# ui-art (W6, art half): handoff

Branch `feat/ui-pass-art`, off `origin/main` at `72159e95` (W0, W1 ink tokens, W2 controls).

## Brief

1. Taste: state the inferred design language and the VARIANCE / MOTION / DENSITY dials for storefront and dashboard, with reasons, in `docs/design/ui-pass/TASTE.md`.
2. Motif: one seeded generative family from the catalog's materials, authored with the `algorithmic-art` p5.js template outside the repo; seed and parameters in `docs/design/ui-pass/MOTIF.md`; static exports in `packages/assets` for empty states, the 404, section dividers, the Studio+ card and the dashboard sign-in; colours from the ink map, light and dark, without breaking `verify:colour`.
3. Wire only where a kit component already has an art slot; record missing slots for the surfaces, web and dashboard lanes. Look at every export in a browser, light and dark; captures in `docs/evidence/ui-pass/visual/w6-art/`.
4. Audit the motif with Meng To `audit-ai-design-slop` into `docs/design/ui-pass/SLOP-AUDIT.md` (motif section).

Owner orders held: existing kit only, no raw HTML. Nothing in `packages/ui` was touched (W2 surfaces is open).

## Sources read (file + symbol)

- `/Users/mikevocalz/Downloads/ATELIER_UI_CONSISTENCY_PROMPT.md` (F1-F8, decisions 1-9, SKILLS "Algorithmic Art" and "Taste Skill", gates); `COMMON-BRIEF.md`; `.claude/agents/ui-art.md`.
- `docs/design/{BRIEF,DIRECTIONS}.md`, `docs/design/ui-pass/{ROLE-MAPS,CHECKLIST}.md`, `docs/evidence/ui-pass/{BASELINE,FINDINGS,DECISIONS,SKILLS}.md`.
- `packages/theme/tokens.ts`: `atelier`, `neutralRoles`, `roleMaps.ink`, `ROLE_MAP`, `semantic.structure`.
- `packages/assets/seed/products.json` (`materialOptions`, `designNote`), `packages/app/storefront/materials.ts` (`MATERIALS`, `family`).
- `packages/assets/images/{index,manifest,manifest.native,types,provenance.test}.ts`, `webp.d.ts`; `packages/assets/package.json` `exports`.
- `packages/ui/EmptyState.tsx` (`illustration` slot), `Image.tsx` (`framed`, `SolitoImage`), `Photo.tsx` (the `src` cast), `NightScope.tsx` (`NIGHT_SCHEME`), `Card.tsx` `CardProps`, `control-look.ts` `CONTROL_HEIGHT`, `index.ts` exports.
- `packages/app/screens/roots/RootEmptyState.tsx`, `apps/web/app/not-found.tsx`, `packages/app/storefront/copy/wishlist.ts` (`wishlistCopy`).
- `tooling/verify-colour.mjs` (`filePattern`, `findColour`), `tooling/verify-radius.mjs` (`svgRect`, `cssRadius`), `tooling/build-starter-images.mjs` (sharp resolved from `apps/web`), `tooling/ui-sweep-storybook.mjs`.
- `apps/storybook/.storybook/{main,preview}.ts` (`stories` globs, theme decorator), `apps/storybook/vitest.config.ts`.
- `skills/taste-skill/SKILL.md`, `references/{system,layout-v4,motion}.md`; `skills/anthropic/algorithmic-art/{SKILL.md,templates/generator_template.js}`, `skills/anthropic/SOURCE.md`, upstream `templates/viewer.html` at `6e83444`; `skills/mengto/ui/{audit-ai-design-slop,no-ai-design-slop}/SKILL.md`, `no-ai-design-slop/ARTICLE.md` §6.
- `apps/web/next.config.ts` `images`.

## Skills ledger

| Skill | Loaded from | Applied to | Artifact |
|---|---|---|---|
| no-ai-slop | Skill tool, `~/.claude/skills/no-ai-slop` | Every doc and comment this lane wrote, commit, PR body | Same files |
| atelier-designer-pro | Skill tool, `~/.claude/skills/atelier-designer-pro` (private, not copied) | Fixed facts, captures judged by eye, browser renders reported as such | `visual/w6-art/` |
| product-decisions | Skill tool, `~/.claude/skills/product-decisions` | Seven choices | `DECISIONS.md`, lane ui-art |
| Taste Skill 2.5.1 | `skills/taste-skill/SKILL.md` + `references/` | Kind, colour, radius, motion levers mapped to the three dials | `TASTE.md` |
| ecc:taste | Skill tool, everything-claude-code 2.2.3 | Loaded, not applied (a music-video grade) | `TASTE.md` first paragraph |
| algorithmic-art | Skill tool `anthropic-skills:algorithmic-art` + `skills/anthropic/algorithmic-art/` + upstream `viewer.html` | Philosophy, seeded sketch in the template viewer, headless run outside the repo. The skill asks the philosophy to repeat craftsmanship phrases ("meticulously crafted"); left out, since no-ai-slop bans them | `MOTIF.md`, `packages/assets/motif/*.svg` |
| audit-ai-design-slop | `skills/mengto/ui/audit-ai-design-slop/SKILL.md` | Motif audit | `SLOP-AUDIT.md` |
| no-ai-design-slop | `skills/mengto/ui/no-ai-design-slop/{SKILL,ARTICLE}.md` | Passive gate on the story and the art | Story, `SLOP-AUDIT.md` |

## Changes

| Path | What |
|---|---|
| `docs/design/ui-pass/TASTE.md` | Design language read from the merged repo; dials: storefront VARIANCE 4, MOTION 3, DENSITY 3; dashboard 2, 1, 6; each with its lever and reason |
| `docs/design/ui-pass/MOTIF.md` | Plainsawn: why grain, the philosophy, the field and ring-growth algorithm, the seed and parameter table, the build steps |
| `packages/assets/motif/plainsawn-{empty,not-found,divider,studio-plus,sign-in}.svg` | Colour-free masters (`currentColor`, two opacity steps, non-scaling hairlines), 1.3 to 51 KB |
| `packages/assets/motif/plainsawn-*-{light,dark}.png` | 2x, transparent, 64-colour palette, painted with `semantic.structure`; 13 KB (divider) to 370 KB (sign-in) |
| `packages/assets/motif/{index.ts,png.d.ts,build.json,motif.test.ts}` | `MOTIF`, `MOTIF_NAMES`, `motifImage()` exported as `@acme/assets/motif`; build record; four tests (masters colour-free and rect-free, PNGs current with masters and tokens, provenance rows, no `p5` in any manifest) |
| `packages/assets/package.json` | `exports["./motif"]` |
| `tooling/build-motif.mjs` | Paints the PNGs from the masters and the tokens with sharp (resolved from `apps/web`, no new dependency) |
| `packages/app/screens/roots/PlainsawnMotif.stories.tsx` | `App/Motif/Plainsawn`: five stories on kit `EmptyState`, `Image`, `Text` and html `Section`/`H2`, light and dark columns; one play test |
| `docs/SOURCE_PROVENANCE.md` | "Plainsawn motif" section, a row per file |
| `docs/design/ui-pass/SLOP-AUDIT.md` | Created; motif section |
| `docs/design/ui-pass/CHECKLIST.md` | "Motif (W6, ui-art)" rows |
| `docs/evidence/ui-pass/{DECISIONS,SKILLS}.md` | Lane rows appended |
| `docs/evidence/ui-pass/visual/w6-art/` | Ten captures and the sweep manifest |

### Slots this lane needs from other lanes

Nothing was wired on a route: no ATELIER route renders `EmptyState`, and the other four placements have no kit slot (DECISIONS row "Where to wire the art"). Each lane below imports `MOTIF[name]` from `@acme/assets/motif`, picks `light` or `dark` by the resolved scheme, renders it through the kit `Image` with `framed={false}` and empty `alt`, and keeps the size rule from `SLOP-AUDIT.md` (dense boards at 60% of their width or more).

| Placement | Motif | Owner | What is missing |
|---|---|---|---|
| Storefront empty states (bag, wishlist, orders, notifications, showroom) | `empty` | W3 web lanes, with ui-kit-surfaces | The screens use page-local `RootEmptyState` (`packages/app/screens/roots/RootEmptyState.tsx`) with no art slot. Move them onto kit `EmptyState` and pass `illustration`. |
| The 404 | `not-found` | W3 E10 (web shell) and W4 (`+not-found`) | `apps/web/app/not-found.tsx` redirects to `/`; there is no not-found page to hold art. |
| Section dividers | `divider` | ui-kit-surfaces | No divider or rule component in `packages/ui`. A kit `Divider` with an `art` option would carry it. |
| Studio+ card | `studio-plus` | W3 account lane (`/account/membership/plans`) with ui-kit-surfaces | No art or background slot on `Card` for the plans card. |
| Dashboard sign-in | `sign-in` | W5 ui-dashboard | Stock Payload login. Needs a Payload `admin.components` login view from the installed source (decision 6). |
| Scheme pick | all | ui-kit-surfaces | The kit has no `{ light, dark }` image source. Either `Image` accepts a scheme pair or a small hook returns the resolved scheme; the story uses `scheme-light` / `scheme-dark` columns instead. |

## Commands and results

Environment: Node 24.22.3, pnpm 12.25.1 (`/Volumes/QNX/work/atelier-ui-w2s-env.sh`). Logs in `/Volumes/QNX/work/atelier-ui-art-logs/`.

| Command | Exit | Tail |
|---|---|---|
| `pnpm install --frozen-lockfile` | 0 | `Done in 2m 42.4s using pnpm v12.25.1` |
| `pnpm typecheck` | 0 | `Tasks: 19 successful, 19 total` |
| `pnpm lint` | 0 | `Tasks: 19 successful, 19 total` |
| `pnpm verify:semantic-ui` | 0 | `Semantic UI audit: 1684 source files, 0 raw intrinsic occurrences in 0 files.` |
| `node tooling/verify-semantic-ui.mjs --strict` | 0 | same line |
| `pnpm verify:radius` | 0 | `Radius gate: no new findings; 35 of 35 baseline findings remain.` |
| `pnpm verify:colour` | 0 | `Colour gate: no new findings; 123 of 123 baseline findings remain.` (none of them in this lane's files; the gate does not scan `.svg` or `.png`, and the masters carry no colour value, which `motif.test.ts` checks) |
| `pnpm verify:routes` | 0 | `mobile and web match the registry: 44 live (…), 17 planned` |
| `pnpm --filter @acme/assets test` | 0 | `tests 9, pass 9, fail 0` (4 new in `motif/motif.test.ts`) |
| `pnpm --filter @acme/app test` | 0 | node `tests 123, pass 123`; jest `Tests: 24 passed, 24 total` |
| `pnpm --filter @acme/theme test` | 0 | `tests 871, pass 870, fail 0, skipped 1` |
| `pnpm exec vitest run ../../packages/app/screens/roots/PlainsawnMotif.stories.tsx` (in `apps/storybook`) | 0 | `Test Files 1 passed (1)`, `Tests 5 passed (5)` |
| `pnpm build` (in `apps/storybook`) | 0 | `Storybook build completed successfully` |
| `node tooling/build-motif.mjs` | 0 | `Plainsawn: 5 masters, 10 PNGs painted with structure at 2x.` (the script prints the role in backticks) |
| `node tooling/ui-sweep-storybook.mjs --static apps/storybook/storybook-static --out docs/evidence/ui-pass/visual/w6-art --only "App/Motif" --width 1440` | 0 | `10 captures, 0 failed` |
| `pnpm build:web` | not run | see NOT VERIFIED |

## Screenshots

`docs/evidence/ui-pass/visual/w6-art/app-motif-plainsawn--<story>--<light|dark>.png`, stories `empty-state-illustration`, `section-divider`, `not-found`, `studio-plus-card`, `dashboard-sign-in`. Each capture holds a light column and a dark column; the file suffix is the Storybook theme global around them. Storybook static build, Playwright Chromium 1.65.1 at 1440 wide, reduced motion, `tooling/ui-sweep-storybook.mjs --only "App/Motif"`. All ten were opened. What they show: the empty-state arches sit centred above the wishlist's empty copy and read as wood in both schemes; the divider's rift lines run out at the strip's ends; the knot is the 404's one point of interest; Studio+ keeps a quieter top left; the sign-in board drawn at 47% of its width loses its line pairs (SLOP-AUDIT P2). Browser renders, not device evidence.

## NOT VERIFIED

- Art on real routes: no placement exists yet for four of five motifs, and the storefront empty states do not use the kit `EmptyState` (see "Slots").
- Native: expo-image rendering of the PNGs on iOS and Android (no devices before W7).
- The divider at 320 and 768 px wide; the story was captured at 1440 only.
- `pnpm build:web`: not run. Nothing in `apps/web` imports `@acme/assets/motif`, so the web bundle cannot change.
- Full `pnpm test`: run for the packages touched (`@acme/assets`, `@acme/app`, `@acme/theme`) and the story file through Storybook's vitest; the full turbo test was not run.

## Open questions

None for the owner. One for the orchestrator: the authoring sketch is not committed (the lane file says exports plus seeds and parameters only); `MOTIF.md` carries the formulas, the ring-growth code and every parameter. If the orchestrator wants the sketch itself under `docs/design/ui-pass/`, it is a single JS file with no HTML and no p5 dependency in any manifest.
