## Mobbin pass: search

Redesign pass, 2026-11-30. Covers search entry, results with filters, and no results. Source: Mobbin MCP `search_screens` and `search_sections`, iOS and web, deep mode for screens. URLs are exactly as the tools returned them. Judged from the low-res previews.

Filter: ATELIER's catalogue is small, so search should feel like asking a showroom assistant: suggest materials and pieces, show photographs large, and never sort by discount.

### Search entry

| App | Platform | Link | What the screen shows | Verdict and reason |
|---|---|---|---|---|
| Grailed | iOS | https://mobbin.com/screens/ccc63967-ba16-455e-8189-f4d7819ecbee?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Recent searches with remove, then "Designers" and "Popular" as plain bold heads with text rows; a short tip on exact and negative keywords | TAKE: grouped text lists under bold heads. ATELIER's groups are Recent, Materials (boucle, travertine, walnut) and Pieces. Refuse the lilac tip box. |
| Doji | iOS | https://mobbin.com/screens/fd8585fa-c7bf-4eac-b5c8-4a97fff09c00?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Serif "Suggestions" heading, five suggestions in a serif face, each with a small search glyph; Cancel beside the field | TAKE: suggestions set in the display serif read as editorial rather than as a utility list. |
| adidas | iOS | https://mobbin.com/screens/fb8220fe-83d8-4b71-baf6-f6e991141fc1?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Underlined field, "Recently viewed" row with chevron, "Search history" with Clear all; camera search icon | TAKE: recently viewed as the first row, since a sofa buyer comes back to the same three pieces. Refuse the camera search. |
| SKIMS | iOS | https://mobbin.com/screens/f417d7d1-ed19-441b-b921-806ceb7291e7?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Bordered field "Search SKIMS", caps "Suggestions" label, three text suggestions, a rule | TAKE: three suggestions and a rule, nothing else on the screen. Refuse "best sellers" as a suggestion. |
| UNIQLO | iOS | https://mobbin.com/screens/014e035b-1931-4f75-9544-703a9c968c60?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Icon row (image search, store, scan, FAQ), "Trending" pill chips led by "Sale", history, "Can't find what you're looking for?" with a Search by category button | REJECT: "Sale" as the first trending term and the icon row. The "Can't find it?" line with a route to categories is worth keeping for no-results. |
| Zalando | iOS | https://mobbin.com/screens/d8490e52-8583-4879-94ad-6165266db776?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Typeahead completions in a ruled list with chevrons, Women/Men/Kids tabs above | REJECT: gender tabs and keyword-stuffed completions; ATELIER has too few products for typeahead to help. |
| SOTF | web | https://mobbin.com/sites/sections/c2b03cf7-6f55-431f-8876-0f56beecba25?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Search as the first ruled cell in a left column of menu cells over a full-bleed photograph | TAKE: re-opened from the prompt table. Search lives in the ruled menu, not as a floating pill. Refuse the red "Sales" cell under it. |

### Results with filters

