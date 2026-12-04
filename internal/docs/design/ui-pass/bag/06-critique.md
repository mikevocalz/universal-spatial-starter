# Bag: critique

Method: `design:design-critique` format, with the 15-line store critique and jury gate from `atelier-designer-pro` `references/critique.md`. One critic subagent kept across rounds; it saw the captures, the brief, the store contract and the code, not the designer's reasoning. Mobbin re-check: the adopted structures in `00-mobbin.md` were compared against the captures in each round.

## Jury (whole purchase flow, scored by the critic)

| Round | Design | Usability | Creativity | Content | Gate |
|---|---|---|---|---|---|
| 1 | 6 | 6 | 4 | 6 | not passed |
| 2 | 6 | 7 | 4 | 7 | not passed |
| 3 | 7 | 8 | 5 | 8 | not passed (Design and Creativity under 8) |

15 lines, round 3: PASS 1 (bag only), 5, 6, 8 (no placeholder left; provenance rows not checked), 9 (bag carry-through only), 10; NOT VERIFIED 4, 14, 15; FAIL 2 (shell footer and eyebrow), 3 (phone bag action lands below the 844 px first viewport), 7 (kit `Timeline` accent ring), 11 (strings in TS modules until W5/W6), 12 (loading, failed load, offline, white-glove unavailable, payment failed not captured), 13 (320, foldable, native not shot). The critic no longer disputes any decline, Tax included.

15 lines, round 2: PASS 5 (price), 6 (typography), 10 (bento, none); NOT VERIFIED 4 (product page, out of scope), 14 (web vitals, not measured), 15 (platform truth: browser only); FAIL 1, 2, 3, 7, 8, 9, 11, 12, 13. Line 2 (paper ground, footer aphorism, letter-spaced eyebrow) and the footer belong to the shell; line 13 needs 320, foldable and native shots this lane did not take.

## Findings for this screen

| # | Finding (round) | Severity | Owner | Disposition |
|---|---|---|---|---|
| 1 | Material carried as grey text only, no swatch on the line (r1, r2) | Major | ui-web-purchase | Fixed in round 3: swatch chip crossing the packshot, name from `MATERIALS` |
| 2 | "Pieces total" says nothing about what it excludes (r1) | Minor | ui-web-purchase | Fixed: "Total before delivery and tax" |
| 3 | Delivery note orphans "code" at 390 (r2) | Minor | ui-web-purchase | Fixed: "Priced at checkout" |
| 4 | Multi-quantity lines show only the line total (r2) | Minor | ui-web-purchase | Fixed: "<unit price> each" from Medusa `unit_price` |
| 5 | One plane, no float (STORE-CONTRACT §8) (r1, r2) | Major | ui-web-purchase | Partly: the swatch chip is the float; the bag stays a single column of lines and a summary card |
| 6 | Motif repeated on every empty state (r1) | Minor | ui-art (W6) | Kept: placement fixed by `MOTIF.md` |

## Round 3 asks not built in this lane

| Ask | Raises | Why not here |
|---|---|---|
| One 24 px swatch chip size everywhere, bag thumbnails 112 px wide | Design | Lane time ran out after round 3; small change in `parts.tsx` `LineThumbnail`, next pass |
| Sticky bottom bar with total and "Continue to checkout" on the phone bag | Usability, line 3 | Needs a sticky footer inside `StorefrontPage`'s scroll view on native and web; next pass |
| Confirmation opens on a sample-book card: chosen swatch large beside the packshot, tracker as "What happens next" | Creativity | A new composition, not a consistency fix; handed to W6 with the copy |
| Strings into Payload `bag` and `checkout` globals | Content, line 11 | W5/W6 (DECISIONS) |
