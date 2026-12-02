# Home: critique (06)

Critic: one `general-purpose` agent continued across both rounds, briefed per `~/.claude/skills/atelier-designer-pro/references/critique.md` §3 (captures, brief, contract, rubric; not the reasoning). Fallback heuristics: NN/g. Browser renders only; nothing here is device evidence.

## Jury gate

| Criterion | Round 1 | Round 2 | Biggest raise named by the critic |
|---|---|---|---|
| Design | 5 | 5 | Render the material rail across the Home hero (needs the seeded Home page's empty `productRail` block filled) |
| Usability | 5 | 6 | At 390, bring price and Add to bag into the first screen of the product page |
| Creativity | 4 | 4 | The material chip on the packshot following the chosen row (contract signature, Kinetrell lane) |
| Content | 6 | 6 | Immersive in shopper words, strings in Payload |

Gate not passed after two rounds (all four must reach 8). Lines after round 2: PASS 10 (bento), 15 (platform truth); NOT VERIFIED 5 (price figures not measured), 6 (type sizes not measured), 13 (no 320 or foldable captures), 14 (no throttled vitals trace); FAIL 1, 2, 3, 4, 7, 8, 9, 11, 12.

What the critic credited: the sage CTA fill gone (solid ink CTA), consistent radii, mono uppercase eyebrows gone, the hero card overlapping the photo, the Lightbox, product material rows with real swatch photos, the footer line, one noun for saving.

## Findings for this screen

| Line | Mark | Evidence | Disposition |
|---|---|---|---|
| 1 Feeling, 3 First screen | FAIL | The seeded Home page in this database has an empty `productRail`, so `MaterialIndex` (material rail, featured grid) never renders; the page falls back to `PageSections` | Seed or edit the page so the rail renders; then re-shoot (owner: content seed, W6) |
| 10 Bento | PASS | B1 spans match STORE-CONTRACT §5; photos flush in rounded cards | none |
| Stranger pass | fixed in round 2 | Orphan "Shop furniture" exit after the service block | Exits now render only when the page is missing or failed |
