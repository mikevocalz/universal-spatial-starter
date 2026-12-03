## Mobbin pass: analytics consent and privacy settings

Source: Mobbin MCP `search_screens` and `search_flows`, 2026-11-29, one task intent for every call ("a quiet, non-blocking analytics consent prompt and a privacy settings screen for a furniture storefront"). URLs are exactly as the tool returned them. Judged from the previews.

Filter: the person decides freely. Accept and decline look the same; no pre-ticked boxes, no "Accept all" in a brighter colour, no wall over the page.

### Adopted

| App | Platform | Link | What it shows | What it shaped |
|---|---|---|---|---|
| Sana | Web | https://mobbin.com/screens/cee8cd74-ec0d-46f4-bf64-c60ff3b7d6d4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp | "Help us improve": two sentences, "Don't share" and "Share analytics", "opt out at any time in Settings" | The prompt's shape: a question, one short reason, two plainly named answers, and a pointer to where it can be changed. The buttons say what happens ("Share usage data" / "Don't share") rather than "Accept" / "Decline". Not taken: its dark primary on the share button. |
| Apple Watch | iOS | https://mobbin.com/flows/3d1bd4c2-4cae-4cd4-a083-963a05516f30?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp | "Share with Apple" and "Don't Share" as two equal buttons, then a full "Analytics and Privacy" explainer | Equal weight for both answers (same component, size and tone), and the settings screen's name, "Analytics and privacy". Not taken: the full-screen step; ours never blocks the page. |
| Realtor.com | iOS | https://mobbin.com/screens/0551aa56-45fb-4768-a447-b7049f4e90b4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp | "Privacy and data": one "Share usage data" switch | One switch, labelled "Share usage data", is the whole control. We have one purpose (product analytics), so no per-category toggles. |
| Tesla Robotaxi | iOS | https://mobbin.com/flows/354590c4-3c65-4fd2-af12-c204323fb633?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp | Data Sharing reached from the profile list; each toggle has a one-line "used to …" | The entry point: a row under Account (our "You") that opens the screen, with a one-line note under the title. |
| timespent | iOS | https://mobbin.com/screens/3160010b-a97a-4a8f-b254-fc71792c014b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp | Plain-language "why we collect this", then "Don't Send Analytics Data" | The intro's tone: say what it is for, say it is optional, say it can be turned off. Not taken: the negatively worded switch ("Don't send" on = off), which is easy to misread. |
| IKEA | iOS | https://mobbin.com/screens/023c2778-12ac-408b-b909-5746bce7e8b3?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp | "Take control of your data", a "Performance and analytics" switch with an explanation | A furniture retailer's precedent for explaining analytics on its own screen. We took the idea of saying what is measured, then went further with explicit "What's collected" and "Never collected" lists. Not taken: the long paragraph. |
| NordVPN | iOS | https://mobbin.com/flows/70ebe0d0-238b-47a6-b080-fc134588e08e?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp | Privacy preferences: "Help us improve our app by sending aggregated usage data" | The settings status line under the switch ("On. Usage data from this device is sent to PostHog.") so the state is said in words, not only by the switch's position. |

### Refused

| App | Platform | Link | What it shows | Why not |
|---|---|---|---|---|
| Mercor | Web | https://mobbin.com/screens/e4033444-a34f-4576-9f95-3c4a82816d0c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp | Modal "Choose how we use your personal information", Analytics and Targeted Advertising toggled on by default | A modal over the page and pre-ticked toggles. ATELIER's prompt blocks nothing and starts with nothing on. |
| Hotjar | Web | https://mobbin.com/screens/8ebb742b-eb29-4311-b1e7-21194e7e9c51?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp | Dark top banner with "Accept all", "Decline all", "Manage cookies" | Good: equal "Accept all" and "Decline all". Refused: a long legal paragraph pinned over the header; ours docks below the page and keeps to two sentences. |
| Luma | Web | https://mobbin.com/screens/1f148a12-5294-4265-8c8c-0649e648c605?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp | Cookie Preferences modal with Essential, Analytics (on) and Marketing toggles | Category toggles suit sites with marketing cookies; ATELIER has one optional purpose, so they would only add decisions. |
| SchoolAI | Web | https://mobbin.com/screens/a2e7c857-cf41-4fc3-b966-c8480ad9c8ad?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp | Modal with a long cookie essay and a vendor table, filled "Allow all" next to outlined "Decline" | Unequal buttons and a wall of text: the pattern this design avoids. |
| Etsy | Web | https://mobbin.com/screens/262ed0f8-d734-405c-992a-cb7faa9b0c16?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp | Privacy settings modal: a long bulleted list of every use of cookies | Its "required, always on" section is honest, but the list mixes purposes. Our lists are only what the analytics package actually sends, and what it never sends. |

