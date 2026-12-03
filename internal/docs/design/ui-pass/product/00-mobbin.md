# Product: Mobbin references

Routes: web `/products/[slug]`, mobile `products/[slug]`. W3 covers the web body (`WebProductBody`); the native body in the same file is W4.

Source sheet: `docs/design/mobbin/product-page.md` (Mobbin MCP `search_screens`, iOS, 2026-11-28; six links re-probed 2026-12-02, all 200). The spec's MOBBIN REFERENCES block lists `product-page.md` among sheets to re-check, with no new product rows. Links copied as written. Structure only.

## Adopted

| App | Link | Pattern | What W3 built from it |
|---|---|---|---|
| Crate & Barrel (collection card) | https://mobbin.com/screens/90ba0df2-eb6c-443e-8525-0ba300af91e2?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Swatch strip directly under the photo | Thumbnail row under the lead photo as `SWATCH_CHIP` chips (`w-16 md:w-20`); the chosen cloth rides on the photo as a `SWATCH_CHIP` sample (`absolute bottom-4 right-4`) |
| Crate & Barrel (PDP) | https://mobbin.com/screens/f0e80509-2f82-46e5-80d1-028a89f954a6?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Thumbnail row; actions next to the gallery | Gallery thumbnails select the lead image; the lead photo opens the `Lightbox` (new in W3). Its quantity stepper and promo ticker are refused: the bag line is always quantity 1 |
| Apple Store | https://mobbin.com/screens/e3e050cb-11eb-40c4-8359-bcb945bae9e7?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | The chosen variant stays named while viewing | `productCopy.swatchNote(material)` under the gallery names the selected cloth in a polite live region |
| Doji | https://mobbin.com/screens/9b09614d-8d70-44df-8f61-3eb03144225a?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | A $3,000+ price shown plainly under the name, no badges | `PriceLine`: `text-2xl tabular-nums lining-nums`, the Medusa price for the chosen variant, no strike or badge |

## Refused

| App | Link | Pattern refused |
|---|---|---|
| Faire Wholesale | https://mobbin.com/screens/2b45c43d-d029-417f-b7d6-c0bff78c2e52?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | MSRP comparison, "Top 5% reordered" badge |
| ZARA | https://mobbin.com/screens/61a24089-f329-4527-befe-e281c5ac5423?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "Few items left", struck price with "-40%" |

`StockLine` says "Last one in stock" when Medusa reports one; that is inventory fact, not scarcity copy, and it never shows a count.

## Not built from the adopted set

- Crate & Barrel's "View In My Room" pill on the image: the web body has no AR entry (AR is native, W4); the 3D model sits in its own section below.
- Doji's paired equal actions: the page keeps one solid action (Add to bag); save is a text toggle.
