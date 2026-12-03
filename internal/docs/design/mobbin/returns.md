## Mobbin pass: returns

Routes: web `/returns`; mobile `returns`.

Skill: `mobbin-pass` (procedure written for Moyo; structure adapted for ATELIER). Source: Mobbin MCP `search_screens` and `search_flows`, 2026-12-02. Web calls in the lane session, iOS calls by a research subagent with the raw output logged. URLs are exactly as the tool returned them. Judged from the low-res previews. Structure only.

Coverage note: on web, Mobbin returned cancellation flows rather than returns flows (H&M, lululemon, adidas). The step order is the same (pick items, give a reason, confirm, see status), so they are logged for structure. No screen on either platform shows a full multi-step return tracker; On's order timeline is the closest.

Filter: choosing items, then a reason, then confirming, with status afterwards; a short reason list; nothing sold on the page.

"Carried by" names the existing `@acme/ui` component or `@acme/ui/html` element that would hold the move.

### Adopted
| App | Platform | Link | What the screen shows | Note | Carried by |
|---|---|---|---|---|---|
| adidas | Web | https://mobbin.com/flows/2a791019-9902-4a97-8278-c3a24cddc421?tab=screens&utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Flow: order page with a three-step tracker and a "Manage your order" block; "Which items?" page with a checkbox on each item, a reason dropdown and Continue; confirmation notice above the updated tracker | TAKE: item checkbox, reason select under it, one Continue; the result comes back as a notice above the order's own tracker. | `Checkbox` over `Image`, `Select`, `Button`; `Banner` + `Timeline` from `@acme/ui/elements` |
| lululemon | Web | https://mobbin.com/flows/9844c2ac-f63f-4b8a-8b6c-5f6d5bf4a14d?tab=screens&utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Flow: order detail, a side sheet "Select the items" with a time limit line, item checkbox and reason select, then the order page showing the new state with a one-line explanation | TAKE: the selection happens in a side sheet over the order, so the order stays in view. | `BottomSheet` (side sheet on wide), `Checkbox`, `Select` |
| H&M | Web | https://mobbin.com/flows/e8afdb60-573e-49ee-954e-ca9aacc9879c?tab=screens&utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Flow: order summary, a reason dialog with radio options and Submit next to Skip, then the order detail with the outcome notice | TAKE: the reason can be skipped; Skip sits next to Submit at equal size. Refuse its reason list wording (see Refused). | `ResponsiveDialog`, single choice via `Select`, `Button` x2 |
| ZARA | Web | https://mobbin.com/screens/29d5f6ba-c5ba-4478-b855-6a6d6e7378f7?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Account nav with Returns selected; "There are no active returns" in the content area; "Process return" in the nav | TAKE: returns as an account section with a one-line empty state and the start action next to it. | `Nav` from `@acme/ui/html`, `EmptyState`, `LinkButton` |
| Meetup | Web | https://mobbin.com/screens/e9d73c45-95e4-4410-8836-2000e9c0383e?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Question title, six full-width radio rows ending in "Something else", Back and Continue at the foot | TAKE: six reasons at most, the last one open; Back next to Continue. | `Fieldset` and `Legend` from `@acme/ui/html`, `List` of single-choice rows (the kit has no radio component; `SegmentedControl.web.tsx` holds the only radio-group logic), `Button` x2 |
| IKEA | iOS | https://mobbin.com/screens/ce4501d6-4196-48ea-a97d-b97121edfa04?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Numbered step 2 "What products would you like to return?": item row with checkbox and quantity stepper, Continue disabled until something is chosen, later steps collapsed below | TAKE: one page with numbered steps, later steps collapsed; Continue disabled until a selection; quantity per item. | `Collapsible` per step, `Checkbox`, `Slider` or stepper `IconButton`s, `Button` |
| IKEA | iOS | https://mobbin.com/screens/208595b8-7e32-4d2d-a4a2-d1889080a8a9?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Step 3: "For all products" or "For each product", then reason and condition selects per item | TAKE: one reason for all, or per item; condition captured beside the reason. | `SegmentedControl`, `Select` x2 |
| DoorDash | iOS | https://mobbin.com/screens/d1f556ff-a7b5-4865-9775-35c0b33635a5?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Returns filter on the orders page; the empty state explains three steps (select items, drop off, get refund) | TAKE: the empty state teaches the process as three numbered steps. For furniture the middle step is a collection booking. | `EmptyState` with `OrderedList` from `@acme/ui/html` |
| On | iOS | https://mobbin.com/screens/13af3b08-cbfb-4fc2-bc0d-ab7e6954a7b5?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Status header, item, vertical timeline with an explanation under the current step, then address and totals | TAKE: the return status page reuses the order detail's shape. Same screen is logged in `orders-account.md`. | `Timeline` (vertical), `KeyValueList` |
| Neo Financial | iOS | https://mobbin.com/screens/8bb99987-0910-44c4-a341-21e2df2041e7?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Question title with tappable reason rows, each with a chevron | TAKE on phones: tapping a reason advances, no separate submit. | `List` rows as `Button` (ghost) |

### Refused
| App | Platform | Link | What the screen shows | Note |
|---|---|---|---|---|
| H&M | Web | https://mobbin.com/screens/8ff8e411-fd1d-4972-89a8-74d2f25c2acb?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Reason list including "I forgot to add a discount code" | REJECT: discount reasons; ATELIER does not run codes. The dialog layout is adopted above. |
| GetYourGuide | Web | https://mobbin.com/screens/51ac6b96-8cfb-42f1-a457-f31f4b98f027?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Ten reason rows in one list over a cross-sell rail | REJECT: too many reasons and selling around the form. |
| ZARA | iOS | https://mobbin.com/screens/c5fe376e-8f44-4665-94bc-125f6f520def?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Return policy followed by a "Complete your look" rail with Add | REJECT: cross-sell on a returns page. |
| Swiggy | iOS | https://mobbin.com/screens/99a107b3-e8bf-4a9d-897a-9e5a40a57cd7?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Wallet promo banner and "Show Older Refunds" styled as the primary button | REJECT: a secondary action styled as the primary. |
| talabat | iOS | https://mobbin.com/screens/a6eb3558-9bfc-4dbc-81cf-0dfcdfae1b5b?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Eleven or more ungrouped reason rows | REJECT: reason list too long. |

Also returned and not logged: Luma (report dialog, not commerce), Square (catalogue setup checkboxes).

### Patterns refused
- Cross-sell on returns (ZARA, GetYourGuide).
- More than six reasons, or discount-related reasons (talabat, GetYourGuide, H&M).
- A secondary action dressed as the primary (Swiggy).

### Queries used
- `online store start a return page selecting items and return reason` (web, screens, limit 6).
- `returning an online order` (web, flows, limit 3).
- `shopping app start a return, select items to return` (ios, limit 6).
- `shopping app return reason selection and return status tracking` (ios, limit 6).
- `shopping app return status timeline with refund progress` (ios, limit 6).
