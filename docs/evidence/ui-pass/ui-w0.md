# ui-w0 handoff

## Brief

W0 (baseline and setup) of the ATELIER UI consistency pass, from the orchestrator's lane brief and `COMMON-BRIEF.md`: vendor the Meng To, Taste Skill and algorithmic-art packs; define the lanes as `.claude/agents/*.md`; run every gate on untouched `d4876ef` and fix any red gate that does not belong to the Square PRs; shoot BEFORE screenshots of every web route, every Storybook story and the dashboard with a reusable sweep; write `docs/design/ui-pass/CHECKLIST.md`; re-confirm F1-F8. Mid-task owner orders (2026-12-02): build only from the existing kit (`packages/ui`, `packages/ui/html`), and no raw HTML anywhere; both are written into every lane definition and into CHECKLIST as gate rows. Tokens and components are not changed here.

## Sources read

- Spec `ATELIER_UI_CONSISTENCY_PROMPT.md` in full (committed unchanged as `docs/spec/prompts/ATELIER_UI_CONSISTENCY.md`); `COMMON-BRIEF.md`.
- `AGENTS.md`; `skills/README.md` (vendoring rule, table format); `skills/{impeccable,no-ai-slop,mattpocock}/SOURCE.md` (record format); `docs/spec/prompts/SKILLS.md` (§L ledger, §M ATELIER tables); `docs/spec/prompts/SUBAGENTS.md` (§5 handoff, §6 agent template).
- Findings: `packages/theme/tokens.ts` (`radius`, `atelier`, colour roles), `packages/theme/theme.css`, `theme-native.css`, `build-css.mjs` (radius emitter, vaul override), `packages/ui/Button.tsx` (`rounded`, `CornerCutFrame`), `packages/ui/Image.tsx` (`framed`, `DEPTH`), `apps/admin-vite/src/routes/*`, `packages/payload/src/admin/*` imports, `docs/design/ATELIER-WEB-AUDIT.md`, `tooling/verify-semantic-ui.mjs`, `.github/workflows/ci.yml`.
- Red gate: `packages/app/screens/roots/ProductScreen.stories.tsx` (`PayloadContent`, `SoldOutMaterial`, `MedusaFallback`), `packages/ui/SemanticSelect.web.tsx` (`SemanticSelect`, lazy `VisualSelect`), `packages/ui/VisualSelect.tsx` (combobox `aria-label`), `packages/app/screens/commerce/WishlistScreen.{tsx,stories.tsx}`, `packages/app/storefront/copy/wishlist.ts` (`webTitle`); commits `ea41ae1c`, `8f702ae6`.
- Sweep: `tooling/shoot-directions.mjs` (existing pattern), `apps/web/lib/labs.ts` (`ATELIER_LABS`), `packages/payload/src/auth/options.ts` (`basePath`, `requireEmailVerification`), `packages/payload/src/seed/{cli,staff,content-cli,showroom-demo-cli}.ts`, `packages/app/screens/roots/WishlistToggle.tsx` (switch names), `apps/admin-vite/vite.config.ts` (`DEV_PORT` 5174, `strictPort`), `apps/storybook/.storybook/preview.ts` (`theme` global decorator), `docs/HANDOFF-TESTING.md` §1.
- Components: `packages/ui` root files, every subfolder's `index.ts(x)`, `packages/ui/package.json` exports, `docs/evidence/ui-pass/ui-mobbin.md` (gaps flagged by #115).

## Skills ledger

See the `ui-w0` rows in [SKILLS.md](SKILLS.md): no-ai-slop, atelier-designer-pro, product-decisions, ecc:checkpoint, verification-before-completion, frontend-design (read only), systematic-debugging; the three vendored packs (vendored only, no UI edit in W0); Anthropic `webapp-testing` as SKILL NOT AVAILABLE with the documented practice followed.

## Changes

| Commit | What |
|---|---|
| `fix(storybook): wait for the lazy picture select and assert the web wishlist title` | The two red Storybook stories at d4876ef (cause in [BASELINE.md](BASELINE.md)) |
| `chore(skills): vendor Meng To, Taste Skill and algorithmic-art for the UI pass` | `skills/mengto/` (12 subpaths at `5521c16`), `skills/taste-skill/` (`952435f`), `skills/anthropic/algorithmic-art/` (`6e83444`), each with LICENSE and SOURCE.md; HTML files left out and named; rows in `skills/README.md` and SKILLS.md §M.F. `skills/no-ai-slop` was already vendored at `000650b`, still upstream HEAD |
| `chore(agents): define the UI-pass lanes and reviewers as Claude Code agents` | 12 worker lanes and 6 reviewers in `.claude/agents/`, SUBAGENTS.md §7, the spec under `docs/spec/prompts/` |
| `chore(tooling): add the UI-pass screenshot sweeps for pages and Storybook` | `tooling/ui-sweep.mjs`, `tooling/ui-sweep.routes.json`, `tooling/ui-sweep-storybook.mjs` |
| `docs(ui-pass): W0 baseline, findings, checklist and BEFORE screenshots` | BASELINE, FINDINGS, SKILLS, this handoff, DECISIONS rows, CHECKLIST, `visual/before/` |

## Commands and results

