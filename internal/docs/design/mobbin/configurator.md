## Mobbin pass: 3D configurator and AR view

Routes: web `/products/[slug]/configure`; mobile `products/[slug]/configure`, `products/[slug]/ar`.

Skill: `mobbin-pass` (procedure written for Moyo; structure adapted for ATELIER). Source: Mobbin MCP `search_screens` and `search_flows`, 2026-12-02. Web calls in the lane session, iOS calls by a research subagent with the raw output logged. URLs are exactly as the tool returned them. Judged from the low-res previews. Structure only.

Coverage note: Mobbin has no web 3D product configurator. The web references are 2D customisers and live-preview editors; the iOS ones are IKEA's AR and planner screens plus variant pickers. They are logged for the layout around the canvas, not for the renderer.

Filter: the piece stays in view while every option axis is visible on the same screen; price change shown next to the choice; one action.

"Carried by" names the existing `@acme/ui` component or `@acme/ui/html` element that would hold the move. The 3D canvas itself stays in its renderer; the spec puts it in the same `rounded-lg` container as other media.

### Adopted
| App | Platform | Link | What the screen shows | Note | Carried by |
|---|---|---|---|---|---|
| Canva | Web | https://mobbin.com/screens/0f49cf27-e604-46fa-890a-48d90c771bd8?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Large product preview on the left with thumbnails under it; on the right: size as two option cards, finish as option cards each with a small material image and one line, subtotal and Continue at the foot | TAKE: preview left, options right; each finish is a card with a material image and one line of what it does; subtotal and one action pinned at the bottom of the panel. Refuse its promo-code card (see Refused). | `Fieldset` from `@acme/ui/html` holding `Card` + `Image` finish options, `SegmentedControl` (size), `Aside` from `@acme/ui/html`, `KeyValueList`, `Button` |
| Givingli | Web | https://mobbin.com/screens/b33e0752-c151-4eb6-8a09-12488bb08e42?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Canvas in the middle; left panel with a two-way switch (Color, Liner) over the options; a three-part switch (Card, Message, Envelope) centred under the canvas; Back and Next in the top bar | TAKE: a part switcher under the canvas (frame, seat, legs) that changes which options the side panel shows. Refuse its 60-colour grid; ATELIER lists the finishes it makes. | `SegmentedControl` (part), `Aside` panel, `Toolbar` |
| Contra | Web | https://mobbin.com/screens/f346dcc0-adee-48f7-95fb-e9ce7813cdda?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Form on the left, live preview on the right with two tabs, Save and Continue in the top bar | TAKE: preview updates as options change, in its own column. | `AdaptivePanes` from `@acme/ui/adaptive-panes` |
| IKEA | iOS | https://mobbin.com/screens/1276d514-6351-4738-8f98-1c0009832942?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | AR view: product name, dimensions and price in the header; finish thumbnails along the top; a centred coaching prompt until a surface is found; reset control | TAKE: the finish switcher stays inside the AR view; coaching text centred until placement; the piece's name and size stay in the header. | `Toolbar` header, `CardSlider` of finish `Image`s, `Text` coaching line, `IconButton` (reset) |
| IKEA | iOS | https://mobbin.com/flows/7d6ba91e-8657-4b57-bb34-7086dce49430?tab=screens&utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "Creating a design" flow: the selected item outlined, size and base as labelled rows with the price difference on each choice, finish thumbnails at the edge, a bottom bar with Info, Goes with, Swap, Variants | TAKE: one labelled row per option axis, each choice showing its price difference. | `FormField` + `SegmentedControl` per axis, `Text` (price difference) |
| Venmo | iOS | https://mobbin.com/screens/b3c75363-f800-4fe7-a2a1-68ac961e5554?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Large preview, the selected variant's name under it, a swatch row with the selection ringed, one CTA | TAKE: preview, then the chosen finish named in words, then swatches, then one action. | `Image`, `Text`, a row of `IconButton` swatches in a `Fieldset`, `Button` |
| ZARA | iOS | https://mobbin.com/screens/8b83dcbf-1674-413c-8380-2435dafd5871?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Product image, a text variant switcher under it, colour chips, one Add | TAKE: text tabs for the main axis directly under the image. | `SegmentedControl`, `Button` |

### Refused
| App | Platform | Link | What the screen shows | Note |
|---|---|---|---|---|
| Canva | Web | https://mobbin.com/screens/0f49cf27-e604-46fa-890a-48d90c771bd8?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "New here? Get 20% off" code card between the options and the subtotal | REJECT: a promo between the choices and the price. The layout is adopted above. |
| ASOS | iOS | https://mobbin.com/screens/c1afcdc8-a121-47f9-a2e9-366d0b1b2caa?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Try-on with a "SELLING FAST" pill and the tab bar covering the CTA | REJECT: urgency badge, and the tab bar over the primary action. |
| Once | iOS | https://mobbin.com/screens/fbdc8cf1-d9a4-4e5e-9267-d4e93ee1e93e?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | One attribute spread over a paged carousel with dots and Next | REJECT: a wizard hides the other axes; ATELIER keeps every axis on one view. |

Also returned and not logged: Microsoft Loop, Jasper and Luma on web (documents and AI tools, no product preview).

### Patterns refused
- Promotions or urgency inside the configurator (Canva's code card, ASOS).
- Option axes split across wizard pages (Once).
- Open-ended colour pickers in place of the made-to-order finish list (Givingli's grid).

### Queries used
- `3D product configurator page choosing material and finish options beside the product view` (web, limit 6).
- `furniture product customizer choose material, finish and size` (ios, limit 6).
- `view furniture in your room with augmented reality camera` (ios, limit 6).
- The IKEA "Creating a design" flow came from the room-planner flow search, `IKEA room design planner, placing furniture in a room` (ios, flows); see `room-planner.md`.
