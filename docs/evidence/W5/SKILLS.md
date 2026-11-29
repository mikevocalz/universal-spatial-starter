# W5 skills ledger

Format: `docs/spec/prompts/SKILLS.md` §L. "Loaded" means the skill was invoked through the Skill tool in the session that did the work.

| Skill | Loaded from | Applied to | Artifact |
| --- | --- | --- | --- |
| `payload` | `~/.claude/skills/payload` | Drafts with autosave and scheduled publish instead of a hand-rolled status on pages and products; `overrideAccess: false` with the user on every Local API call made for a person (the staged commit); field hooks for the virtual scale check; `req` threaded through nested reads | `packages/payload/src/collections/*.ts`, `models/endpoints.ts` |
| `product-decisions` | `~/.claude/skills/product-decisions` | The Medusa boundary, the block set, client reads, size presets, the bundled-photo key, the console deferral, the Ordering panel, roles | `DECISIONS.md` D1 to D10 |
| `frontend-design` | `frontend-design` plugin 1.1.1 | The Shop and product screens keep the W1 Index direction's type and spacing (Archivo display, the sans for reading, one CTA tone) rather than a new look | `packages/app/content/PageSections.tsx`, `screens/roots/ProductScreen.tsx` |
| `ux-heuristics-review` | `~/.claude/skills/ux-heuristics-review` | H1: loading skeleton matching the hero and bento bands; H9: "did not load" with Try again, separate from "nothing published"; H5: the bento refused at save with the rule's sentence; H3: the product-missing state links back to the shop | `content/states.tsx`, `blocks/index.ts` |
| `expo:expo-router` | `expo` plugin 1.13.9 | `products/[slug]` as a root stack screen titled from the registry; `useLocalSearchParams` for the handle; no components in `app/` | `apps/mobile/app/products/[slug].tsx` |
| `no-ai-slop` | `~/.claude/skills/no-ai-slop` | Commit messages, PR body, this folder, interface copy in `content/copy.ts` | `docs/evidence/W5/`, PR body |
| `verification-before-completion` | `~/.claude/skills/verification-before-completion` | Gate exit codes read from their logs; device rows marked NOT VERIFIED | `INVENTORY.md`, `DEVICES.md`, PR body |