Gate table with output tails: [BASELINE.md](BASELINE.md). Summary: at d4876ef every gate passed except `pnpm test` (storybook#test, 2 of 337); on the W0 branch every gate passes (see BASELINE "Results on the W0 branch").

Local stack for the sweep (all stopped afterwards):

| Step | Command | Result |
|---|---|---|
| Postgres 18 | `pg_ctl -D /Volumes/QNX/work/atelier-w4a-pg -o "-p 54329 -h 127.0.0.1" start` | started; databases `atelier_uiw0_payload` and `atelier_uiw0_medusa` copied from `atelier_redesign_*` |
| Migrations | `pnpm --filter @acme/payload migrate`; `npx medusa db:migrate` (needs `SWC_NATIVE_BINDING_CACHE` in a user-owned directory, as M7 found) | 0; 0 |
| Seed | `pnpm --filter @acme/payload seed:content`; `seed:showroom-demo`; sign-up `POST /payload-api/auth/sign-up/email` (shopper, customer role); `seed:admin --role admin` (staff) | 0; "Local showroom demo created."; 200; "Created ui-sweep-staff@atelier.local as admin (user 5)." |
| Medusa | `npx medusa develop` on :9410 (`BETTER_AUTH_ISSUER` and `AUDIENCE` must be the https origin, matching `BETTER_AUTH_URL`) | `/health` 200 |
| Web | `next build` with `NEXT_DIST_DIR=.next-3410`, `next start -p 3410`; labs build with `ATELIER_LABS=1` on :3411 | 0; served |
| Dashboard | `vite dev` in `apps/admin-vite` on :5174 | `/admin/login` 200 |
| Page sweep | `/Volumes/QNX/work/atelier-ui-w0-sweep.sh` (three `tooling/ui-sweep.mjs` runs split by state and scheme) | 540 captures, 0 failed; HTTP 200 ×528, 404 ×12 (the not-found route, as intended) |
| Storybook | `npx storybook build`; `node tooling/ui-sweep-storybook.mjs --static <build>` | build 0; 674 captures (337 stories × 2), 0 failed |

Credentials for the local shopper and staff accounts are random, stored only in `/Volumes/QNX/work/atelier-ui-w0-shopper.env` (mode 600), and never printed.

## Screenshots

- All BEFORE captures come from `d4876ef` code (the sweep ran before #116, W1 tokens, merged); the branch was rebased onto #116 afterwards without reshooting.
- `docs/evidence/ui-pass/visual/before/`: 540 page PNGs, named `<route id>--<state>--<width>--<scheme>.png`, with three manifests (`manifest-signed-out-light.json`, `manifest-signed-out-dark.json`, `manifest-signed-in.json`) recording status, h1, landmarks, overflow and console errors per capture.
- `docs/evidence/ui-pass/visual/before/storybook/`: 674 story PNGs and `manifest.json`.
- The full-resolution set is 155 MB, over the 40 MB limit, so the committed set is downscaled: 390-wide captures keep their width, 768 and 1440 captures and Storybook captures are halved, and every PNG is palette-quantised with `pngquant --quality 50-80` (28 MB committed). Full resolution stays at `/Volumes/QNX/work/atelier-ui-w0-visual-full/before/` with the same names.

What the manifests show at d4876ef: one `main` landmark on every storefront capture and none on any dashboard capture; no horizontal overflow at any width; 14 captures clipped at 6000 px; console errors on 29 route ids, all "Failed to load resource" with HTTP 401 or 404, listed per capture in the manifests.

## NOT VERIFIED items

- Every CHECKLIST row: W0 only fills BEFORE paths; nothing is judged yet.
- Populated order detail, conversation, space and consultation states: no local order, conversation, room project or consultation slot exists; the captures show the not-found or signed-out state (DECISIONS).
- Checkout payment and a placed order: no Stripe sandbox keys in the local stack.
- The `error.tsx` boundary: no local trigger; no capture.
- Dashboard "globals": Payload defines none at d4876ef.
- Mobile routes: devices run only in W7; no captures.
- Labs routes signed in: shot signed out only (DECISIONS).
- The signed-in bag holds three of each piece: the sweep's populate step ran once per trial while the script was being tuned, and Better Auth keeps the bag on the account. The state is populated, with higher quantities than one pass would leave.
- Drawer-open and focused skip-link states: the sweep shoots the default state only.
- Every visual capture is a browser render, not device evidence.

## Open questions

None for the owner. For later lanes:
- W2: the Storybook Theme toolbar does not render dark (`apps/storybook/.storybook/preview.ts:51-53`); the BEFORE sweep works around it by setting `data-theme` on the story document. 28 of 337 stories still produce byte-identical light and dark captures (charts, cursors, holographic terrain, text effects, neon primitives, card slider); why is for W2 to read in their source.
- W2/W3: `apps/web/app/Document.tsx:17` and `apps/storybook/.storybook/preview-head.html` break the owner's no-raw-HTML order (CHECKLIST gate row, DECISIONS).
- W2: radio group, `VisualSelect` export and the `./charts` export-map entry (#115).
- W7: rerun with the same scripts; build the storefront with the default `.next` dist dir or delete a custom one before `pnpm lint`, since the web lint config only ignores `.next/` and a `.next-<port>` directory makes `web:lint` fail on generated code (seen in this lane, not a repo defect).
