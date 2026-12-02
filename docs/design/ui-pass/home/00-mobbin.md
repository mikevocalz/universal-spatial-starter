# Home: Mobbin references

Routes: web `/home` (`/` redirects to it), mobile `(tabs)/index`. Lane W3 covers web; native screens are W4.

Source sheet: `docs/design/mobbin/storefront-home.md` (Mobbin MCP `search_screens`, iOS, 2026-11-28; links re-probed 2026-12-02, all six return 200). The spec's MOBBIN REFERENCES block has no storefront-home rows beyond asking for a re-check of that sheet. Links below are copied from the sheet as written. Structure only: no palette, type or copy is taken.

## Adopted

| App | Link | Pattern | What W3 built from it |
|---|---|---|---|
| Crate & Barrel | https://mobbin.com/screens/0e086452-b2a3-4886-b281-45ddaa1814e3?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | One room photograph, one headline, one action | Hero photo in `HomeEditorialMotion`, H1 and body on a `Card`, one `LinkButton` (solid on web) |
| ZARA (Zara Home) | https://mobbin.com/screens/7679f8e9-e4ae-4743-ac71-f2c6f5af96fa?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Photography carries the screen; text-only chrome | Shell keeps icons and text out of the photo; the overlay card sits below the image edge (`-mt-16 sm:-mt-24`), not on it |
| HBX | https://mobbin.com/screens/7b7b6aac-5d70-42dc-a224-b64a3a87f8c6?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Titled rails with name and price on every card | Featured section: Payload `productRail` heading, cards with title, collection and `From $` price from Medusa |
| SSENSE | https://mobbin.com/screens/e757c5e0-267b-4955-978f-e093c90b88f9?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | A typographic index as a way in (shop by designer) | The material index: a row of `SWATCH_CHIP` swatches ("Start with the material") that filters the featured pieces. Its "25% off" banner is refused |

## Refused

| App | Link | Pattern refused |
|---|---|---|
| IKEA | https://mobbin.com/screens/a759f9a6-422b-42f9-a998-022fbd5fac03?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Deals tile as the first block; grey cutout product tiles in place of room photography |
| Best Buy | https://mobbin.com/screens/bb1375c7-0898-4cf5-91cd-06190c05f173?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Notification badges, chip rows and promo blocks over the photography |

## Not built yet from the adopted set

- HBX shows several titled rails; Home renders one `productRail` plus the B1 bento. A second rail depends on Payload content, not on code.
- IKEA's Products/Rooms toggle (noted in the sheet as worth testing) is not built.
