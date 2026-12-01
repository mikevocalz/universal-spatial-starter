## Reference pass: 3D configurator

Redesign pass, 2026-11-30. The product page has a 3D viewer with material swap, and AR on native. Mobbin first, then real furniture configurators found by web search. Mobbin URLs are exactly as the tool returned them. Each web page below was fetched on 2026-11-30 and is listed only if the fetched page confirmed a 3D, 360 or configurator view; what the page said is quoted or paraphrased in the row.

Filter: the material leads. Options are photographed cloths and finishes with names, the object answers each choice, and the price and lead time update with it. No colour dots standing in for cloth, no game-like controls.

### Mobbin

| App | Platform | Link | What the screen shows | Verdict and reason |
|---|---|---|---|---|
| Apple | web | https://mobbin.com/screens/83a6d574-bd21-463e-9379-d1e2a43f7f1a?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "Buy HomePod mini": product group image left, "Colour" as five large bordered tiles each with a swatch and name, delivery and returns notes under the image | TAKE: re-opened from the prompt table. Each finish is a large labelled tile and the product image answers the choice. For ATELIER the swatch is a photograph of the cloth. |
| Apple | web | https://mobbin.com/screens/0ff8a03e-b429-4d36-a85c-6b475f6c8a99?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Availability modal: postcode field and the colour row on the left, the chosen variant with price and "Delivers: Thu 07/11/2024" on the right | TAKE: the chosen finish carries into the delivery check, with the date answered for that exact variant. Maps to lead time per cloth. Refuse the modal; make it a panel on the page. |
| Revolut Business | iOS | https://mobbin.com/screens/3982d891-88a0-4e47-800d-b3e52ce3d0f3?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "Select card design": the card alone in the centre, "Virtual · Terracotta" with one sentence under it, a row of colour dots, one Continue pinned at the bottom | TAKE: object alone, the name and finish as one line that updates, one pinned action. Refuse the colour dots and the dark ground. The prompt's screen e13c06c1 was not returned; this is a screen from the same flow. |
| Target | iOS | https://mobbin.com/screens/3cbe4009-621d-4f44-a446-2b26dd017b16?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | AR view: placed object with width, depth and height labels attached in white pills, "Add to cart" and a capture button over the camera, "Add another item" sheet | TAKE: re-opened. Dimension labels on the placed object and add to bag reachable without leaving the camera. Refuse the red pill. |
| Target | iOS | https://mobbin.com/screens/0abd0444-d4eb-442c-a490-209a81dd7174?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Product page: "See it in your space" chip on the packshot corner, heart, image dots, price | TAKE: the AR entry as a quiet chip on the packshot. Refuse the sponsored strip and star row above. |
| Target | iOS | https://mobbin.com/screens/e533bff5-81a1-4bb2-bff7-75795b655d35?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | AR view with a four-way D-pad and two rotate arrows to move the object, "Start Over" at the top | REJECT: D-pad and arrow buttons for placement; drag and two-finger rotate are expected. "Start Over" is worth keeping. |
| IKEA | iOS | https://mobbin.com/screens/e74c994b-e7c4-4e40-9d1d-39c6f8e8819f?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | IKEA Kreativ 3D room (landscape): toolbar for Settings, Side views, Top view, Dollhouse, Products; placed pieces as thumbnails along the bottom | TAKE: named camera presets (front, side, top) instead of free orbit only; a sofa needs a top view to check depth. Refuse the rotated-landscape chrome on a phone held upright. |
| IKEA | iOS | https://mobbin.com/screens/bbf73f73-8cd8-44ec-a5ee-b398be2ed1f1?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Selected item in the 3D room with Remove, Duplicate, Rotate, Move back; bottom bar Info, Goes with, Swap, Variants; price tiles for matching items | TAKE: "Variants" and "Swap" as actions on the selected piece. Refuse the yellow selection box and price tiles. The prompt's AR screen 188a930f was not returned by the IKEA search; these are other IKEA 3D screens. |

### Real furniture configurators (web, fetched and confirmed)

