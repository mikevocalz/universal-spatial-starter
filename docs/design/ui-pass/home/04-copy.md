# Home: copy

Skill: `design:ux-copy` (loaded), then `no-ai-slop`. Voice rules: short, concrete, material-first, sentence case, no exclamation marks, no "elevate", "seamless" or "curated".

## Where the words live

- **Payload** (`pages` document `home`, seeded by `packages/payload/src/seed/content.ts` from `homeCopy`): hero heading, body, image alt and action; B1 bento heading, module titles, bodies, alts and actions; `productRail` heading; `cta` block heading, body and action. A merchant edits these in Payload; the seed only writes them once.
- **Copy deck** `packages/app/storefront/copy/home.ts` (`homeCopy`) and `packages/app/content/copy.ts` (`contentCopy`): every string the screen itself owns.
- **Catalog data**, not copy: product titles, collections, prices, material names.

## Strings on screen

| Where | Source | Key | Text |
|---|---|---|---|
| Swatch rail label and eyebrow | deck | `homeCopy.materialsHeading` | Start with the material |
| Featured H2 while filtered | deck | `homeCopy.materialsShowing` + material | Pieces in ivory bouclé |
| Clear filter | deck | `homeCopy.materialsClear` | Show every piece |
| Card price prefix | deck | `homeCopy.fromPrefix` | From |
| Hero action (old seed label mapped) | deck | `homeCopy.heroAction` when label = `previousSeedHeroAction` | Explore the Arc Modular Sofa |
| No published page | deck | `homeCopy.missingHeading` / `missingBody` | Atelier / The latest edit is not published yet. |
| Featured pieces failed | deck | `homeCopy.featuredFailed` / `featuredRetry` | Some featured pieces did not load. / Load them again |
| Exits | deck | `homeCopy.shopAction` / `showroomAction` | Shop furniture / Visit the showroom |
| Skeleton label | deck | `contentCopy.loading` | Loading the shop |
| Load failed | deck | `contentCopy.loadFailedHeading` / `loadFailedBody` / `retry` | The shop did not load / Check your connection and try again. Your bag is kept on this device. / Try again |
| Hero H1, body, action | Payload | `hero.heading`, `hero.body`, `hero.action.label` | seeded: Furniture made to stay / Sofas, tables and lamps in oak, walnut, travertine and wool, built to order and delivered to the room. / Explore the Arc Modular Sofa |
| B1 bento | Payload | `layout[bento]` | seeded from `homeCopy.b1` (From the collections; Soft Forms; Ivory bouclé; Walnut Line; Drift Daybed; Travertine Studio) |
| Featured rail heading | Payload | `layout[productRail].heading` | seeded: Six pieces to start with |
| Service block | Payload | `layout[cta]` | seeded: Delivered to the room / `homeCopy.serviceBody` / Visit the showroom |

## Changed in W3

| Before | After |
|---|---|
| Some featured pieces couldn’t load. | Some featured pieces did not load. |
| Retry featured pieces | Load them again |
| Inline `Atelier`, `The latest edit is not published yet.`, `Shop furniture`, `Visit the showroom` | Same words, now `homeCopy` keys |

## Voice check

Passes: sentence case throughout, no exclamation marks, no banned words, every action names its destination.

Findings:
- `homeCopy.missingHeading` is "Atelier"; the brand is "ATELIER" everywhere else (`navigationCopy.brand`).
- The seeded `cta` action label "Visit the showroom" is a literal in `seed/content.ts` line 263, not `homeCopy.showroomAction`, so the two can drift.
