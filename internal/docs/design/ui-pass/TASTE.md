# Taste: ATELIER's design language and dial settings

UI pass W6, lane `ui-art` (D1). Method: the vendored Taste Skill (`skills/taste-skill/SKILL.md`, tasteskill 2.5.1 at upstream `952435f`) read with `references/system.md`, `layout-v4.md` and `motion.md`; the everything-claude-code `ecc:taste` skill was also loaded, and is not used below: it encodes an angelcore music-video grade that has nothing to do with a furniture store.

The spec asks for three dials, VARIANCE, MOTION and DENSITY, set for the storefront and for the dashboard. tasteskill 2.5.1 no longer names dials; it deals the same decisions as levers on the page (`data-type`, `data-radius`, `data-buttons`, `data-motion`, one section per screen, words per screen). Each dial below is on a 1 to 10 scale, with the skill lever it stands for and the repo fact that sets it.

## The inferred design language

Read from what is merged at `72159e9`, not from a mood board:

- **The kind.** tasteskill's first-line rule: a physical product sold online is page type `product`, site-kind `other`. That puts ATELIER on the photographs-lead path: no shader effects, no CSS grounds, no dark hero, one brand band at most, colour from the photographs. The Index direction (`docs/design/DIRECTIONS.md`) already made the same call by striking Evening, the one dark-first direction.
- **The feeling.** "Choosing the cloth feels like being handed the sample book" (`docs/design/BRIEF.md`). The material is the hero: the rail of ten swatch photographs crosses the home hero, the chosen cloth rides as a chip onto the packshot and into the bag line.
- **Colour.** The ink map (`docs/design/ui-pass/ROLE-MAPS.md`, `roleMaps.ink` in `packages/theme/tokens.ts`): paper `bg`, white `surface-raised`, stone `surface-sunken`, ink text, ink as the one CTA fill, sage only for selection and focus, a grey `structure` for rules. tasteskill asks for an interface that is 90 to 95% neutral with one near-black ink and one accent; the ink map is that, and it was chosen for the reason tasteskill gives: the CTA never collides with a material in the catalog.
- **Type.** Archivo at two widths (`packages/assets/index.ts` `fonts`): one family, expanded width for display. tasteskill allows two families at most; one is enough because the photographs carry the texture.
- **Shape.** Decision 2: controls at 8px, media and surfaces at 10px, nothing above 10px, no pills. That is tasteskill's `data-radius="sharp"` band (4/6/8) stretched by 2px at the top. Square corners were the old kit's signature (F1); rounded is now the default, the corner cut a labs-only opt-in.
- **Ornament.** None in the interface. The one drawn element is the Plainsawn motif (`MOTIF.md`): grain lines in the `structure` grey, on empty states and the five places listed there, never behind a product photograph.

## Storefront

| Dial | Setting | Lever | Why |
|---|---|---|---|
| VARIANCE | **4** | dealt compositions, one structure per section, equal edges | The product grid, bag and checkout stay regular: the shopper compares price and size across tiles, and a moving grid makes that comparison harder. Variance lives in two places only: the home hero, where the material band crosses the room photograph (the Plinth plate move kept from W1), and the B1 dominant module on home and showroom (`docs/design/STORE-CONTRACT.md` §5). Above 4 the grid starts moving, which the sample-book feeling does not want. |
| MOTION | **3** | `data-motion` hover layer, one hero entrance, dealt moments | tasteskill's product path: the hero enters once, a linked photograph zooms 1.02 inside its frame, a card lifts 2px, buttons step and press, nothing tilts or loops. Every one ships as a Kinetrell recipe (decision 7), and under reduced motion everything rests. A swatch change is a state change with a cross-fade on the packshot, not choreography. Higher settings bring scroll theatre, which the brief's shopper (one hand, a $3,000 decision) does not need. |
| DENSITY | **3** | one section per screen, words per screen, photographs per screen | Photographs lead (two or more a screen on a product page, per the skill's product rule), with paper around them. Facts stay dense where a buyer needs them: dimensions in centimetres, the material name, the server price, delivery and returns lines on the product page and bag. Density is low on the page and exact in the spec table. |

## Dashboard

| Dial | Setting | Lever | Why |
|---|---|---|---|
| VARIANCE | **2** | one structure repeated | An operator returns to the same tables every day. The Mobbin set already picked (Squarespace products, Shopify orders, Webflow CMS) is a metric strip over one quiet table with one primary action top right; the dashboard follows it on every collection. The only variance is the sign-in panel, which carries the `sign-in` motif. |
| MOTION | **1** | state feedback only | Motion reports state: a row saved, a toast arriving, a sheet opening. No entrance, no hover zoom on thumbnails, no moments. Reduced motion turns even that to instant. |
| DENSITY | **6** | rows per screen | Shopify's orders table is the spec's stated upper limit ("row density as the upper limit"). Rows at the kit's `md` control height (44px, `CONTROL_HEIGHT` in `packages/ui/control-look.ts`), a metric strip of three to four figures, filters in one row. Denser than the storefront by design, never denser than that table. |

## What this does not set

The dials describe intent for W3 (storefront), W4 (mobile) and W5 (dashboard). They change no token and no component. A lane that departs from a setting records why in `docs/evidence/ui-pass/DECISIONS.md`.
