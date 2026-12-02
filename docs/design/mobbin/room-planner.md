## Mobbin pass: room planner (Spaces)

Routes: web `/spaces`, `/spaces/[id]`; mobile `spaces`, `spaces/[id]`, `spaces/measure`.

Skill: `mobbin-pass` (procedure written for Moyo; structure adapted for ATELIER). Source: Mobbin MCP `search_screens` and `search_flows`, 2026-12-02. Web calls in the lane session, iOS calls by a research subagent with the raw output logged. URLs are exactly as the tool returned them. Judged from the low-res previews. Structure only.

Coverage note: Mobbin has no web room planner. The web references are canvas editors and a property floor-plan viewer; they are logged for the frame around the plan (tool rail, inspector, view switch). On iOS the screen searches gave one usable result, so a flow search was run; all six flows it returned are IKEA, and those links open flow pages, not single screens.

Filter: the plan fills the view; view modes on one side, document actions (save, piece list, exit) on the other; empty, processing and failed states sit where the space card would be.

"Carried by" names the existing `@acme/ui` component or `@acme/ui/html` element that would hold the move. The plan itself is `FloorPlanCanvas` from `@acme/ui/floor-plan`.

### Adopted
| App | Platform | Link | What the screen shows | Note | Carried by |
|---|---|---|---|---|---|
| Zillow | Web | https://mobbin.com/screens/228f0979-374e-43b2-b76d-16fb579e6c6a?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Floor plan with room names and dimensions; a Photos, Floor Plan, 3D Home switch at the top centre; zoom in and out on the right; floor thumbnails in a right rail with the total size above | TAKE: a three-way view switch at the top, zoom on the plan's edge, one thumbnail per room in a side rail. | `SegmentedControl` (Plan, 3D, Photos), `FloorPlanCanvas`, `IconButton` (zoom), `List` of room thumbnails |
| Tripadvisor | Web | https://mobbin.com/screens/33957d93-1613-4b44-af7d-a07f32ff16ff?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Deck plan with a tab per deck above it and a colour legend beside the plan | TAKE: a tab per room above the plan and a legend beside it (placed, saved, in bag). | `TabBar` or `SegmentedControl`, `KeyValueList` legend |
| Webflow | Web | https://mobbin.com/screens/902f80a3-d025-4353-a94e-2d28313d1fe5?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Canvas centred; library panel on the left; inspector on the right whose empty state reads "Make a selection" | TAKE: pieces library left, inspector right, and an inspector empty state that tells you to select a piece. Refuse its floating onboarding checklist. | `AdaptivePanes` (three panes), `EmptyState` in the inspector |
| Air | Web | https://mobbin.com/screens/26ea0c3e-bc72-48b8-a1cd-de6acbc45d62?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Title with undo and redo top left; a narrow tool rail on the left edge; zoom and view tools in a small bar at the bottom centre | TAKE: undo and redo next to the space name; tools in a thin rail; zoom at the bottom. | `Toolbar` (top and bottom), `IconButton`s |
| Tripadvisor | Web | https://mobbin.com/screens/92cb2af3-3352-4a8e-b60a-9a469197a97a?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Itinerary list with a map beside it; an "Edit your item" side panel with fields, a note, Clear and Save | TAKE: editing a placed piece (note, quantity) in a side panel while the plan stays visible. | `BottomSheet` (side sheet on wide), `FormField`, `Textarea`, `Button` |
| IKEA | iOS | https://mobbin.com/screens/298c96d0-2c1f-494d-a6a1-b46e049c155c?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | 3D room with a "Measurement options" panel (product dimensions, product spacing, room dimensions, ft or cm); view modes on one rail; Bag, Save, Item list and Exit on the other | TAKE: view modes on one rail, document actions on the opposite rail; measurement overlays as switches with a unit switch. | `Switch` rows, `SegmentedControl` (ft, cm), `Toolbar` x2 |
| IKEA | iOS | https://mobbin.com/flows/125a25c9-9120-4e89-9bc3-f8cabea5263f?tab=screens&utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "IKEA Kreativ" flow: tabs for scans and showrooms; a saved-room card with a plan thumbnail, name, date, design count and a menu; a failed scan shown in place with "Capture again" | TAKE: a space card is plan thumbnail, name and date, design count; processing and failed states use the same slot with the retry under it. | `Card`, `Image`, `Timestamp`, `Menu`, `ErrorMessage` + `Button` |
| IKEA | iOS | https://mobbin.com/flows/b430630a-8aec-40fc-a69b-07e3746451bd?tab=screens&utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "Saving a design" flow: Save opens a small popover, a name dialog with Cancel and Save, then a saved toast while you stay in the planner | TAKE: name in a dialog with Cancel next to Save; a toast confirms; no navigation away. | `ResponsiveDialog`, `TextField`, `Toast` |
| IKEA | iOS | https://mobbin.com/flows/f6698e22-1ee6-4c36-a0a0-84df71c0c3bc?tab=screens&utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "Scanning a room" flow: choose scan or design in a showroom, camera framing with one instruction at a time, then a complete state that hands back to the hub | TAKE for `spaces/measure`: two entry paths; one instruction at a time while capturing; completion returns to the list with a processing state. | `Card` x2 entry, `Text` instruction, `ProgressBar` from `@acme/ui/progress` |
| ClassPass | iOS | https://mobbin.com/screens/5c8fe698-fa4d-4cc6-8b5c-8c718be1b064?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Saved empty state: centred icon, one-line title, one-line explanation | TAKE: the empty "Your spaces" list is two lines and the start action. | `EmptyState` |

### Refused
| App | Platform | Link | What the screen shows | Note |
|---|---|---|---|---|
| Webflow | Web | https://mobbin.com/screens/902f80a3-d025-4353-a94e-2d28313d1fe5?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "Get started 1 of 8 complete" checklist floating over the canvas | REJECT: onboarding chrome covering the work. The pane layout is adopted above. |
| Productboard | Web | https://mobbin.com/screens/4dad8acc-4d53-4a1e-b317-38779e83a5d1?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Trial-days banner across the top with an Upgrade button | REJECT: a plan upsell above the work. Plan offers belong on `/account/membership`, not over a space. |
| IKEA | iOS | https://mobbin.com/flows/d67b2113-c5c9-48bd-abba-92b7411c2be7?tab=screens&utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Hub entry cards with "Most personalized" and "Fastest to start" badges, a count badge on the bell | REJECT: badge stacking on entry cards. |
| DICE | iOS | https://mobbin.com/screens/a5f73f16-9d11-496a-b0ac-e37e7a4876a5?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Saved list of bare rows with no thumbnail, metadata or actions | REJECT: too thin for saved rooms. |

Also returned and not logged: Microsoft Loop and Fabric on web (documents and a drawing canvas), Gemini Notebook (slides); on iOS the measure search returned fitness and dating apps, and a second "Scanning a room" IKEA flow duplicated the one above.

### Patterns refused
- Onboarding checklists and upgrade banners over the canvas (Webflow, Productboard).
- Ranking badges on entry cards (IKEA Kreativ hub).
- Saved spaces as bare text rows (DICE).

### Queries used
- `room planner or floor plan editor with furniture placed and an item panel` (web, standard, limit 6).
- `home floor plan viewer with room dimensions` (web, deep, limit 5).
- `home design app saved room floor plan with placed furniture` (ios, limit 6).
- `measure a room with the camera, room dimensions` (ios, limit 6).
- `IKEA room design planner, placing furniture in a room` (ios, flows).
