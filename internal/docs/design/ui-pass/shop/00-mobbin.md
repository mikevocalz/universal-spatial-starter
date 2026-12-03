# Shop: Mobbin references

Routes: web `/shop`, mobile `shop`. Shop and Search render the same `CatalogSection`; this sheet covers the browse grid, `../search/00-mobbin.md` the query and no-results path.

Source sheet: `docs/design/mobbin/search.md` ("Mobbin pass: shop and search"). The "From the spec" rows come from the spec's MOBBIN REFERENCES block ("Storefront", pulled 2026-12-02 on web); their links carry no utm suffix because the spec gives them that way. Structure only.

## Adopted

| App | Platform | Link | Pattern | What W3 built from it |
|---|---|---|---|---|
| Urban Outfitters (spec) | Web | https://mobbin.com/screens/882ae959-eade-4c9d-8bb6-30722390f2dd | Image-first three-column grid, filter row above it, sort at the row's end | `CatalogGrid`: 1, 2 (`min-[36rem]`), 3 (`xl`) columns of `aspect-[4/5]` photos; category chips left, `SemanticSelect` sort right from `lg` |
| Base44 | Web | https://mobbin.com/screens/462fd828-dc42-4dd6-aedf-7a53f630e747?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Filters stay rendered above the empty message, which names filters as a cause | Chips and sort stay mounted when the list is empty; `catalogCopy.noMatchBody` names the category |
| Klarna | iOS | https://mobbin.com/screens/a58cc841-7541-4878-aab8-99c7cf9a32da?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Applied filters as one row of chips; save on the image | Category chips as one wrapping row (`CHIP_FACE`, `aria-pressed`). Save-on-image is not built (save lives on the product page) |
| Programa (spec) | Web | https://mobbin.com/screens/d5a45ee9-2252-470d-b41c-bd7525dcbf59 | Thumbnail rows with material and dimension columns | Not used on Shop; kept for Studio and Spaces piece lists |

## Refused

| App | Platform | Link | Pattern refused |
|---|---|---|---|
| Walmart (spec) | Web | https://mobbin.com/screens/3324dd35-0605-444c-83e9-165b163052ed | Badges, chips and a filter rail competing with the product |
| Amazon (spec) | Web | https://mobbin.com/screens/a4935a0f-869e-4fca-8b92-05c1d964e898 | Sponsored rows and star ratings as the main signal |
| DoorDash | iOS | https://mobbin.com/screens/4064a196-a5d6-4ffb-8a0c-525dfa365cef?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "Deals" as the first chip, sponsored products first |
| Yami | iOS | https://mobbin.com/screens/f4e2f062-b57b-44f0-8aae-034577a98789?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Hot / BestSeller / LowPrice chips, percentage badges, struck prices |

Shop shows no badges, no ratings and no struck prices: a card is photo, name and `From` price.
