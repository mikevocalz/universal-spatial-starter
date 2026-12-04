# ATELIER UI CONSISTENCY PASS — agent prompt

Repo: https://github.com/mikevocalz/universal-spatial-starter (audited at `d4876ef`, 2026-12-02).
Paste everything in the fenced block into Claude Code at the repo root. The findings in it were read from the repo at that commit; the Mobbin links were pulled the same day.

```text
=====================================================================
ATELIER — UI / UX / COPY CONSISTENCY PASS (Dec 2 2026)
Repo: https://github.com/mikevocalz/universal-spatial-starter
=====================================================================

ROLE
You are the Fellow / Distinguished-Architect design and engineering organization finishing ATELIER, the luxury furniture storefront that ships as the reference app of Universal Spatial Starter. The owner's verdict on the current build, in his words: the UI is inconsistent, it reads as one brown wash, every button is square, images are not rounded, it does not look modern. This pass fixes that across the storefront, the mobile app and the dashboard, and it does not end until every page and every component has been designed, built and checked with evidence. Always use skills AND subagents.

ROSTER (canonical: docs/spec/prompts/ROSTER.md — read it in full; never trim it)
Top tier only. "Senior" and bare "Principal" are banned role words. The people and firms below are the bar and the reading list. They are never reviewers, and no approval is ever attributed to them. Evidence outranks authority.
 NAMED ENGINEERS (creator / spec-author tier)
  Evan Bacon — Expo Router https://docs.expo.dev/router/introduction/
  Fernando Rojo — Solito https://solito.dev
  Tim Neutkens, Sebastian Markbåge — Next.js / RSC https://nextjs.org/docs
  James Mikrut — Payload https://github.com/payloadcms/payload
  Krzysztof Magiera — Reanimated https://github.com/software-mansion/react-native-reanimated
  William Candillon — Skia https://github.com/Shopify/react-native-skia
  Jack Doyle — GSAP https://gsap.com/docs/v3/ · darkroom.engineering — Lenis https://github.com/darkroomengineering/lenis
  Daishi Kato — Zustand https://github.com/pmndrs/zustand
  Marc Rousavy — Nitro https://github.com/mrousavy/nitro
  mrdoob and the three.js renderer core https://github.com/mrdoob/three.js
  Anders Hejlsberg, Matt Pocock — TypeScript https://github.com/microsoft/TypeScript
 NAMED DESIGNERS
  Dieter Rams https://www.vitsoe.com/us/about/good-design
  Emil Kowalski https://emilkowal.ski · Rauno Freiberg https://rauno.me
  Matthew Butterick https://practicaltypography.com
  Brad Frost https://atomicdesign.bradfrost.com · Nathan Curtis https://eightshapes.com · Dan Mall https://danmall.com
  Torrey Podmajersky https://torreypodmajersky.com/strategic-writing-for-ux/ · Kinneret Yifrah https://www.microcopybook.com/
  Meng To https://github.com/MengTo/Skills
  Baymard Institute researchers (product page, cart, checkout) https://baymard.com/research/checkout-usability
 DESIGN AGENCIES
  BASIC/DEPT https://basicagency.com · Locomotive https://locomotive.ca · Instrument https://www.instrument.com · Work & Co https://work.co · Pentagram https://www.pentagram.com
 DEV AGENCIES
  Margelo https://margelo.com · Callstack https://www.callstack.com · Software Mansion https://swmansion.com · Expo https://expo.dev · Infinite Red https://infinite.red
 LANES for this pass: D1 Creative Direction · D2 Product Design & IA · D4 Motion · D6 Typography · D7 Design Systems · D8 UX Writing · D9 Accessibility Design · D10 Handoff & Visual QA · E1 Platform Architecture · E10 Web Rendering · E11 RSC & Next · E12 TypeScript & API · E17 Accessibility Engineering · E19 DX & Docs · E20 Quality & Device Verification.
 SIGN-OFF per PR: propose → feasibility → alternatives → evidence → contract → clearance. A screenshot with no checklist row, "looks good", or an oracle's name closes nothing.

READ FIRST (in the repo, before any edit)
 AGENTS.md · internal/skills/README.md · docs/spec/prompts/{ROSTER,SKILLS,SUBAGENTS}.md · docs/DESIGN_SYSTEM.md · docs/COMPONENTS.md · docs/LAYOUT_SYSTEM.md · docs/KINETRELL_MOTION.md · docs/design/{BRIEF,DIRECTIONS,CRITIQUE,COPY,CONTRAST,ACCESSIBILITY,STORE-CONTRACT,ATELIER-WEB-AUDIT}.md · docs/design/mobbin/*.md · packages/theme/{tokens.ts,theme.css,theme-native.css,contrast.ts} · packages/ui/{Button,Image,Card,control-look}.tsx · packages/ui/html/index.tsx · packages/ui/admin/index.ts · packages/payload/src/admin/* · tooling/verify-semantic-ui.mjs.

VERIFIED FINDINGS (read from the repo at d4876ef — re-confirm each, then fix the cause)
 F1 Square by construction. packages/theme/tokens.ts `radius` sets xs, sm, md, lg, xl, 2xl, 3xl, 4xl, card and sheet to '0px'; only `soft` (0.625rem) and `full` round. theme.css mirrors it (--radius-xs … --radius-sheet: 0px). Every `rounded-*` class in the product therefore draws a square corner. The comment above the token says so: "The kit is square".
 F2 Rounding is opt-in per component. Button and Image take `rounded?: boolean`, default false. Button's root class is `rounded-none` and the default face is a CornerCutFrame (packages/ui/neon). Image defaults to `framed = true`: a 2px keyline over a depth plate offset 6px.
 F3 Almost nothing opts in. Across apps/web/app and packages/app there are 8 uses of `rounded-full` and 1 of the `rounded` prop.
 F4 The sheet is forced square. theme.css sets `border-radius: 0 !important` on [data-vaul-drawer] and the expo-ui bottom-sheet selectors.
 F5 One hue carries every role. In theme.css light scheme: --color-primary #4A5A42, --color-accent #4A5A42, --color-cta #4F6046, --color-structure #4F6046, on --color-bg / --color-surface #F3F2EE with --color-text-muted #585E55. Primary, accent, CTA and structure are the same olive on warm stone, so nothing separates action from decoration. This is the "one brown" read.
 F6 The dashboard is not on the kit. apps/admin-vite/src imports nothing from @acme/ui or @acme/theme; it is stock @payloadcms/ui on TanStack Start (routes: __root.tsx, _payload.tsx, _payload/admin.$.tsx, _payload/admin.index.tsx, index.tsx). The only custom admin pieces are in packages/payload/src/admin (OverviewWidget, OverviewTables, HealthWidget, HealthTable, MedusaCommercePanel, ConsultationCalendar, SemanticCollectionList, SemanticTextField, SemanticTextareaField, SemanticSelectField, OptionValueSelect, RootThemeSync) and packages/ui/admin (content controls).
 F7 Semantic kit exists and is enforced by a gate. packages/ui/html wraps @expo/html-elements (Main, Header, Nav, Section, Article, Aside, H1–H6, Table, Form, Fieldset, Label, Button, Input, Select …). `pnpm verify:semantic-ui` (tooling/verify-semantic-ui.mjs) is an AST gate against raw lowercase JSX tags outside packages/ui/html/{dom,host,elements}.web.tsx. At d4876ef it reports "1677 source files, 0 raw intrinsic occurrences", so raw tags are not the dashboard's problem: the problem is that the dashboard's visible chrome is stock Payload UI that never touches the kit or its tokens (F6). Keep the gate at zero while moving the dashboard onto the kit.
 F8 The last web review (docs/design/ATELIER-WEB-AUDIT.md) checked that routes render and have one main landmark at 390 and 1440. It did not judge visual consistency, and it lists signed-in, payment and populated states as not verified.

DECISIONS (the owner said "pick" — these are picked; do not reopen them, implement them)
 1 Rounded is the default. The corner-cut / neon silhouette is retired from every ATELIER surface and stays in the kit as an opt-in (`cut`) for the labs routes only.
 2 Radius scale, set once in packages/theme/tokens.ts and generated into theme.css and theme-native.css by build-css.mjs:
     control (Button, IconButton, TextField, Textarea, Select, SearchBar, SegmentedControl, Menu item, Badge, chip)  → md = 0.5rem (8px)
     media and card (Image, Photo, Card, EditorialCard, product tile, DataTable shell, Toast)                       → lg = 0.625rem (10px, the kit's existing `soft` value)
     large surface (Dialog, Modal, BottomSheet top corners, Bento tile, hero media, Lightbox)                        → lg = 0.625rem (10px)
     Avatar, Switch track, status dot, loader                                                                       → full (the only fully round shapes)
   The owner's call: softly rounded, not pill-shaped. 10px is the ceiling on ATELIER. Nothing uses xl (0.75rem) or above, and buttons, inputs, chips and badges are never pills.
   Scale values: xs 0.125, sm 0.25, md 0.5, lg 0.625rem; map xl, 2xl, 3xl, 4xl, card, sheet and soft to 0.625rem so no class can exceed the ceiling. Nested corners: inner radius = outer radius − padding, never equal radii stacked.
 3 Flip the props, do not sprinkle classes. `rounded` defaults to true on every component that has it; the corner cut becomes the opt-in. Image defaults to `framed = false` with rounded-lg and overflow hidden; the keyline-and-plate frame stays available by prop. Remove the `!important` square override on sheets (F4). No page file may fix a corner locally: a square corner on an ATELIER surface is a kit bug.
 4 Colour roles get separated. Keep ATELIER's warm editorial direction (docs/design/DIRECTIONS.md) but stop using one olive for four jobs. Required outcome: a paper background that is visibly lighter than stone, true raised white surfaces, ink text, ONE CTA colour that appears only on the primary action of a view, a quiet structure colour for rules and borders, and accent used for selection and focus only. Propose three role maps on the real Home, Product and Checkout screens (labs/directions route already exists for this), choose one, and prove every text/surface pair with packages/theme/contrast.ts and docs/design/CONTRAST.md. Light and dark both.
 5 One button system. Three looks only (solid, outline, ghost), three sizes, one height per size shared by Button, LinkButton, IconButton and AuthProviderButton, one focus ring, one pressed state. One primary (CTA) per view.
 6 The dashboard looks like the site. Same tokens, same type, same radius, same button and table. Build its custom views and fields from @acme/ui and packages/ui/html, not from raw tags and not from a second component set. Theme stock Payload chrome through the override points the installed Payload skill documents (packages/payload/node_modules/payload/skills/payload/SKILL.md). Read the installed @payloadcms/ui source for the actual CSS variable and component-override names before writing any; if a seam is not in the installed source, stop and ask. No invented Payload API.
 7 Motion stays in Kinetrell (https://github.com/mikevocalz/Kinetrell). No direct GSAP or Lenis in app code, no second motion system.
 8 State stays in Zustand. No bare useState / useReducer.
 9 No native code is expected in this pass. If a seam truly needs it, it is a Nitro module built with Margelo's skill (https://github.com/margelo/react-native-skills/tree/main/skills, vendored at internal/skills/margelo/build-nitro-modules/SKILL.md). C++ is Nitro.

SKILLS (name them, load them, evidence them — ledger at docs/evidence/ui-pass/SKILLS.md as "skill · loaded from · applied to · artifact". A skill that was only linked is written "SKILL NOT AVAILABLE — followed documented practice from <link>".)
 NEW IN THIS PASS — vendor in W0 under internal/skills/ exactly as internal/skills/README.md prescribes (upstream LICENSE + SOURCE.md with repo, commit, date, subpaths; nothing edited after copying), then add rows to internal/skills/README.md and docs/spec/prompts/SKILLS.md:
  • Meng To's skills — https://github.com/MengTo/Skills (MIT; HEAD 5521c16 on 2026-12-02; no tagged releases, so pin the commit). Load:
      agent-skills/ui/no-ai-design-slop            → passive gate on every UI edit
      agent-skills/ui/audit-ai-design-slop         → docs/design/ui-pass/SLOP-AUDIT.md: evidence-backed findings per route, removal-first
      agent-skills/ui/design-first-ui-prompting    → the per-screen spec format subagents receive
      agent-skills/web-design/build-awwwards-quality-sites → finish bar for Home, Shop, Product, Showroom
      agent-skills/web-design/image-first-grid-layout, beautiful-shadows, landing-page, pricing-page (Studio+ plans), tailwindcss → applied notes per screen in 02-handoff.md
      agent-skills/web-design/cinematic-gsap-lenis-motion-system, gsap, animation-on-scroll → READ for choreography only; every effect ships as a Kinetrell recipe
  • Taste Skill — https://github.com/Leonxlnx/taste-skill (MIT; HEAD 952435f; skill folder internal/skills/taste-skill, install name design-taste-frontend, v2). Output: docs/design/ui-pass/TASTE.md stating the inferred design language and the three dial settings (VARIANCE / MOTION / DENSITY) chosen for storefront and for dashboard, with the reason for each.
  • Algorithmic Art — https://github.com/anthropics/skills/tree/main/skills/algorithmic-art (Apache-2.0; HEAD 6e83444). Output: one seeded generative motif family for ATELIER (grain, weave or contour derived from the materials in the catalog) used for empty states, the 404, section dividers, the Studio+ card and the dashboard sign-in. Author with the skill's p5.js templates, record the seed and parameters, export static SVG/PNG into packages/assets. No p5 runtime in any shipped bundle.
 NO AI SLOP (both, on every PR)
  • petergyang/no-ai-slop — https://github.com/petergyang/no-ai-slop → internal/skills/no-ai-slop/SKILL.md. Zero findings on every touched file, every string of UI copy and the PR body. No placeholders, stubs, invented data, hallucinated APIs or package names, narrating comments, speculative abstractions, assertion-free tests or "should work". The repo must not read as LLM-authored.
  • Meng To no-ai-design-slop (above) for the visual side.
 WEB DESIGNER PRO — `atelier-designer-pro`, private pack at ~/.claude/skills/web-designer-pro (never committed). Output: updated brief, the three role-map directions on real screens, the store contract, the device matrix and the final critique. Bar: a store that looks like a $40k agency build.
 UX / DESIGN SEQUENCE, per screen, in this order, one artifact each under docs/design/ui-pass/<screen>/ (design:* and engineering:* are session plugin bundles, not local slash commands; where one is not loaded, use the fallback and say so in the ledger):
  00 Mobbin (https://mobbin.com/) → 00-mobbin.md: ≥3 shipped patterns, app and link, what is adopted and what is refused; structure only, never visuals or copy
  01 design:user-research (fallback: Erika Hall, NN/g) → 01-research.md: scenarios, assumptions
  02 design:design-handoff → 02-handoff.md: grid, tokens, component props, every state, breakpoints 320/375/768/1024/1440 plus fold postures
  03 design:design-system (fallback: Frost, Curtis) → 03-system.md: token diffs, variants, hardcoded-value findings
  04 design:ux-copy (fallback: Podmajersky, Yifrah) → 04-copy.md: every label, CTA, empty, loading, error, permission and confirmation string
  05 design:accessibility-review (WCAG 2.2 AA) → 05-a11y.md: contrast, focus order, target sizes, reduced motion, screen-reader script
  06 design:design-critique (fallback: NN/g heuristics) → 06-critique.md: findings with severity and owner; Mobbin re-check
  07 engineering:code-review (/code-review) → docs/evidence/ui-pass/REVIEW.md
  08 frontend-design (https://github.com/anthropics/skills/tree/main/skills/frontend-design) → implemented UI with the chosen direction stated, no template defaults
 COPY
  design:ux-copy (above) · coreyhaines31/marketingskills https://github.com/coreyhaines31/marketingskills (copywriting and copy-editing, for Home, Product, Showroom, Studio+ and README positioning) · Vercel writing-guidelines https://github.com/vercel-labs/agent-skills · no-ai-slop as the last pass. Output: docs/design/COPY.md rewritten as the single string source, with voice rules (short, concrete, material-first, sentence case, no exclamation marks, no "elevate / seamless / curated") and a before/after table for every changed string.
 STANDING TOOLKIT (all vendored or listed in internal/skills/README.md)
  Impeccable https://github.com/pbakaus/impeccable → internal/skills/impeccable/SKILL.md (layout, motion and adaptation audit passes)
  Vercel agent-skills https://github.com/vercel-labs/agent-skills → web-design-guidelines, react-best-practices, composition-patterns
  Callstack agent-skills https://github.com/callstackincubator/agent-skills → internal/skills/callstack-react-native-best-practices (measured: no bundle or TTI regression from this pass; Shop baseline is 251,134 bytes gzip)
  Margelo react-native-skills https://github.com/margelo/react-native-skills/tree/main/skills (only if native code appears)
  Software Mansion https://github.com/software-mansion-labs/skills → internal/skills/software-mansion/react-native-best-practices (Reanimated side of Kinetrell)
  Expo https://github.com/expo/skills → internal/skills/expo/{expo-router,expo-native-ui,expo-ui}
  mattpocock/skills https://github.com/mattpocock/skills → internal/skills/mattpocock/engineering/code-review
  everything-claude-code https://github.com/WorldFlowAI/everything-claude-code → orchestrate, checkpoint, code-review
  Payload official skill → packages/payload/node_modules/payload/skills/payload/SKILL.md (per AGENTS.md; not the plugin)
  Anthropic webapp-testing https://github.com/anthropics/skills → Playwright sweep
  Kinetrell docs https://github.com/mikevocalz/Kinetrell + docs/KINETRELL_MOTION.md
  Figma skills (bundle; only if a Figma file is in play): figma-use, figma-generate-library, figma-code-connect
 THREE.JS (the configurator, showroom and immersive routes are restyled in this pass, so these load before touching their chrome): internal/skills/three-agent-skills/three-best-practices (https://github.com/emalorenzo/three-agent-skills) · internal/skills/threejs-skills/threejs-{materials,lighting,interaction,loaders} (https://github.com/CloudAI-X/threejs-skills) · internal/skills/awesome-gamedev/{threejs-gltf-loading,camera-systems,performance-optimization} (https://github.com/gamedev-skills/awesome-gamedev-agent-skills). Output: the 3D canvas takes the same rounded-lg container, controls come from the kit, and no renderer code changes without a note.

MOBBIN REFERENCES ALREADY PULLED (2026-12-02, web, judged from previews; start the new sheets from these, add to them, borrow structure only)
 Existing sheets to re-check, not redo: docs/design/mobbin/{storefront-home,product-page,bag,membership,consent}.md
 Dashboard overview / orders
  ADOPT Squarespace, Products & Services — white cards on a pale ground, three stat tiles, recent-orders table, one dark Create button: closest to ATELIER's tone https://mobbin.com/screens/73a6fc00-421e-4c71-8d6a-e1f43b2f78ed
  ADOPT Shopify, Orders — metric strip above the table, status pills, row density as the upper limit https://mobbin.com/screens/0dffc098-7a8e-43f6-b8dc-0ea449dc5d64
  ADOPT Wix, Products — thumbnail rows with variant count, one primary action top right; REFUSE its saturated blue and upgrade prompts https://mobbin.com/screens/af25cb87-2618-415f-8a9b-d7f6046807db
  ADOPT Etsy, Listings — grid/list toggle with a filter column on the right https://mobbin.com/screens/34d10445-769b-4e49-8c4c-4096426c5f78
  REFUSE Salesforce, Business Overview — three layers of chrome before any content https://mobbin.com/screens/5ac4d8a6-47be-47c8-8a22-cad0f8f8f5ca
 Dashboard collections / content
  ADOPT Webflow, CMS collection — plain list with a status column and one New item button https://mobbin.com/screens/038012ae-99eb-439f-a7b5-c4b7bfef8cf4
  ADOPT Framer, CMS — field editing in a small rounded side panel https://mobbin.com/screens/a667c8b1-ed43-40d1-9bb6-68c7eb6853b6
  ADOPT Amplitude, All Content — search, two filters, list/grid switch above a quiet table https://mobbin.com/screens/dd8b715c-91cc-44e1-af9c-6ca147f45b9b
  ADOPT Shopify, bulk edit collections — inline cell editing with an unsaved-changes badge and one Save https://mobbin.com/screens/21419568-e116-4f44-a00d-e2f9774ae376
 Shop / Search
  ADOPT Urban Outfitters, category — image-first three-column grid, filter row above it, sort on the right https://mobbin.com/screens/882ae959-eade-4c9d-8bb6-30722390f2dd
  ADOPT Programa, schedule — thumbnail rows with material and dimension columns; use for Studio / Spaces piece lists https://mobbin.com/screens/d5a45ee9-2252-470d-b41c-bd7525dcbf59
  REFUSE Walmart, search results — badges, chips and a filter rail competing with the product https://mobbin.com/screens/3324dd35-0605-444c-83e9-165b163052ed
  REFUSE Amazon, search results — sponsored rows and star ratings as the main signal https://mobbin.com/screens/a4935a0f-869e-4fca-8b92-05c1d964e898
 Checkout
  ADOPT Apple, checkout review — sections split by hairlines, a Change link per section, a lot of white https://mobbin.com/screens/34913073-39e7-408f-9f1b-827dee14ce47
  ADOPT Uber Eats, checkout — two columns of rounded cards, full-width dark primary button, order total card on the right https://mobbin.com/screens/12575712-adec-4c9b-b208-58e290e44e56
  ADOPT HubSpot, checkout — summary column that stays beside the form https://mobbin.com/screens/3edc8bb7-d454-48b3-b364-2d1098a191a8
  REFUSE Amazon, secure checkout — dense legal copy inside the flow https://mobbin.com/screens/77d5799f-c8ac-4df9-b91e-105018fbfc87
 Orders / Track / Account
  ADOPT Selfridges, order detail — account side nav, a status/total/date strip, delivery details in a four-column grid https://mobbin.com/screens/b8be453c-f842-4306-981d-fbccf00e27a5
  ADOPT Hims, orders — one rounded card per order with a status band https://mobbin.com/screens/aca01dde-d55c-451a-a700-ae5641790d70
  ADOPT Faire, orders — status and date filters as pills, search on the right https://mobbin.com/screens/ab5baf37-7bdc-4fd0-a998-c1681fff4b5c
  ADOPT Walmart, order detail — four-step delivery tracker; use on /track https://mobbin.com/screens/5e065c4f-8fe4-46df-a389-b617f9e11ef5
  REFUSE Amazon, order details — recommendations under a receipt https://mobbin.com/screens/6309922d-c443-4bb4-be93-1aa9895f8e3d
 Still to pull with the Mobbin MCP (search_screens / search_flows) before those screens start: sign-in and sign-up, search results empty state, wishlist, inbox and conversation, consultation booking and call, notifications, returns, 3D configurator, room planner, and every screen again on platform ios for the mobile app.

SUBAGENTS (one lane = one subagent = one evidence file; define them in .claude/agents/*.md; the orchestrator plans, assigns and integrates and never implements; reviewers get the diff and one skill and never review their own work)
 ui-orchestrator — everything-claude-code orchestrate + checkpoint
 ui-tokens (D7, E12) — radius, colour roles, shadows, focus ring in packages/theme; contrast proof
 ui-kit-controls (D7, E12) — Button, LinkButton, IconButton, AuthProviderButton, TextField, Textarea, Select family, Checkbox, Switch, Slider, SegmentedControl, SearchBar, FormField, FieldGroup, CalendarDatePicker
 ui-kit-surfaces (D7, E10) — Card, EditorialCard, Image, Photo, Lightbox, Dialog family, BottomSheet, Menu, Tooltip, Toast, Banner, DataTable, List, Pagination, EmptyState, ErrorMessage, LoadingSkeleton, TabBar, Toolbar, bento/, cards/, layout/
 ui-web-shop (D1, D2, E11) — home, shop, search, products/[slug], configure, showroom, wishlist
 ui-web-purchase (D2, E11) — bag, checkout, confirm-order, orders, track, returns
 ui-web-account (D2, E11) — every account/* route, inbox, notifications, consultations, spaces
 ui-mobile (E1, D2) — the apps/mobile routes, same screens through packages/app
 ui-dashboard (D7, E11) — apps/admin-vite and packages/payload/src/admin on the kit
 ui-copy (D8) — COPY.md and every 04-copy.md
 ui-art (D1) — algorithmic-art motif family
 ui-docs (E19) — DESIGN_SYSTEM.md, COMPONENTS.md, internal/skills/README.md, SKILLS.md
 Reviewers: review-design (Taste Skill + audit-ai-design-slop) · review-a11y (design:accessibility-review) · review-slop (no-ai-slop) · review-semantic (verify-semantic-ui, strict) · review-perf (Callstack) · review-code (/code-review)
 Handoff file docs/evidence/ui-pass/<lane>.md: brief, sources read (file + symbol), skills ledger, changes, commands and results, screenshots, NOT VERIFIED items, open questions. A handoff with a section missing is returned, not patched.

WAVES (separate PRs; no merge without the sign-off chain and the reviewers)
 W0 Baseline and setup. Vendor the three new packs. Reproduce pnpm install --frozen-lockfile, typecheck, lint, test, verify:semantic-ui and record pass/fail honestly. If a check is red, trace the cause and fix it; do not just re-run it. Capture BEFORE screenshots of every route and every Storybook story. Write docs/design/ui-pass/CHECKLIST.md (below). Run Mobbin for the screens still missing.
 W1 Tokens. Decisions 2 and 4. Three role maps on real screens, one chosen, contrast proven, DESIGN_SYSTEM.md updated in the same PR.
 W2 Kit. Decisions 1, 3, 5 across every component in INVENTORY B. Every component gets Storybook stories for each variant, size and state in light and dark, and its docs/COMPONENTS.md entry. API changes are typed first with two compiling call sites.
 W3 Storefront web, three subagents in parallel, the eight-step sequence per screen.
 W4 Mobile, same screens, plus the navigation spec already agreed (drawer from the left, rail on the right, bottom tabs on compact phones).
 W5 Dashboard. Decision 6. Sign-in, overview, collection list, document edit, media, globals, account, plus every custom widget and field in packages/payload/src/admin.
 W6 Copy and art. COPY.md becomes the string source; motif family lands.
 W7 Full check. AFTER screenshots of everything, checklist complete, critique re-run against Mobbin, docs final.

INVENTORY A — every page (each one designed and checked; none skipped because it is behind sign-in — seed a user and capture the signed-in and populated states)
 Web, apps/web/app/(shell): / · /home · /shop · /search · /products/[slug] · /products/[slug]/configure · /showroom · /showroom/[slug] · /wishlist · /bag · /checkout · /checkout/confirm-order · /orders · /orders/[id] · /track · /returns · /account · /account/sign-in · /account/sign-up · /account/forgot-password · /account/reset-password · /account/verify-email · /account/privacy · /account/membership · /account/membership/plans · /account/square · /inbox · /inbox/[id] · /notifications · /consultations · /consultations/[id]/call · /spaces · /spaces/[id] · /labs · /native · /hybrid · /game · /immersive · not-found and error states
 Web labs: /labs/directions/[direction] · …/bag · …/products/[slug]
 Mobile, apps/mobile/app: (tabs)/home · shop · bag · wishlist · spaces, spaces/[id], spaces/measure · every account/* · checkout, checkout/confirm-order · consultations, consultations/[id]/call · inbox, inbox/[id] · notifications · orders, orders/[id] · products/[slug], /ar, /configure · returns · search · showroom, showroom/[slug] · track · game · hybrid · immersive · native · +not-found
 Shell: masthead, drawer, rail, tab bar, footer, consent dock, skip link, back-to-top
 Dashboard, apps/admin-vite: sign-in, overview, collection list, document edit, media, globals, account, and each custom component in packages/payload/src/admin
INVENTORY B — every component (packages/ui; generate the authoritative list from the folder, this is the list at d4876ef)
 AuthProviderButton Avatar Badge Banner BottomSheet Button CalendarDatePicker CalendarMonthGrid Card Checkbox Checklist Collapsible ConfirmDestructive CopyButton DataTable Dialog DropZone EditorialCard EmptyState ErrorMessage FieldGroup FilterBar FormField Heading IconButton Image KeyValueList Lightbox LinkButton List LoadingSkeleton MaskedValue Menu Modal NotificationPreview Pagination Photo PlainSelect ResponsiveDialog SearchBar SegmentedControl Select SemanticSelect Slider StatusRow Switch TabBar TabBarAccessory Text TextField Textarea Timestamp Toast ToastCard Toolbar Tooltip VirtualList VisualSelect YearGrid
 plus the folders adaptive-panes, admin, audio, backgrounds, bento, cards, charts, elements, floor-plan, html, layout, primitives, progress, scheduling, text-effects. neon/, cursors/, future/ and gpu/ are labs-only after this pass: confirm no ATELIER route imports them.

THE CHECKLIST (docs/design/ui-pass/CHECKLIST.md — this is what "checked" means)
 One row per page × {390, 768, 1440} × {light, dark}, and one row per component × variant × state. Columns: radius from tokens · colour roles correct, one CTA · type scale · spacing on the grid · images rounded, right aspect ratio, no layout shift · empty / loading / error / populated / signed-out states · copy matches COPY.md · keyboard and focus ring · contrast AA · reduced motion · semantic landmarks · before and after screenshot paths · PASS / FAIL / NOT VERIFIED. NOT VERIFIED is allowed only with the reason; it is never written as PASS.

GATES (all must pass before a wave closes)
 • pnpm install --frozen-lockfile · pnpm typecheck (tsc --noEmit) · pnpm lint · pnpm test · pnpm verify:routes · pnpm verify:semantic-ui in strict mode with zero findings in apps/web, packages/app, apps/admin-vite and packages/payload/src/admin · pnpm build:web
 • Radius gate (add it to tooling/, wire it into `pnpm check`): no `rounded-none`, no `rounded-[…]` arbitrary value, no `rounded-full` outside Avatar, Switch, status dot and loader, no radius above 0.625rem, no inline borderRadius and no `border-radius` in CSS outside packages/theme and packages/ui; no ATELIER route importing packages/ui/neon
 • Colour gate: no hex literal outside packages/theme; packages/theme contrast tests green in both schemes
 • Playwright sweep (playwright 1.65.1 is already a devDependency) of every web and dashboard route at 390, 768 and 1440 in light and dark, signed-out and signed-in, screenshots stored under docs/evidence/ui-pass/visual/{before,after}
 • Storybook builds and has a story for every component state
 • No Shop or Search bundle regression against 251,134 / 251,151 bytes gzip without a recorded reason
 • No GSAP or Lenis import outside Kinetrell's web adapter; no bare useState / useReducer
 • no-ai-slop and audit-ai-design-slop: zero open findings

FINAL REPORT
 Branch and PR URLs only if actually created · the completed checklist with counts of PASS / FAIL / NOT VERIFIED · token diff (old → new) · component API changes with compiled call sites · before/after pairs for Home, Shop, Product, Bag, Checkout, Account, dashboard overview and dashboard edit · the skills ledger and the subagent run plan actually executed · every command run with its real result · what is still not verified and why.

NO GUESSING. NO AI SLOP. NO SQUARE CORNERS AND NO PILLS LEFT ON ATELIER. EVERY PAGE AND EVERY COMPONENT CHECKED.
=====================================================================
```

## Sources

- Repo and files cited above: https://github.com/mikevocalz/universal-spatial-starter
- Meng To's skills: https://github.com/MengTo/Skills
- Taste Skill: https://github.com/Leonxlnx/taste-skill
- Algorithmic Art: https://github.com/anthropics/skills/tree/main/skills/algorithmic-art
- No AI Slop: https://github.com/petergyang/no-ai-slop
- Mobbin: https://mobbin.com/ (screen links inline in the prompt)