Also returned and not logged: Mailchimp (a website-builder setting for a cookie banner, not a banner), Mobbin's own request modal (not consent), eBay (a Firebase legal paragraph with raw links), Clue and Starbucks (health and ad-sale toggles we have no counterpart for), Gmail (Google-account settings), Bird (marketing opt-in with a separate Save step; ours applies at once).

### Patterns refused

- Modals and walls over the page before the person can shop (Mercor, Luma, SchoolAI).
- A brighter "Accept" than "Decline" (SchoolAI, Sana's dark share button).
- Pre-ticked or default-on analytics toggles (Mercor, Luma).
- Negatively worded switches ("Don't send …" on) (timespent).
- A Save step after changing the switch (Bird): the choice applies when it is made.

### Queries used

- `e-commerce store cookie and analytics consent banner` (web, screens, limit 8).
- `shopping app privacy settings screen with analytics toggle` (ios, screens, limit 8).
- `app analytics data sharing consent prompt` (ios, flows, limit 4).

### Handoff (design-handoff pass)

Built: web `apps/web/app/consent-prompt.tsx` (plain DOM, `@acme/theme` classes), native `packages/app/screens/consent/ConsentPrompt.tsx` with `ConsentButton.tsx` (`@acme/ui/tw` primitives), settings `packages/app/screens/account/PrivacyScreen.tsx` (kit `Switch`, loaded lazily). Copy: [COPY.md](../../../../docs/design/COPY.md), "Analytics and privacy". The web prompt and the native buttons redraw the kit's outline Button instead of importing it, for bundle cost: see `docs/analytics/posthog.md`, "Bundle cost".

| Part | Spec |
| --- | --- |
| Prompt placement | A docked panel in the shell column: web between `<main>` and the tab bar (`#consent-dock` in WebShell), native under the navigator in NativeShell. Never an overlay; the page keeps its full height above it and scrolls as before. Hidden on `/account/privacy`, which asks the same question. |
| Prompt surface | `bg-surface-raised`, `border-t border-border`, `px-4 py-3` (`md:px-6`); content `max-w-content-wide`, centred. Native adds the bottom safe-area inset + 12 to the bottom padding. |
| Prompt layout | Phones: heading, body, link, then the two buttons in one row at equal width (`flex-1`). `md` and up: text left (`flex-1`), buttons right at their own width, centred vertically, `gap-6`. |
| Type | Heading `font-sans text-base font-semibold text-text`; body `text-sm text-text-muted`; link `text-sm font-semibold text-accent underline`; button labels `font-display text-sm tracking-wide text-leaf-400` (`md:text-base`). |
| Buttons | Both identical: night face (`bg-ink-950`), 2px `leaf-500` frame, `leaf-900` depth plate offset 4px, `px-5 py-2.5`, at least 44px tall. Web cuts the bottom-right corner 10px like the kit; native keeps square corners. Order: "Don't share", then "Share usage data". Pressed: shifts 3px into the plate (`motion-reduce` keeps it static on web). Focus (web): `ring-2 ring-focus ring-offset-2 ring-offset-bg`. |
| Answering | Either button writes the choice at once, the prompt unmounts, and nothing replaces it. No toast, no Save. |
| Settings screen | Title (web H1; native uses the stack title), intro, a bordered `bg-surface-raised p-4` panel with the switch and a `role="status"` line under it, then "What's collected when it's on", "Never collected" and "Session recordings", each a `border-t` section with an H2. Content `max-w-content-measure`. |
| Switch states | Starting (stored choice not read yet): switch disabled, "Checking your choice". Unconfigured or error: disabled, "Analytics is not set up in this build…". On / Off: enabled, state line in words. While the switch's chunk loads, a 44px placeholder holds its height. |
| Edge cases | No key, `CONSENT_REQUIRED=false`, or an answer already stored: no prompt. Blocked or unreadable storage reads as unset, so the prompt shows again next visit and the choice holds for the session. Long translations wrap: body and heading wrap freely; button labels do not wrap, so on narrow phones the row grows taller rather than truncating (check German at 320px when W5 localises). |
| Accessibility | Prompt: `section` labelled by its heading; no focus move or trap; tab order: the "See what's collected" link, "Don't share", "Share usage data". Settings: switch has `role="switch"`, its label and checked state; lists are `role="list"`. Both screens are replay-sensitive (`useSensitiveScreen`, `SENSITIVE_ROUTES`, `data-ph-no-capture`). |

### Re-check 2026-12-02

re-check 2026-12-02: 12 unique Mobbin links probed with an HTTP GET following redirects (each `/screens/<id>` redirects to `/explore/screens/<id>`); all 12 return 200, so no link here has stopped resolving. A made-up screen id returns 404 under the same probe, so 200 means the screen exists. Content was not re-judged.
