## Mobbin pass: empty, error and not-found states

Redesign pass, 2026-11-30. Source: Mobbin MCP `search_screens` and `search_sections`, iOS and web, deep mode for screens. URLs are exactly as the tools returned them. Judged from the low-res previews.

Filter: these states keep the store's voice. A photograph of a material or a room can carry them; clip-art, cartoons, "Oops" and discount codes cannot. Every state names one next step.

### Empty (bag, wishlist, saved rooms)

| App | Platform | Link | What the screen shows | Verdict and reason |
|---|---|---|---|---|
| adidas | iOS | https://mobbin.com/screens/4ac079b0-2553-4080-be57-87c3c117e5ed?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "YOUR BAG IS EMPTY", one line "Add items from your Wishlist", one outlined row linking to the wishlist with its count and an arrow | TAKE: empty bag points to the saved pieces with a count; no illustration, one row. |
| SKIMS | iOS | https://mobbin.com/screens/47852486-47c3-4ffd-bba3-51edf014430c?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "WISHLIST", a fine line drawing of the product, one sentence, a warm brown full-width "Shop now" | TAKE: a single fine line drawing of the brand's own object and an action in a warm brand neutral. ATELIER can use a line drawing of a sofa profile. Refuse the generic "Shop now" copy. |
| SSENSE | iOS | https://mobbin.com/screens/095e1d9b-fad3-47cc-893f-ef9f1945eebb?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Empty bag sentence, black "Shop now", then "Ends soon: 25% off ... with code SHOP25", recently viewed rail, wishlist rail | REJECT: countdown discount code in the empty bag. The recently viewed rail beneath is worth keeping. |
| Blinkit | iOS | https://mobbin.com/screens/7c077097-c3fd-4bc8-9864-9067fd1103c5?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Three skeleton product tiles with one heart filled, "Did you know?", a sentence explaining that tapping the heart saves things here | REJECT: skeleton tiles and a red heart read as a loading state. Explaining how saving works in one sentence is right. |
| UNIQLO | iOS | https://mobbin.com/screens/03a59dbc-0f07-449e-a4f1-60d578232b0a?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Sale strip, store-stock bar, clip-art clothes and heart, "There are 0 items on wish list" | REJECT: sale strip and clip-art. |
| Gymshark | iOS | https://mobbin.com/screens/5aa5463e-c1e0-49b0-9269-a456e83118ca?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Grey cards with broken red hearts and sparkles, "YOUR WISHLIST IS EMPTY" | REJECT: broken-heart illustration. |
| SHEIN | iOS | https://mobbin.com/screens/36138341-07e8-4cd1-8e6f-0e423001d55d?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Banner asking to turn on discount notifications, heart glyph, Sign in and Shop now, "Heart it" explainer, "You may also like" grid | REJECT: discount notification prompt and cross-sell grid in an empty state. |
| Swiggy | iOS | https://mobbin.com/screens/784361f0-90b2-4c31-bcea-48821c411b65?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "Like it? Save it!" in ghosted display type, skeleton cards, blue "Start shopping", free-delivery strip at the foot | REJECT: free-delivery strip and blue pill. |

### Error

| App | Platform | Link | What the screen shows | Verdict and reason |
|---|---|---|---|---|
| Subway | iOS | https://mobbin.com/screens/b8bbfbfb-5299-41c5-a7c5-4874daafc3ad?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Warm cream sheet, "Unable to load product", a plain sentence, "Try again" and an outlined "Go back" side by side | TAKE: warm ground, plain heading naming what failed, two actions of different weight. Refuse the green. |
| CHOPT | iOS | https://mobbin.com/screens/f9268601-035c-498f-a3d8-07ad169064d0?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Page still visible with a placeholder image; a bar at the bottom "Something went wrong" with an underlined "Retry" | TAKE: a failed load keeps the page and shows an inline bar with Retry. Refuse the salmon bar colour and the grey placeholder image. |
| eBay | iOS | https://mobbin.com/screens/f4c64fdd-701e-4ddc-9f28-54d9cd5deda9?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Inside one panel: refresh glyph, "We had trouble loading the item lineup", underlined Retry; the rest of the screen keeps working | TAKE: the error sits in the part that failed (the 3D viewer, a rail), not over the whole page. Refuse the dark panel. |
| Mercor | web | https://mobbin.com/screens/0cb8a748-4514-4f27-b102-194649e40112?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "Something went wrong", "Our team has been notified and is working to fix it", "Go to home" and "Contact support" | TAKE: say the team knows, and offer a person. Refuse the purple button. |
| Uber Eats | iOS | https://mobbin.com/screens/9ee8289c-e5da-4b2a-8560-fd44f1a2ad62?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Bottom sheet over checkout: "Try again later", "There was an error processing your request. If this continues, please visit help.uber.com", Close | REJECT: "try again later" with only Close at checkout. A payment error needs Retry and a way to change the card. |
| Bolt Food | iOS | https://mobbin.com/screens/68295fea-b87b-4e4a-bb5a-d61d18a645de?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | 3D render of a spilled cup, "Sorry, something went wrong", green "Try again" | REJECT: novelty illustration. |
| Snoonu | iOS | https://mobbin.com/screens/3999a458-0206-408f-a3e9-d3669304e347?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Sheet with timestamp, red X in a circle, "Oops!", "Transaction cancelled", Try again | REJECT: "Oops" and a red alarm glyph for a calm event. The timestamp on the failure is useful. |
| Aboard | web | https://mobbin.com/screens/3f5f6e3a-a213-4290-b700-4d6ee8988e92?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Lifebuoy emoji, "Something went wrong, here's a lifebuoy", "Could not load page", Back home | REJECT: joke copy and emoji. |

