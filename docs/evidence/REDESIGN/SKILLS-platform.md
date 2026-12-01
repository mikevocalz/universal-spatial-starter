# Skills ledger: platform lane

| Skill | Loaded from | Applied to | Output |
|---|---|---|---|
| `web-designer-pro` | `~/.claude/skills/web-designer-pro` (read-only, nothing copied) | The collection route's plain layout: first screen carries the photograph, the name and the piece count; real photographs and real prices only | `CollectionScreen.tsx`, left neutral for the chosen direction |
| `atelier-designer-pro` | `~/.claude/skills/atelier-designer-pro` (read-only) | Fixed facts: Medusa prices through `formatMoney`, copy from Payload or `packages/app/storefront/copy/`, bento register and its excluded places, one photo grade | Seed copy in `copy/collections.ts`, `collection.ts`, the placement test |
| `frontend-design:frontend-design` | Claude Code plugin | Kept the collection layout structural and quiet; no decoration added before the direction is chosen | `CollectionScreen.tsx` |
| `no-ai-slop` | `~/.claude/skills/no-ai-slop` | Every comment longer than a line, the decisions file, the seed copy, the commit message | `DECISIONS-platform.md`, `copy/collection.ts`, `copy/collections.ts`, `copy/not-found.ts` |
| `payload` | `~/.claude/skills/payload`; the installed `packages/payload/node_modules/payload/skills/payload/SKILL.md` (Payload 4.0.0-beta.12) read for its revalidation pattern in `reference/HOOKS.md` | Block factory, `afterChange` revalidation with the `disableRevalidate` context flag, Local API read with `overrideAccess: false`, migration from `migrate:create` | `blocks/index.ts`, `storefront/revalidate.ts`, `storefront/read.ts`, migration `20261201_032916_redesign_platform_blocks` |
| `vercel:react-best-practices` | Claude Code plugin | `server-cache-react`/`use cache` with tags for the root and collection reads, `async-parallel` (page and Medusa reads together), no `useSearchParams` on a prerendered page so the HTML keeps its content | `apps/web/app/(shell)/page.tsx`, `collections/[slug]/page.tsx`, `ProductScreen.tsx` |
| `product-decisions` | `~/.claude/skills/product-decisions` | BUILD / STRIKE / DEFER calls, six states, "nav never 404s" for the collection link | `DECISIONS-platform.md` P1 to P10 |
