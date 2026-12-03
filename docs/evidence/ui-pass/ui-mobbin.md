# ui-mobbin handoff

## Brief

W0 Mobbin lane of the ATELIER UI consistency pass. Pull at least three shipped patterns (adopt and refuse, structure only) for every screen the spec lists as still to pull, on web and then on iOS for the mobile app; write the spec's already-pulled references into sheets; re-check the five existing sheets for links that no longer resolve. Docs only. Owner order received mid-task: Markdown only, no HTML, and every adopted move names the existing `@acme/ui` component or `@acme/ui/html` element that would carry it.

## Sources read

- `ATELIER_UI_CONSISTENCY_PROMPT.md`: "MOBBIN REFERENCES ALREADY PULLED", UX/DESIGN SEQUENCE step 00, decisions 2 and 5, INVENTORY A.
- `docs/design/mobbin/{storefront-home,product-page,bag,membership,consent}.md`: format and existing links.
- `packages/ui/index.ts` (root exports), `packages/ui/package.json` (`exports` map), `packages/ui/html/index.tsx` (semantic elements: `Main` … `TableCaption`), `packages/ui/admin/index.ts` (console barrel), `packages/ui/elements/index.ts` (`Timeline`), `packages/ui/progress/index.ts` (`ProgressBar`), `packages/ui/floor-plan/index.ts` (`FloorPlanCanvas`), `packages/ui/adaptive-panes/index.tsx` (`AdaptivePanes`), `packages/ui/charts/index.ts` (`StatCard`, not in the export map), `packages/ui/VisualSelect.tsx` (internal, not exported).

## Skills ledger

| Skill | Loaded from | Applied to | Artifact |
|---|---|---|---|
| mobbin-pass | `~/Downloads/.claude/skills/mobbin-pass` (Skill tool) | Method only (adopt and refuse tables, structural move per row, queries logged); its Moyo task intent and screen ids not used | All 14 new sheets |
| design:user-research | Skill tool, knowledge-work design plugin 1.2.0 | Framing each sheet's filter line around the shopper's job per screen | "Filter" line in each sheet |
| no-ai-slop | `~/.claude/skills/no-ai-slop` | All sheet prose, this handoff, DECISIONS rows, PR body | Same |
| atelier-designer-pro | `~/.claude/skills/atelier-designer-pro` | Refusal filter (discount retail, badges, urgency), fixed facts on photo ratios and one CTA | Refused tables |
| product-decisions | `~/.claude/skills/product-decisions` | Six lane decisions | `docs/evidence/ui-pass/DECISIONS.md` |

Mobbin MCP: `search_screens` and `search_flows` (loaded with ToolSearch). Two research subagents ran the iOS pulls and logged every call's raw output; their links were checked against the logs before use (see Commands).

## Changes

New sheets in `docs/design/mobbin/`:

| Sheet | Web | iOS | Source of rows |
|---|---|---|---|
| auth.md | 5 adopt, 4 refuse | 4 adopt, 3 refuse | MCP |
| search.md | 2 spec + 3 adopt, 2 spec + 2 refuse | 4 adopt, 3 refuse | spec + MCP |
| wishlist.md | 4 adopt, 2 refuse | 4 adopt, 2 refuse | MCP |
| checkout.md | 3 spec adopt, 1 spec refuse | 4 adopt, 4 refuse | spec + MCP |
| orders-account.md | 4 spec adopt, 1 spec refuse | 8 adopt, 3 refuse | spec + MCP |
| inbox.md | 3 adopt, 2 refuse | 4 adopt, 2 refuse | MCP |
| consultations.md | 3 booking + 3 call adopt, 3 refuse | 3 booking + 2 call adopt, 2 refuse | MCP |
| notifications.md | 3 adopt, 3 refuse | 4 adopt, 3 refuse | MCP |
| returns.md | 5 adopt, 2 refuse | 5 adopt, 3 refuse | MCP |
| configurator.md | 3 adopt, 1 refuse | 4 adopt, 2 refuse | MCP |
| room-planner.md | 5 adopt, 2 refuse | 5 adopt, 2 refuse | MCP |
| showroom.md | n/a (see DECISIONS) | 5 adopt, 2 refuse | MCP |
| dashboard-overview.md | 4 adopt, 2 refuse | n/a | spec |
| dashboard-content.md | 4 adopt, 0 refuse | n/a | spec |

Each adopted row has a "Carried by" column naming exported kit parts only.

Existing sheets (`storefront-home`, `product-page`, `bag`, `membership`, `consent`): one "Re-check 2026-12-02" section appended each. No link had stopped resolving.

`docs/evidence/ui-pass/DECISIONS.md`: created with six rows.

## Commands and results

- Mobbin MCP, lane session: 13 web calls (12 `search_screens`, 1 `search_flows`), 0 errors. Raw results logged to the session scratchpad `mobbin-logs/web.txt`.
- Subagent A: 12 iOS `search_screens` calls, 0 errors (`mobbin-logs/ios-a.txt`). Subagent B: 12 `search_screens` + 1 `search_flows`, 0 errors (`mobbin-logs/ios-b.txt`).
- Link-to-log check: every `utm_source_platform=mcp` URL in the 12 MCP-backed sheets is found verbatim in a call log, and each row's app name matches the log entry for that URL. Result: 0 missing, 0 mismatched.
- Spec link check: all 22 links in the spec's "already pulled" block appear verbatim in a sheet. Result: 0 missing.
- Resolution probe: `curl -s -o /dev/null -w "%{http_code}" -L -A "Mozilla/5.0"` on every link. Control: a made-up screen id returns 404; a real one 200 (redirects to `/explore/screens/<id>`). New sheets: 162/162 return 200. Existing sheets: 52/52 return 200.
- Grep for HTML tags in the new sheets: none.
- `pnpm` gates: not run. Docs-only change; the lane brief says no install or build. No file read by `typecheck`, `lint`, `verify:semantic-ui` or `build:web` changed.

## Screenshots

None. This lane reads Mobbin previews through the MCP; it renders no ATELIER screen.

## NOT VERIFIED

- The spec's already-pulled rows (dashboard, shop/search, checkout, orders) were judged by the spec author; this lane confirmed the links resolve but did not re-open their images.
- All judgments are from Mobbin's low-res previews, not the full-resolution images.
- iOS rows were judged by two research subagents from the images they received; this lane checked their links and app names against the raw logs, not their reading of each image.
- The existing-sheet re-check covers link resolution only; content was not re-judged.
- Mobbin AI usage: the MCP returned a notice that monthly AI usage is high (410 credits). Calls are unlimited during beta; a later pass may hit a credit limit.

## Open questions

None for the orchestrator. Gaps are recorded as DECISIONS rows: no web 3D configurator or room planner on Mobbin, web returns references are cancellation flows, and the kit exports no rich option picker or radio group (relevant to the W2 kit lane for configurator finishes and return reasons).