| Brand | Platform | Link | What the page shows | Verdict and reason |
|---|---|---|---|---|
| Muuto | web | https://www.muuto.com/configurator/ | Configurator hub. Page text: you can configure "by choosing finishes, bases and colors", "turn your design 360 degrees to see it from all angles, and see the product in your home with AR", and inspect details "by using the zoom function". Lists Connect Modular Sofa, Oslo Sofa 3-Seater, Rest Corner Sofa, Settle Sofa and chairs | TAKE: the nearest peer. A Scandinavian upholstery brand with 360 turn, zoom on the cloth, and AR from the same configured piece. Zoom on the weave is the feature ATELIER most needs. |
| Muuto | web | https://www.muuto.com/ar/ | AR tool page. Three steps: "choose a design family and pick a model", "make it yours" (experiment with "materials, legs and colors", view "up close from all angles"), "see it in your space" with "a movable 3D image of your design that matches the dimensions of your room" | TAKE: configure, then place the configured piece at true size. Three numbered steps is the right length for the flow. |
| Knoll | web | https://www.knoll.com/shop/en_us/home-office-ergonomic-work-chairs/generation-chair-by-knoll/533102.html | Generation Chair product page. A gallery thumbnail labelled "Show 3D configurator" opens the 3D view; "View in Your Space" for AR; options for frame, arm, back colour, seat colour, base, caster; the page warns "this option is not available based on your previous selections" | TAKE: the 3D view sits inside the product gallery as one more image, not a separate tool, and invalid combinations are explained in words. Refuse the option count; a sofa page shows cloth, leg finish and size only. |
| vetsak | web | https://za.vetsak.com/pages/3d-configurator | Page text: "Try our new 3D configurator", "design, customize, and visualize your custom vetsak sofa in real time"; steps Shape & Layout, Seats & Sides, Fabrics & Colours ("our tactile indoor and outdoor textile universe"), Add Accessories, 3D Preview ("visualize your exact sofa setup in your room"). The tool itself is at /pages/configurator | TAKE: fabric as its own named step before accessories, and the preview ending in the buyer's room. Refuse the cushion add-ons step. |
| onehouse | web | https://onehouse.de/en/pages/sofa-configurator | Page text: "you put together your own sofa, module by module, live in 3D"; "choose your model (Meester or Bolder), assemble modules and size, select your fabric"; "The price updates live with every module and every fabric you choose"; 27 fabrics and 6 leathers; free fabric samples; delivery 8 to 10 weeks | TAKE: price updating live with each cloth, free samples offered beside the swatches, and the lead time stated. Matches the brief's "exact price for what they chose". |
| Sackit | web | https://sackit.eu/pages/3d-configurator | Configurator hub. Page text: "Choose colors and fabrics", "View the result instantly in 3D from every angle – even in AR", "Customize easily from your computer, mobile or tablet"; links to Fjord Sofa, Cobana Lounge Sofa and others | REJECT: the hub is a list of product links with no cloth shown; it confirms the pattern and adds nothing to it. Confirmed only from the hub text, not the individual configurators. |
| FEYDOM | web | https://buildyourownsofa.com/ | Page text: "Drag the empty floor to orbit around your sofa and scroll to zoom"; "Select a piece, or Select All for the whole sofa, then pick a color from the bar at the bottom"; "Press 2D, or V, for a top-down plan with every measurement"; "View in AR"; "Path Tracing" and "Shadow Quality" settings | REJECT: render settings and per-module colour picking are a tool for hobbyists, not a $3,000 sofa page. The 2D plan toggle with measurements is worth keeping. |

### Not confirmed (fetched or searched, no 3D or configurator view found)

- Fritz Hansen: https://fritzhansen.com/ fetched; no configurator, 3D, 360 or AR on the homepage. The Egg chair page returned HTTP 429. Agency case studies (Alpha Solutions, CADesign Form) describe a 360 configurator but give no fritzhansen.com URL. Not counted.
- Vitra: https://www.vitra.com/en-us/product/configurator returned HTTP 403. Not counted.
- HAY: https://www.hay.com/professionals/product-configurator fetched; configurators for Mags, Mags Soft and others link out to pCon for trade use. The page does not mention 3D. Not counted.
- Knoll Florence Knoll Sofa design-plan page: fetched; body did not load. Not counted (the Generation Chair page above is counted).
- RH, Burrow, Interior Define, Roche Bobois, Article, Floyd, Sixpenny: web searches found no shopper-facing 3D configurator on the brand's own site (Interior Define only in 2015 press about a Cylindo viewer; Burrow only an old AR app listing; RH product pages show fixed angles). Not counted.

### Count

Mobbin 8 (7 TAKE, 1 REJECT); web 7 confirmed (5 TAKE, 2 REJECT). 15 references.

### Queries used

Mobbin (`search_screens`, deep):
- `Revolut Business card material and colour selection screen` (ios, limit 4)
- `IKEA view furniture in AR in my room` (ios, limit 4)
- `Target see it in your space AR furniture view` (ios, limit 4)
- `Apple Store HomePod mini color selection page` (web, limit 4)

Web search:
- `sofa 3D configurator fabric swap online Vitra Fritz Hansen Muuto Hay configurator`
- `Burrow OR "Interior Define" OR Sixpenny OR Floyd sofa customize 3D viewer`
- `Fritz Hansen 3D configurator OR Knoll 3D configurator OR "Roche Bobois" 3D configurator sofa`
- `Fritz Hansen configurator 3D product configurator site:fritzhansen.com`
- `Knoll 3D configurator site:knoll.com`
- `Interior Define sofa 3D view rotate fabric site:interiordefine.com`
- `Burrow sofa "3D" OR "AR" view in your room burrow.com Range sofa customize`
- `Hay Mags sofa configurator hay.com`
- `RH Restoration Hardware sofa "3D" view fabric swatch rh.com OR Article sofa "view in 3D"`
- `vetsak sofa configurator 3D`
