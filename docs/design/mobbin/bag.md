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

## Redesign pass, 2026-11-30

Source: Mobbin MCP `search_screens` (web and iOS, mode deep), 2026-11-30. Links are exactly as the tool returned them. Judged from the returned previews. "Prompt ref" marks a reference from the redesign prompt's pull tables that was found again and looked at in this pass.

| App | Platform | Link | What the screen shows | Verdict and reason |
|---|---|---|---|---|
| Hers | Web | https://mobbin.com/screens/7140f476-c1d6-45b8-a313-9247fd6a1d85?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Cart panel over the right half of the page, page still visible behind; tall thumbnail per line, ruled subtotal, shipping and total | TAKE: prompt ref, re-opened. The bag slides over the page you were on, which suits the bag-travel motion. Refuse the five step icons and the promo code field under the total. |
| SKIMS | iOS | https://mobbin.com/screens/ea2ac04d-897f-432f-8370-76459f032f63?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Bag: tall photo line, total, "Shipping and taxes calculated in checkout", a warm brown Checkout button | TAKE (structure only): prompt ref, re-opened. Total and tax note sit directly above one action in a colour from the brand palette. Refuse the free-shipping line, "Final Sale" tag, strikethrough price and gift-bag add-on on the same screen. |
| SKIMS | iOS | https://mobbin.com/screens/abc06709-914c-4b66-8255-dcd64f168e34?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "Adding to your bag" sheet over the product page: photo, name, variant, price, Keep shopping and View bag | TAKE: confirms the line, with its variant, without leaving the product page. Maps to "Added to your bag" in STORE-CONTRACT.md §1. |
| ZARA | Web | https://mobbin.com/screens/c9682afe-f021-4299-b154-caa67c1bc2eb?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Packshots on a bare ground with size, colour and price in small caps, total with "including VAT" and one Continue at the lower right | TAKE: the bag reads as a set of objects with one total and one action. Refuse the truncated names. |
| Selfridges | Web | https://mobbin.com/screens/446e5a11-4693-40f2-913b-949a0da916d8?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Red sale price over two struck prices, "Only 2 available", promo code link, membership upsell row, payment logo wall | REJECT: markdown, scarcity and promo rows around the total. The plain "Complimentary returns within 14 days" row is worth keeping. |
| Dollar Shave Club | Web | https://mobbin.com/screens/41117564-268d-4be4-8a68-67f1203b05e6?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Cart panel with a free-shipping progress bar, struck price, subscription select and a "You may also like" list with orange Add buttons | REJECT: progress-to-free-shipping and a cross-sell list between the item and checkout. |
| ZARA | Web | https://mobbin.com/screens/da19da87-e2d1-497f-8e6d-75c2efb434be?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "Added to your basket" panel followed by eight cross-sell items with red percent-off labels | REJECT: the add confirmation turns into a markdown rail. |
| Instacart | Web | https://mobbin.com/screens/89ba135c-e20c-4172-8622-9862f17eae13?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Cart panel with a "$25 off" threshold bar and a "Complete your cart" grid of sponsored items | REJECT: threshold discount and sponsored add-ons crowd one line item. |

Not re-opened in this pass: H&M (4486cb94), Canva, Nike iOS, Under Armour iOS, adidas, Faire and the prompt's Selfridges and Dollar Shave Club screens (d851daa6, b6539136). The Selfridges and Dollar Shave Club rows above are other screens from the same apps and show the same patterns.

Queries used:
- `shopping bag page in a luxury fashion store` (search_screens, web, limit 6; returned 2)
- `SKIMS shopping bag screen` (search_screens, ios, limit 4)
- `cart side panel sliding over the product page` (search_screens, web, limit 5)
