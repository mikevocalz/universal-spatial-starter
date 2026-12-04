# Shell: Mobbin references

Scope: the web storefront chrome in `packages/app/screens/shell/WebShell.tsx` (skip link, header with brand, primary nav and shopping tools, the mobile drawer, footer) and the document in `apps/web/app/Document.tsx` (theme set before first paint). Native tabs and drawer are W4.

Coverage, stated plainly: no Mobbin sheet covers site chrome on its own, and the spec's MOBBIN REFERENCES block has none for it. The closest rows are in `docs/design/mobbin/storefront-home.md`, which judged nav as part of the home screen. Three exist; they are listed with what they say about the chrome only. Links copied as written.

## Closest references

| App | Platform | Link | Pattern | Decision for the shell |
|---|---|---|---|---|
| ZARA (Zara Home) | iOS | https://mobbin.com/screens/7679f8e9-e4ae-4743-ac71-f2c6f5af96fa?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Wordmark and minimal text nav kept off the photograph | ADOPT: the header sits on `bg` above the content with a `border-b`, never over a photo; the wordmark is text (`navigationCopy.brand`) |
| Crate & Barrel | iOS | https://mobbin.com/screens/0e086452-b2a3-4886-b281-45ddaa1814e3?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Five-tab bar on the phone | Native only (W4). On web below `md` the primary nav collapses into the drawer opened by the menu icon |
| Best Buy | iOS | https://mobbin.com/screens/bb1375c7-0898-4cf5-91cd-06190c05f173?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Saturated header with a notification badge | REFUSE the notification badge and saturated header. The bag count stays: it is the bag's own quantity, drawn as a small ink chip on the bag icon (`Badge`'s inverse xs classes copied onto a `Text`, `aria-hidden`; the link label says the count) |

## What the shell does not take

- No promotional bar above the header (refused across `storefront-home.md`, `search.md`, `wishlist.md`).
- No badge on any icon other than the bag.
- No search field in the header: search is an icon link to `/search`, where the field and its no-results state live (`../search/00-mobbin.md`).

## Follow-up

A dedicated chrome pass on Mobbin (`search_screens` for "furniture store website header navigation" on web) would give this sheet its own three references. It was not run in this lane, which is docs-only from existing sheets.
