## Mobbin pass: bag

Skill: `mobbin-pass` (procedure written for Moyo; structure adapted for ATELIER). Source: Mobbin MCP `search_screens`, platform `ios`, 2026-11-28. URLs are exactly as the tool returned them. Judged from the low-res previews.

Filter: luxury, editorial, photography-led. No discount-retail patterns.

### Adopted
| App | Platform | Link | What the screen shows | Note |
|---|---|---|---|---|
| IKEA | iOS | https://mobbin.com/screens/eddd8975-71d9-4f4a-b4b4-7db666cd3b48?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Store bag: product name, description with full dimensions, article number, quantity pill, line price, one checkout button | TAKE: dimensions and options written out per line let the buyer catch a wrong configuration. Refuse the "Add discount code" row. |
| Crate & Barrel | iOS | https://mobbin.com/screens/9ea5d2e7-a70c-4878-8518-d4790c825c43?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Cart: total with tax at top, per-line ship method, "In stock and ready to ship", arrival date range, availability by ZIP code | TAKE: per-line availability and arrival window tied to a ZIP is what made-to-order furniture needs. Refuse the red "Add $47.50 for free shipping" bar. |
| lululemon | iOS | https://mobbin.com/screens/c9b6f4be-a180-4386-9a83-3fc58cd8ed79?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Bag with ship window, summary (subtotal, shipping, "Tax calculated at checkout"), options sheet: edit quantity, edit colour or size, save for later, remove | TAKE: one options sheet per line keeps the row calm and gives "edit configuration" and "save for later" a home. |
| Vestiaire Collective | iOS | https://mobbin.com/screens/0216d045-24b0-4d59-a9ab-9657d885e76f?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Bag lines with an "Authentication & Quality Control" row per item, swipe to Move to Favorites / Delete, estimated total, Next | TAKE: a per-line trust row is the slot for ATELIER's white-glove delivery or warranty line. |

### Refused
| App | Platform | Link | What the screen shows | Note |
|---|---|---|---|---|
| Target | iOS | https://mobbin.com/screens/b99cedf4-6e37-4971-8a68-6c52d9e3e24f?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "Potential savings" gift-card offer and promo code field above the order summary, red Check out button | REJECT: savings upsell ahead of the summary is mass-retail; ATELIER does not run gift-card promotions in the bag. |
| SSENSE | iOS | https://mobbin.com/screens/8a72f96d-5e6c-4c8f-bd72-0a92b6eaf423?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Empty bag with undo toast, "Ends soon: 25% off" code banner, recently viewed and wishlist rails | REJECT: countdown discount copy in the bag. The undo toast after a move-to-wishlist is worth keeping. |

Also returned and not logged: Etsy (free-shipping progress bar, coupon button), Faire Wholesale (per-brand minimums), Everyday Rewards (points banner), ZARA bag (thin; the "You may also like" rail is a cross-sell we don't need in W1).

### Patterns refused
- Free-shipping thresholds and progress bars (Crate & Barrel, Etsy).
- Promo-code and savings rows above or near the total (IKEA, Target).
- Countdown discount banners (SSENSE).

### Queries used
- `shopping bag screen in a home goods app` (ios, limit 6). The brief's "shopping bag" with app type added, as the tool asks.
- `luxury fashion app shopping bag` (ios, limit 4), added for luxury references.

### Re-check 2026-12-02

re-check 2026-12-02: 6 unique Mobbin links probed with an HTTP GET following redirects (each `/screens/<id>` redirects to `/explore/screens/<id>`); all 6 return 200, so no link here has stopped resolving. A made-up screen id returns 404 under the same probe, so 200 means the screen exists. Content was not re-judged.
