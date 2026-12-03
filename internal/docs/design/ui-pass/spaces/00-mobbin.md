# Spaces: Mobbin references

Routes: `/spaces`, `/spaces/[id]`. Source sheet: [docs/design/mobbin/room-planner.md](../../mobbin/room-planner.md) (Mobbin MCP, 2026-12-02). Ten adopted, four refused there; no new search. Structure only.

| Screen | App | Link | Adopted | Refused |
|---|---|---|---|---|
| List | ClassPass | https://mobbin.com/screens/5c8fe698-fa4d-4cc6-8b5c-8c718be1b064 | Empty list = art, one-line title, one line of explanation, the start action (kit `EmptyState` with the `empty` motif) | |
| List | IKEA Kreativ | https://mobbin.com/flows/125a25c9-9120-4e89-9bc3-f8cabea5263f | A room row is name plus summary; processing and failed states use the list's slot | Ranking badges on entry cards (https://mobbin.com/flows/d67b2113-c5c9-48bd-abba-92b7411c2be7) |
| List | DICE | https://mobbin.com/screens/a5f73f16-9d11-496a-b0ac-e37e7a4876a5 | | Bare text rows: room rows stay rounded raised cards with name and size |
| Editor | Webflow | https://mobbin.com/screens/902f80a3-d025-4353-a94e-2d28313d1fe5 | Canvas beside a pieces list and inspector (plan left, sections right at `lg`) | Floating onboarding checklist |
| Editor | Tripadvisor | https://mobbin.com/screens/92cb2af3-3352-4a8e-b60a-9a469197a97a | Editing a placed piece while the plan stays visible | |
| Editor | IKEA (saving) | https://mobbin.com/flows/b430630a-8aec-40fc-a69b-07e3746451bd | Save stays on the page and confirms in place (live status) | |
| Editor | Productboard | https://mobbin.com/screens/4dad8acc-4d53-4a1e-b317-38779e83a5d1 | | Upgrade banner over the work: Studio+ locks show as quiet links in place |
