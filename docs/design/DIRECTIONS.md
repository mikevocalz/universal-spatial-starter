# Three directions and the pick

Each direction is a real Next.js route behind the `labs` flag, rendered with the asset pack's photographs and the seed catalog:

| Route | Screen |
| --- | --- |
| `/labs/directions/<plinth\|evening\|index>` | Storefront home |
| `/labs/directions/<id>/products/<slug>` | Product page (six lead products) |
| `/labs/directions/<id>/bag` | Bag, priced by a server action (`apps/web/app/labs/directions/[direction]/bag/actions.ts`) |
| `/labs/directions/<id>/checkout` | Checkout, added in the UI pass W1 for the colour role maps |

Run them with `ATELIER_LABS=1` on a production build, or in development where `labs` is on. The tokens are `directions` in `packages/theme/tokens.ts` (emitted as `dir-*` utilities scoped by `[data-direction]`); the screens are in `packages/app/screens/labs/directions/`. Captures: `docs/evidence/W1/directions/<id>-<screen>-<desktop-1440|web-320>.png`, made by `node tooling/shoot-directions.mjs` in Playwright Chromium.

## The three

| | Plinth | Evening | Index |
| --- | --- | --- | --- |
| Concept | A gallery where every piece stands on its own plinth | The showroom at seven in the evening, lamps on, one client inside | A material library: you choose the cloth first and the furniture follows |
| Ground | Limewash `#ECE6DC` | Espresso `#1A1512` (dark) | Cool travertine `#F3F2EE` |
| Type | Bodoni Moda display, Jost text | Hanken Grotesk only, weight carries hierarchy | Archivo only, expanded width for display |
| Accent | Brushed brass | Cognac | Sage wool |
| Grammar | Scroll story | Poster: rooms lead, type sits on the photo | Catalogue: the material rail indexes the products |
| Depth move | A raised plate crosses the bottom of each packshot | Scrimmed type over full-bleed rooms | The material band crosses the hero; the chosen swatch crosses the packshot |
| Signature | None distinct | None distinct | Material rail filters the grid; the chip follows the choice to the bag |

All three passed WCAG AA on every text pair (`packages/theme/directions.test.ts`) and scored 100 on Lighthouse accessibility.

## Decision (product-decisions skill)

| Direction | Disposition | Why |
| --- | --- | --- |
| **Index** | **BUILD** | Its signature runs on data that exists end to end: all 50 seed products carry `materialOptions`, all ten swatch tiles are in the bundle, and the choice travels into the bag line the server prices. It answers the first research need (see the cloth up close, named) on the first screen. It works in light and dark with one family. An independent critic ranked it first (creativity 7, the only score above 6). |
| Plinth | STRIKE | It lands on the generated-design default for this brief (cream ground, Didone headline, brass/terracotta accent) and three rut items in the skill's finish list. The critic ranked it last: "nothing … would be remembered tomorrow". |
| Evening | STRIKE | Strongest photography, but dark-first contradicts decision 12 (system theme, light and dark both polished) and the fixed daylight art direction. Structurally a hero-plus-cards template. |

Merged into Index from the others: Evening's room-led lifestyle card becomes the B1 dominant module (STORE-CONTRACT.md §5); Plinth's raised plate crossing a photograph becomes the material band crossing the home hero.

W1 part 3 moved `semantic` to Index's palette in light and dark and deleted `Plinth.tsx`, `Evening.tsx`, the direction token sets and their fonts. The `/labs/directions/index` routes now render on the app's own tokens; the struck directions live on in their captures.

## Rounds

- Round 1: all three directions, critic scores and defects in `docs/design/CRITIQUE.md`.
- Round 2 (Index only): a room on the first screen with the material band crossing it; all ten materials visible at 1440 and a scroll peek on phones; product page reordered on compact (packshot, title, price, materials, add, specs, then the room); a caption on the swatch chip; bag thumbnail keeps its chip at 320; subtotal in the text face; disabled checkout drawn as a muted outline on the white summary panel at 6.67:1.

## UI pass W1: colour role maps

The route now also takes `ink`, `sage` and `walnut`: the Index screens with one of the three colour role maps scoped over the page. The comparison and the pick (ink) are in `docs/design/ui-pass/ROLE-MAPS.md`.
