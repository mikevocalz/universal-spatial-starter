# Labs: Mobbin references

Routes: `/labs` (gallery, `ATELIER_LABS=1` only), `/native`, `/hybrid`, `/game`, and the Camera Lab overlay opened from `/native` on a device.

These are engineering demos, not ATELIER storefront screens, and `docs/design/mobbin/` has no sheet for them. No Mobbin search was run: a shipped-app pattern for "a demo of nine platform layouts" or "a Rive mini-game" would not change their structure, and the pass's design bar for them is the gates (kit components, radius, colour), not a Mobbin comparison. The structure they already follow, named so it can be checked:

| Route | Structure kept | Source |
|---|---|---|
| `/labs` | Hero, then a two-column list of demo cards, first card full width | the existing `ShowcaseScreen` |
| `/native` | List and detail with an inspector overlay (40/60, 30% overlay) | `workspace-layout.ts` |
| `/hybrid`, `/game` | Controls panel beside a Rive stage, stacked when narrow | the existing screens |

Fewer than three Mobbin references: recorded as NOT APPLICABLE with the reason above.