### Not found (404)

| App | Platform | Link | What the screen shows | Verdict and reason |
|---|---|---|---|---|
| KÖPPEN | web | https://mobbin.com/sites/sections/2c0e55da-e8ee-4548-af8b-04748608c0dd?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Small "404 Error" label, serif "Page Not Found", two sentences and "Shop All" in a narrow left column; a large still life of broken pale stone fills the right | TAKE: the closest match to ATELIER. One material photograph (cracked travertine would do) beside a short serif note and one link. |
| Face Formula | web | https://mobbin.com/sites/sections/3df869c6-569d-44b4-8637-79f02c3f4a01?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Full-bleed landscape photograph under the normal nav, "404–Page not found" in serif low left, a sentence, small caps "Discover products" link | TAKE: the 404 keeps the full nav and uses an approved room photograph with the note low in the frame, as the home hero does. Refuse the giant cropped wordmark. |
| Huey Lightshop | web | https://mobbin.com/sites/sections/fe86a7d3-2beb-473c-806a-b8fc4800d9cf?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Paper-textured warm ground, tiny "404", serif "Page not found", bracketed "Continue shopping" | TAKE: a quiet text-only version on the warm ground for routes with no photograph. Refuse the script accent. |
| Assembly Coffee | web | https://mobbin.com/sites/sections/fcb36dfc-c598-49f6-99a8-ba283b548ff8?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Italic serif "404 Page Not Found", one sentence, one small black "Continue shopping" button on off-white | TAKE: one sentence, one button, nothing more. |
| Ada | web | https://mobbin.com/sites/sections/f6dced1b-a1dd-406e-a336-8f28faa0e570?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "looks like this page isn't available", "Let's help you find what you're looking for", four image-and-text tiles to sections | REJECT: four equal tiles. Offering two or three named routes (Collections, Materials, Showrooms) as text links works better. |
| Kalstore | web | https://mobbin.com/sites/sections/e6f06ca8-1e9a-443c-b93c-6ad0f27c1511?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Photograph of hands holding a 404 calendar page, "Oops, this page got lost somewhere", yellow "Continue shopping" | REJECT: "Oops" copy and the yellow button. A staged photograph made for the 404 is fine. |
| Contra | web | https://mobbin.com/screens/0837bee7-d904-4788-8ae0-d9d2cb669b6e?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "404", "Uh oh. This page doesn't exist.", two buttons, iridescent gradient blob | REJECT: gradient decoration and "Uh oh". |
| Headspace | web | https://mobbin.com/screens/f8e16f35-df5d-4f58-bdd2-cb93ce432ada?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Cartoon character, "We all get lost sometimes", blue Go back | REJECT: cartoon. |
| Assembly | web | https://mobbin.com/screens/02f7c160-dab5-4750-8997-851215225131?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Tiny "404" top left, "Page not found" at display size left-aligned, one sentence, nothing else | REJECT: no way onward. The left-aligned display heading with a tiny label is good type. |

### Count

Empty 8 (2 TAKE, 6 REJECT); error 8 (4 TAKE, 4 REJECT); 404 9 (4 TAKE, 5 REJECT). 25 references. Empty states have only two TAKE references; no premium store returned an empty state that uses photography.

### Queries used

- `fashion shopping app empty wishlist or empty bag screen` (ios, limit 8, deep)
- `shopping app connection error screen with retry button` (ios, limit 6, deep)
- `online store 404 page not found` (web, limit 8, deep)
- `ecommerce brand 404 page with photography` (sections, limit 6)
