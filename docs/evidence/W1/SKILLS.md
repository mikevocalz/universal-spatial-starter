# W1 skills ledger (part a: the design bar)

Format: `docs/spec/prompts/SKILLS.md` §L. "Loaded" means the skill was invoked through the Skill tool in the session that did the work. Covers W1 items 1 to 6.

| Skill | Loaded from | Applied to | Artifact |
| --- | --- | --- | --- |
| `web-designer-pro` | `~/.claude/skills/web-designer-pro` (private pack, not committed) | The method: three directions on real screens, shoot, critic, rounds | `atelier-designer-pro` (below) and every file in `docs/design/` |
| `atelier-designer-pro` | `~/.claude/skills/atelier-designer-pro` (tailored in W1 item 1; not committed) | Store discovery, brief, three directions, store contract, device matrix, 15-line critique | `docs/design/{BRIEF,DIRECTIONS,STORE-CONTRACT,DEVICE-MATRIX,CRITIQUE}.md`. The critic loaded it for `references/critique.md` |
| `design:user-research` | Claude plugin bundle (loaded by the research subagent) | Storefront home, product page, bag | `docs/design/research/{storefront-home,product-page,bag}.md` (desk research; each file says so) |
| `mobbin-pass` | Local skill (loaded by the research subagent), Mobbin MCP `search_screens` | Same three screens | `docs/design/mobbin/{storefront-home,product-page,bag}.md`: 6 references each, TAKE or REJECT with a reason, URLs as the MCP returned them |
| `design:design-handoff` | Claude plugin bundle | Product page and bag | The handoff spec is `docs/design/STORE-CONTRACT.md` (anatomy, price, swatches, ratios, states, motion storyboards, layering) with breakpoints in `DEVICE-MATRIX.md` |
| `design:design-system` | Claude plugin bundle (W1 part 3; also loaded by the bento subagent for part 4) | `semantic`, `atelier`, `fontFamilies` and `typeRamp` in `packages/theme/tokens.ts`; the starter shell's colour classes | `docs/DESIGN_SYSTEM.md` (roles, families, price and numeral spec), `docs/design/CONTRAST.md` (both schemes, regenerated from the registry) |
| `design:ux-copy` | Claude plugin bundle | Home, product page and bag strings | `docs/design/COPY.md`, `packages/app/storefront/copy.ts` |
| `design:accessibility-review` | Claude plugin bundle | Index home, product page, bag | `docs/design/ACCESSIBILITY.md` (Lighthouse 100, keyboard walk, contrast table; VoiceOver and TalkBack NOT VERIFIED) |
| `design:design-critique` | Claude plugin bundle (loaded by the critic subagent) | All 18 captures in round 1, Index in round 2 | `docs/design/CRITIQUE.md` |
| `frontend-design` | Claude plugin `frontend-design` 1.1.1 | The three directions' type, colour and layout plans | `packages/app/screens/labs/directions/*.tsx` |
| `impeccable` | `~/.claude/skills/impeccable` (v4.8.0; the repo also vendors `skills/impeccable`) | Index screens, `storefront/parts.tsx`, `ui/Photo.tsx` | `impeccable context` (no PRODUCT.md yet; scoped work proceeds on code) and `impeccable detect --json`: no findings. Round 2 layout changes in `docs/design/DIRECTIONS.md`; motion belongs to W1b |
| `product-decisions` | Local skill | The pick: BUILD Index, STRIKE Plinth and Evening; also the cut of dead links (consultations, AR, checkout) | `docs/design/DIRECTIONS.md` "Decision", `docs/design/COPY.md` "Removed on purpose" |
| `systematic-debugging` | Local skill | LCP above the gate | `docs/evidence/W1/PERF.md` "Why LCP fails, traced" (four steps, one change each) |
| `no-ai-slop` | Local skill (also loaded by both subagents) | Every doc, commit message and PR body | The files above |
| `verification-before-completion` | Local skill | Gate claims in PR bodies and the final report | PR bodies; `docs/evidence/W1/PERF.md`, `DEVICES.md` |
| `tdd-workflow` | Local skill (loaded by the bento subagent) | `packages/ui/bento/rules.ts` and the placement rule | `packages/ui/bento/rules.test.ts` (16 tests), `placement.test.ts` (6 tests, red-green proof in `docs/evidence/W1/REVIEW.md`) |