| App | Platform | Link | What the screen shows | Verdict and reason |
|---|---|---|---|---|
| ZARA | iOS | https://mobbin.com/screens/302c77f6-6e02-4c11-9858-1c597c21b1f8?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Two-up grid of tall editorial photographs, name and price small below, "VIEW 2" density switch and "FILTERS" as text top right | TAKE: tall room photographs carry the grid; density and filters are text links. |
| H&M | iOS | https://mobbin.com/screens/40d8411f-f8b4-474b-a559-c91280b83497?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "Sort by +" and "Filter" as text, two-up tiles, then a full-width image breaking the grid; small colour swatch squares under each price | TAKE: a full-width photograph interrupting the results, which keeps the grid from reading as equal cards. Swatch squares under the price map to cloth chips. |
| Vestiaire Collective | iOS | https://mobbin.com/screens/77dcc3ba-3141-44a5-a908-bed702c1ffcb?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "BAGS 999+ items" heading with "Save this search", ruled filter boxes (Duty free, Sale, Brand, Model), hairline grid | TAKE: the result count under the heading and a hairline grid. Refuse the Sale and Duty free chips. |
| GOAT | iOS | https://mobbin.com/screens/e70068d6-23e7-46c0-a11f-804bce3588e8?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Collection intro paragraph, filter chips, an open Color filter listing swatches with counts and checkboxes | TAKE: filter values with a swatch and a count beside each; ATELIER's version is a cloth photograph. Refuse the row of black chips. |
| SSENSE | iOS | https://mobbin.com/screens/1096ee48-513f-4f4c-97d4-346c16e60e89?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Sort sheet as a list of large caps words with a dash marking the current one; "Sale only" checkbox above the grid | TAKE: sort as large set words with a dash on the active one. Refuse "Discount: high to low" and "Sale only". |
| Cosmos | web | https://mobbin.com/screens/9d181e15-0c95-48fc-b323-f535c8ba8393?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Shop grid of objects on grey seamless at mixed heights, price as a small tag on the photograph, text category chips | TAKE: mixed image heights and a small price tag on the photograph. Refuse the "Under $100" and "Trending now" tiles. |
| Airbnb | web | https://mobbin.com/screens/7ac701b4-7916-4432-b8c3-a7abe729a6f8?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Filters modal over results: type segmented control, price histogram with range, "Clear all" and "Show 1,000+ places" | TAKE: the apply button states how many pieces will show. Refuse the icon tiles for amenities. |
| Tabby | iOS | https://mobbin.com/screens/42af3075-adaf-4670-9e22-976c6bf8914d?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Filter count chip, sort and category pills, rounded grey tiles with strikethrough prices and red -70% | REJECT: strikethrough and percentage-off on every tile. |
| Nextdoor | web | https://mobbin.com/screens/aa1008e4-cb6f-45b5-b3e6-4e8fbe1373bc?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Furniture listings with "$75 off" badges, "Discounted" filter, rounded thumbnails | REJECT: second-hand marketplace patterns; discount badges on furniture. |

### No results

| App | Platform | Link | What the screen shows | Verdict and reason |
|---|---|---|---|---|
| Blinkit | iOS | https://mobbin.com/screens/314f637b-f31e-41b1-81f0-af555ac6499b?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Suggestions stay under the field; heading echoes the query ("We couldn't find products matching 'prescription'"); one action | TAKE: echo the term in the heading and keep near matches above it. Refuse the illustration and "Request a product". |
| Tabby | iOS | https://mobbin.com/screens/1718d054-28a9-46c1-86e6-13beb717f970?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "No results", "We can't find anything that matches your current filters or search", "Clear all" button under it; filters still visible above | TAKE: when filters cause the empty result, offer "Clear filters" right there. Refuse the "Coupon code" chip. |
| Thrive Market | iOS | https://mobbin.com/screens/eb66bb56-f139-42a8-bb41-fda05ffa6c99?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "No Results" with apology, then "Recommended for you" carousel with -34% prices, ratings and cash-back lines | REJECT: discount carousel. A few pieces after a miss is fine; these are deals. |
| Fanatics Live | iOS | https://mobbin.com/screens/15ba53ac-976a-4b80-a5ff-c878188b03b6?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Dark ground, search glyph in a circle, "No products found", "Check your spelling or try another search" | REJECT: dark ground and a dead end with no route onward. |
| Instacart | iOS | https://mobbin.com/screens/b4f2e933-d8d6-4012-91b1-c6a27478dc38?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Magnifier clip-art and one grey sentence echoing the query | REJECT: clip-art, and nothing to do next. |
| Bolt Food | iOS | https://mobbin.com/screens/e4ae78d1-c7c2-46f1-bd8e-ee72114e470e?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "No results found for Orangejuice" with the term in bold, a 3D illustration, "Try searching for something else" | REJECT: illustration. The bold echoed term is the one detail to keep. |

### Count

Entry 7 (5 TAKE, 2 REJECT); results 9 (7 TAKE, 2 REJECT); no results 6 (2 TAKE, 4 REJECT). 22 references in all.

No home-goods store came back for results or no-results; the furniture-specific query returned Nextdoor and travel sites. Results references are fashion stores, chosen for photography-led grids.

### Queries used

- `home furniture store search results page with filters` (web, limit 7, deep)
- `fashion shopping app search screen with recent searches and suggestions` (ios, limit 6, deep)
- `home decor store search overlay with product suggestions` (sections, limit 6). Returned SOTF, Huey Lightshop, Kalstore, Klarna and Shop heroes; only SOTF logged.
- `shopping app search no results screen` (ios, limit 6, deep)
- `luxury fashion app search results product grid with filter and sort` (ios, limit 6, deep)
