# 18. ATELIER native spatial navigation

Date: 2026-11-30

## Decision

This supersedes points 1 and 4 of [ADR 0003](0003-right-side-rail-per-platform.md) only as described below. The physical-left drawer now belongs to Expo Router; native modules retain only hardware-specific rail rendering.

1. **The target on iPhone Duo is one system navigator:** the system's right rail when closed or unfolded landscape; native bottom tabs in unfolded portrait when the system places them there. Partially open and multitasking are observation cases, not inferred from width. **NOT VERIFIED:** the app still uses its existing SwiftUI rail on the Duo. The pure policy can represent verified system ownership, but no app caller selects it. Do not enable ownership until on-screen proof shows all destinations, the toolbar and the left drawer with no overlapping rail. A preferred edge is not a rendered control.
2. **Every app-owned foldable or tablet rail puts Menu at its foot.** Keep 20 pt/dp above the safe bottom and 40 pt/dp between the primary group and Menu. Ordinary phones use native bottom tabs. **Spatial headsets use a compact physical-left tab rail**, not the tablet right rail or bottom tabs. Each visible destination selects its existing Expo Router tab directly; a separate Menu control opens the drawer for authorized secondary destinations only. The [browser storefront contract](../design/ATELIER-WEBSITE.md) supersedes the old web rail and tab layout; it does not change native placement. **automated:** placement and layout tests establish the rule and geometry math; device spacing and interaction remain **NOT VERIFIED**.
3. **Home, Shop, Studio, Saved, Bag** are the fixed ATELIER destinations. Use `/home`, `/shop`, `/spaces`, `/wishlist`, `/bag`. Preserve the old URLs; Account and Inbox are drawer destinations, and Home links to Showroom. The Next.js root redirects to Home; the optional browser Showcase is at `/labs`. Native keeps its own existing launcher. **automated:** the registry and real file-tree route guard agree on both apps.

## Boundaries

Expo Router owns native route selection, and Next/Solito own web. Change the existing registry and mappers, not the router. The Apple SwiftUI and Android Compose modules keep their existing rail registrations only; Expo Router owns drawer presentation and navigation. The existing reserved-regions module owns geometry; do not add `expo-hinge` without a demonstrated missing signal. The shipped starter keeps its current Tailwind/Uniwind configuration and provider integrations.

## Proof and rollback

Use [the compatibility matrix](../navigation/NATIVE-API-COMPATIBILITY.md) and [test matrix](../navigation/TEST-MATRIX.md). Do not reclassify a normal phone because it rotates, a tablet because it is split, or an Android foldable because its cover is narrow. If any Duo renderer does not meet the target, keep the existing native rail. There is no JavaScript imitation.

## Spatial surface spacing and contextual panel

Owner addition (December 3): left tab rail is a detached surface with 12pt/dp margin on its physical right; the same gap separates the optional right context panel from the main workspace. No automatic panel on every route. A selected task may open it, with an explicit Close button and no route change on dismissal. Product configuration is the initial real use case; the center stays the product and the existing option/price/stock/bag controls move into the right panel on demand, with inline fallback when measured content cannot fit. Shared Zustand selection persists through close. Follow the detailed scope and verification gates in [Atelier admin workspace](../ATELIER_ADMIN_WORKSPACE.md). The in-app tiled presentation is not proof of independent XR windows on any headset.

### Configured primary surface

The shared mobile spatial-window.json drives both Horizon Core and Pico default window dimensions and the native shell's primary frame. The current aspect is 1280:800. The optional contextual panel is a sibling, not part of that ratio. Preserve primary size when possible and scale proportionally only in a constrained in-app fallback. Do not alter the headset window config when a panel opens. See the owner correction in the admin workspace contract.
