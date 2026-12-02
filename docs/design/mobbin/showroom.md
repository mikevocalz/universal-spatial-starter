## Mobbin pass: showroom (mobile)

Routes: mobile `showroom`, `showroom/[slug]`. The web `/showroom` routes are not on the spec's list of screens still to pull, so this sheet is iOS only.

Skill: `mobbin-pass` (procedure written for Moyo; structure adapted for ATELIER). Source: Mobbin MCP `search_screens`, 2026-12-02, platform `ios`, mode `standard`, run by a research subagent with the raw output logged. URLs are exactly as the tool returned them. Judged from the low-res previews. Structure only.

Coverage note: IKEA's store list is the only furniture retailer that came back. The store detail references are DoorDash, Subway, Glovo and ZARA; they are logged for the order of facts on the page.

Filter: address, opening state and hours first; one primary action (book a visit); what the showroom holds as its own section.

"Carried by" names the existing `@acme/ui` component or `@acme/ui/html` element that would hold the move.

### Adopted
| App | Platform | Link | What the screen shows | Note | Carried by |
|---|---|---|---|---|---|
| IKEA | iOS | https://mobbin.com/screens/fb4cdbbe-d874-4b10-a094-e5ac842f4fb2?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "Find nearby store" at the top; cards with city, address, open state and closing time; a store search field pinned at the bottom | TAKE: locate-me first, open-now on every card, search in the thumb zone. | `Button` (outline), `Card` + `StatusRow`, `SearchBar` |
| DoorDash | iOS | https://mobbin.com/screens/64249848-2495-4259-bec5-ccb214921cd0?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Map at the top, address row with an outbound arrow, Open state that expands into weekly hours with today in bold, phone row | TAKE: map, address, expandable hours with today marked, phone; each row one tap. | `Image` (static map), `List`, `Collapsible` (hours), `Address` from `@acme/ui/html` |
| Subway | iOS | https://mobbin.com/screens/79bb0fdd-ec2e-4a2b-ae5e-4403209e09e2?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Address as the title with a save heart; Call and Directions chips; weekly hours; services listed with their own hours; one primary action at the bottom | TAKE: quick actions under the address; services (consultations, trade desk) listed apart; one bottom CTA (book a visit). | `Heading`, `Button` (ghost) x2, `KeyValueList`, `Button` (solid) |
| ZARA | iOS | https://mobbin.com/screens/eca0a061-3cce-4219-8bb6-fec0e4f6c8aa?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Store name, open state with "More information", address, then Departments, Services and Your items tabs over image tiles | TAKE: the showroom page also shows what is on the floor, as its own tab. | `SegmentedControl`, grid of `Card` + `Image` |
| Glovo | iOS | https://mobbin.com/screens/3db92002-87f5-4126-8d44-f3f25bf50c8e?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Plain sections: address, opening hours, contact, terms | TAKE: the text-only order of facts when there is no image: address, hours, contact. | `DescriptionList` from `@acme/ui/html` |

### Refused
| App | Platform | Link | What the screen shows | Note |
|---|---|---|---|---|
| Rakuten | iOS | https://mobbin.com/screens/78c81f16-c409-4a4c-a643-e71171a99853?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Cashback banner and day pills above the address and hours | REJECT: a promo placed above the store's basic facts. |
| Rakuten | iOS | https://mobbin.com/screens/86471395-2844-40ff-b14e-efcc1f4823c4?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Cashback on every row, Shop Now buttons, a floating "Finish account setup" nag | REJECT: offers on every row and a nag over the list. |

### Patterns refused
- Offers above or beside the address and hours (Rakuten).
- Account-setup nags floating over a store list (Rakuten).

### Queries used
- `furniture store locator screen` (ios, limit 6).
- `home goods retailer store detail screen with opening hours` (ios, limit 6).
