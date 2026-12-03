# Consultations: Mobbin references

Routes: `/consultations`, `/consultations/[id]/call`. Source sheet: [docs/design/mobbin/consultations.md](../../mobbin/consultations.md), pulled 2026-12-02 through the Mobbin MCP (eleven adopted, five refused). No new pull. Structure only.

## Adopted

| App | Link | What ATELIER takes | Where it lands |
|---|---|---|---|
| Fresha (iOS) | https://mobbin.com/screens/d411fbb9-4912-4e43-8bc4-b5dd4422f6a8 | Who first, then the time list | Book a time: topic `OptionPicker`, then the open slots as rows |
| Rover (iOS) | https://mobbin.com/screens/9a7418a8-9614-4969-b135-bc4738a00bb9 | One decision per section, one primary | Your consultations / Book a time / Offer a time as separate sections; Book per row is outline |
| Slack (iOS) | https://mobbin.com/screens/57d44a5c-94da-4919-b6e7-cdc31267419c | Name labels on tiles; one control row; Leave always visible | `CallRoom` tiles carry a name chip; camera, mic and Leave in one wrapping row |
| Delphi (web) | https://mobbin.com/screens/f495e1b5-5a89-4592-a7e4-42ee9d511c87 | A consultation is two people and few controls | Two tiles, three controls |
| Upwork pre-call (web) | https://mobbin.com/screens/3c96b415-4af9-487d-80f2-66eb5609d5f7 | Nothing connects until the person chooses Join | `CallScreen` ready state with one Join button |

## Refused

| App | Link | Why |
|---|---|---|
| Swiggy (iOS) | https://mobbin.com/screens/3fef9c41-a18c-4665-8bbc-ea387e375aad | Discount badges on slots |
| HoneyBook (web) | https://mobbin.com/screens/9393012b-5b41-4873-b236-2b00e4e01ffd | Wizard pages with the action above the choices |
| Shopify call (web) | https://mobbin.com/screens/73b7c008-7be1-42c3-8da6-f80839754adc | Call that never names the other person |

## Deferred

Calendly's month-grid-plus-times layout (https://mobbin.com/screens/57876292-340c-408a-9563-fe0ab9f5dcbd) and Headspace's morning/afternoon grouping need a slot-by-day read the endpoint does not return today (`/consultation-slots/open` returns a flat list). Recorded for the W8 owner; the flat list stays.
