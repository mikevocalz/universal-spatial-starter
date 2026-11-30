# M6 skills ledger

Format: `docs/spec/prompts/SKILLS.md` §L. "Loaded" means the skill was invoked through the Skill tool in the session that did the work.

| Skill | Applied to | Artifact |
| --- | --- | --- |
| `no-ai-slop` | Code comments, admin copy, commit message, PR body, this folder | `docs/evidence/M6/`, `packages/payload/src/admin/OptionValueSelect.tsx` |
| `verification-before-completion` | Each PASS in `REVIEW.md` is a command run in this session with its exit code read | `REVIEW.md` |
| `threejs-skill-router` | Routed the configurator change: no new visual system, only a per-slot texture swap on the existing scene. Kept the swap keyed on a slot signature so a fabric change retextures without reloading the GLB | `packages/commerce/storefront/spatial.ts` `slotTexturesForVariant` |
| `anthropic-skills:viroreact-scene-composition` | Checked that M6 adds no scene nodes; AR placement keeps W7's composition and only receives the material for the picked variant | `HANDOFF-TESTS.md` D3 |
| `ux-heuristics-review` | Pass over the mapping screen and the room-to-bag result | `REVIEW.md`, "Heuristics" |

## Not loaded

| Item | Why | Status |
| --- | --- | --- |
| `viroreact-*` beyond scene composition | M6 changes no Viro scene; W7 owns `ProductARScene` | not needed for this diff |
| Medusa docs MCP | Not connected here. `addToCartWorkflow` input shape taken from its existing use in `apps/medusa/src/identity/cart.ts` | cited in code |
